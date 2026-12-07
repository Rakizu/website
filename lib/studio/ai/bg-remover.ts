'use client';

import type { BgEngineQuality } from '@/lib/studio/core/types';
import { runCloudinaryCloudCutout } from './cloud-bg-client';
import { runImglyFp16Mask } from './local-isnet-client';
import { runClassicalMagicWand } from './classical-magic-wand';
import { refineCrispCutoutMask } from './crisp-edge-matting';
import { decontaminateForegroundHalo } from './color-decontamination';
import { applyMaskStrokes, type MaskBrushStroke } from './mask-brush';
import { createMonotonicProgress } from './progress-tracker';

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
  preCleanedRgba: Uint8ClampedArray | null;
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

export function getCachedCutoutBundle(
  sourceKey: string,
  quality: BgEngineQuality
): CutoutMaskBundle | null {
  return bundleSessionCache.get(cacheKey(sourceKey, quality)) || null;
}

export async function removeBackgroundLocally(
  sourceCanvas: HTMLCanvasElement,
  sourceKey: string,
  quality: BgEngineQuality = 'cloud',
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

  const tracker = createMonotonicProgress(onProgress);
  try {
    let baseAlpha: Uint8ClampedArray;
    let preCleanedRgba: Uint8ClampedArray | null = null;
    let engineUsed: BgEngineQuality = quality;
    let fallbackReason: string | null = null;

    if (quality === 'classic') {
      tracker.setPhase('Memisahkan warna latar instan...', 42, 92);
      baseAlpha = runClassicalMagicWand(srcRgba, width, height);
    } else if (quality === 'cloud') {
      try {
        const cloud = await runCloudinaryCloudCutout(sourceCanvas, tracker);
        baseAlpha = cloud.baseAlpha;
        preCleanedRgba = cloud.preCleanedRgba;
      } catch (err) {
        fallbackReason =
          err instanceof Error
            ? `${err.message} Otomatis beralih ke AI Lokal (ISNet).`
            : 'Cloud HD sedang tidak tersedia, otomatis beralih ke AI Lokal (ISNet).';
        tracker.setPhase('Beralih mulus ke AI Lokal (ISNet)...', 38, 75);
        baseAlpha = await runImglyFp16Mask(sourceCanvas, tracker);
        engineUsed = 'fast';
      }
    } else {
      baseAlpha = await runImglyFp16Mask(sourceCanvas, tracker);
    }

    const bundle: CutoutMaskBundle = {
      width,
      height,
      srcRgba,
      baseAlpha,
      preCleanedRgba,
      engineUsed,
      fallbackReason,
    };
    rememberBundle(key, bundle);
    tracker.complete('Potongan HD siap digunakan');
    return bundle;
  } finally {
    tracker.stop();
  }
}

export function buildRefinedCutoutCanvas(
  bundle: CutoutMaskBundle,
  options: {
    edgeTighten: number;
    edgeCrispness?: number;
    wandTolerance?: number;
    wandContiguous?: boolean;
    wandSeedPoint?: { x: number; y: number } | null;
    decontaminateStrength: number;
    maskStrokes: MaskBrushStroke[];
  }
): HTMLCanvasElement {
  const { width, height, srcRgba, preCleanedRgba, engineUsed } = bundle;
  const crispness = options.edgeCrispness ?? (engineUsed === 'cloud' ? 0 : 45);
  let cleanRgba: Uint8ClampedArray;

  if (engineUsed === 'cloud' && preCleanedRgba && crispness === 0 && options.edgeTighten === 0) {
    const brushedAlpha = applyMaskStrokes(bundle.baseAlpha, width, height, options.maskStrokes);
    cleanRgba = new Uint8ClampedArray(preCleanedRgba.length);
    for (let i = 0; i < width * height; i += 1) {
      const idx = i * 4;
      const restored = brushedAlpha[i] > bundle.baseAlpha[i] + 15;
      cleanRgba[idx] = restored ? srcRgba[idx] : preCleanedRgba[idx];
      cleanRgba[idx + 1] = restored ? srcRgba[idx + 1] : preCleanedRgba[idx + 1];
      cleanRgba[idx + 2] = restored ? srcRgba[idx + 2] : preCleanedRgba[idx + 2];
      cleanRgba[idx + 3] = brushedAlpha[i];
    }
  } else {
    const seedPixel = options.wandSeedPoint
      ? { x: options.wandSeedPoint.x * width, y: options.wandSeedPoint.y * height }
      : null;
    const workingAlpha =
      engineUsed === 'classic'
        ? runClassicalMagicWand(srcRgba, width, height, {
            tolerance: options.wandTolerance ?? 24,
            contiguous: options.wandContiguous ?? true,
            seedPoint: seedPixel,
          })
        : bundle.baseAlpha;
    const brushedAlpha = applyMaskStrokes(workingAlpha, width, height, options.maskStrokes);
    const refinedAlpha =
      crispness === 0 && options.edgeTighten === 0
        ? brushedAlpha
        : refineCrispCutoutMask(srcRgba, brushedAlpha, width, height, {
            crispness,
            tighten: options.edgeTighten,
          });
    const baseRgb = engineUsed === 'cloud' && preCleanedRgba ? preCleanedRgba : srcRgba;
    cleanRgba = decontaminateForegroundHalo(
      baseRgb,
      refinedAlpha,
      width,
      height,
      options.decontaminateStrength / 100
    );
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = width;
  outCanvas.height = height;
  const ctx = outCanvas.getContext('2d');
  if (ctx) ctx.putImageData(new ImageData(new Uint8ClampedArray(cleanRgba), width, height), 0, 0);
  return outCanvas;
}
