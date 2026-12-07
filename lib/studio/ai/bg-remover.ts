'use client';

import type { BgEngineQuality } from '@/lib/studio/core/types';
import { runBiRefNetMask } from './birefnet-engine';
import { runClassicalMagicWand } from './classical-magic-wand';
import { refineCrispCutoutMask } from './crisp-edge-matting';
import { decontaminateForegroundHalo } from './color-decontamination';
import { applyMaskStrokes, type MaskBrushStroke } from './mask-brush';

const MAX_BUNDLE_CACHE = 6;
const bundleSessionCache = new Map<string, CutoutMaskBundle>();

export interface BgRemovalProgress {
  label: string;
  percent: number;
}

export interface CutoutMaskBundle {
  width: number;
  height: number;
  srcRgba: Uint8ClampedArray;
  baseAlpha: Uint8ClampedArray;
  engineUsed: BgEngineQuality;
  fallbackReason: string | null;
}

function cacheKey(sourceKey: string, quality: BgEngineQuality): string {
  return `${sourceKey}::${quality}`;
}

function rememberBundle(key: string, bundle: CutoutMaskBundle): void {
  if (bundleSessionCache.has(key)) bundleSessionCache.delete(key);
  bundleSessionCache.set(key, bundle);
  if (bundleSessionCache.size > MAX_BUNDLE_CACHE) {
    const oldest = bundleSessionCache.keys().next().value;
    if (oldest) bundleSessionCache.delete(oldest);
  }
}

export function getCachedCutoutBundle(sourceKey: string, quality: BgEngineQuality): CutoutMaskBundle | null {
  return bundleSessionCache.get(cacheKey(sourceKey, quality)) || null;
}

async function runImglyFp16Mask(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (p: BgRemovalProgress) => void
): Promise<Uint8ClampedArray> {
  const inputBlob = await new Promise<Blob | null>((resolve) =>
    sourceCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!inputBlob) throw new Error('Gagal membaca piksel gambar.');

  const { removeBackground } = await import('@imgly/background-removal');
  return removeBackground(inputBlob, {
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0.45;
      onProgress?.({
        label: key.includes('fetch') ? 'Menyiapkan model cepat FP16...' : 'Memisahkan subjek dari latar...',
        percent: Math.round(14 + ratio * 78),
      });
    },
  }).then(async (resultBlob) => {
    const bitmap = await createImageBitmap(resultBlob);
    const c = document.createElement('canvas');
    c.width = sourceCanvas.width;
    c.height = sourceCanvas.height;
    const ctx = c.getContext('2d');
    if (!ctx) {
      bitmap.close();
      throw new Error('Kanvas browser tidak tersedia.');
    }
    ctx.drawImage(bitmap, 0, 0, c.width, c.height);
    bitmap.close();
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    const alpha = new Uint8ClampedArray(c.width * c.height);
    for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3];
    return alpha;
  });
}

export async function removeBackgroundLocally(
  sourceCanvas: HTMLCanvasElement,
  sourceKey: string,
  quality: BgEngineQuality = 'pro',
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<CutoutMaskBundle> {
  const key = cacheKey(sourceKey, quality);
  const cached = bundleSessionCache.get(key);
  if (cached) {
    onProgress?.({ label: 'Potongan siap dari memori sesi', percent: 100 });
    return cached;
  }

  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Kanvas sumber tidak terbaca.');
  const srcRgba = new Uint8ClampedArray(ctx.getImageData(0, 0, width, height).data);

  let baseAlpha: Uint8ClampedArray;
  let engineUsed: BgEngineQuality = quality;
  let fallbackReason: string | null = null;

  if (quality === 'classic') {
    onProgress?.({ label: 'Menjalankan Magic Wand Klasik (presisi 1px)...', percent: 65 });
    baseAlpha = runClassicalMagicWand(srcRgba, width, height);
  } else if (quality === 'pro') {
    try {
      baseAlpha = await runBiRefNetMask(sourceCanvas, onProgress);
    } catch {
      fallbackReason = 'BRIA RMBG-1.4 Pro gagal dimuat di perangkat ini, memakai AI Cepat FP16.';
      onProgress?.({ label: 'Beralih ke mode cadangan FP16...', percent: 25 });
      baseAlpha = await runImglyFp16Mask(sourceCanvas, onProgress);
      engineUsed = 'fast';
    }
  } else {
    baseAlpha = await runImglyFp16Mask(sourceCanvas, onProgress);
  }

  onProgress?.({ label: 'Menajamkan tepi & membersihkan anti-halo...', percent: 96 });
  const bundle: CutoutMaskBundle = { width, height, srcRgba, baseAlpha, engineUsed, fallbackReason };
  rememberBundle(key, bundle);
  onProgress?.({ label: 'Tepi tajam & bersih siap digunakan', percent: 100 });
  return bundle;
}

export function buildRefinedCutoutCanvas(
  bundle: CutoutMaskBundle,
  options: {
    edgeTighten: number;
    edgeCrispness?: number;
    wandTolerance?: number;
    wandContiguous?: boolean;
    decontaminateStrength: number;
    maskStrokes: MaskBrushStroke[];
  }
): HTMLCanvasElement {
  const { width, height, srcRgba, engineUsed } = bundle;
  const workingAlpha =
    engineUsed === 'classic'
      ? runClassicalMagicWand(srcRgba, width, height, {
          tolerance: options.wandTolerance ?? 24,
          contiguous: options.wandContiguous ?? true,
        })
      : bundle.baseAlpha;

  const brushedAlpha = applyMaskStrokes(workingAlpha, width, height, options.maskStrokes);
  const refinedAlpha = refineCrispCutoutMask(srcRgba, brushedAlpha, width, height, {
    crispness: options.edgeCrispness ?? (engineUsed === 'classic' ? 45 : 75),
    tighten: options.edgeTighten,
  });
  const cleanRgba = decontaminateForegroundHalo(
    srcRgba,
    refinedAlpha,
    width,
    height,
    options.decontaminateStrength / 100
  );

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(cleanRgba), width, height);
    ctx.putImageData(imgData, 0, 0);
  }
  return outCanvas;
}
