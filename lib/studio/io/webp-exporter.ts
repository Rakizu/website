import { buildCloudinaryTarget, type CmsMediaDomain } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile } from '@/lib/studio/core/domain-profiles';
import type {
  FileHealthLevel,
  OutputFormat,
  QualityPreset,
} from '@/lib/studio/core/types';
import { loadStudioSource } from './image-loader';

export const MAX_UPLOAD_SAFE_BYTES = 4.5 * 1024 * 1024;

export function classifyFileHealth(bytes: number): FileHealthLevel {
  if (bytes <= 500 * 1024) return 'optimal';
  if (bytes <= 1.5 * 1024 * 1024) return 'moderate';
  return 'heavy';
}

export function formatBytesReadable(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveTargetQuality(preset: QualityPreset, baseQuality: number): number {
  if (preset === 'light') return Math.max(0.7, baseQuality - 0.1);
  if (preset === 'high') return Math.min(0.95, baseQuality + 0.08);
  return baseQuality;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function computeShortSha256(blob: Blob): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await blob.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest))
        .slice(0, 4)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback to timestamp hash when subtle crypto is unavailable.
  }
  return Date.now().toString(16).slice(-8).padStart(8, '0');
}

export async function exportCanvasStandardized(
  sourceCanvas: HTMLCanvasElement,
  options: {
    format: OutputFormat;
    qualityPreset: QualityPreset;
    hasTransparency: boolean;
    baseQuality: number;
    domain: CmsMediaDomain;
    entitySlug: string;
    slot?: string;
    year?: string;
  }
): Promise<{
  blob: Blob;
  mimeType: string;
  fileName: string;
  width: number;
  height: number;
  bytes: number;
  health: FileHealthLevel;
}> {
  let activeCanvas = sourceCanvas;
  let targetMime: string = options.format;
  const quality = resolveTargetQuality(options.qualityPreset, options.baseQuality);

  let blob = await canvasToBlob(activeCanvas, targetMime, quality);
  if (!blob || (targetMime === 'image/webp' && blob.type !== 'image/webp')) {
    targetMime = options.hasTransparency ? 'image/png' : 'image/jpeg';
    blob = await canvasToBlob(activeCanvas, targetMime, quality);
  }

  if (!blob) {
    throw new Error('Gagal menghasilkan berkas gambar dari kanvas.');
  }

  for (const stepQ of [0.76, 0.66, 0.56]) {
    if (blob.size <= MAX_UPLOAD_SAFE_BYTES || targetMime === 'image/png') break;
    const retry = await canvasToBlob(activeCanvas, targetMime, stepQ);
    if (retry) blob = retry;
  }

  for (let pass = 0; pass < 3 && blob.size > MAX_UPLOAD_SAFE_BYTES; pass += 1) {
    const down = document.createElement('canvas');
    down.width = Math.max(320, Math.round(activeCanvas.width * 0.8));
    down.height = Math.max(320, Math.round(activeCanvas.height * 0.8));
    const dctx = down.getContext('2d');
    if (!dctx) break;
    dctx.drawImage(activeCanvas, 0, 0, down.width, down.height);
    activeCanvas = down;
    const retry = await canvasToBlob(activeCanvas, targetMime, 0.78);
    if (retry) blob = retry;
  }

  const shaHex = await computeShortSha256(blob);
  const target = buildCloudinaryTarget({
    domain: options.domain,
    entitySlug: options.entitySlug,
    slot: options.slot,
    yearOverride: options.year,
    sha256Hex: shaHex,
  });
  const ext = targetMime === 'image/png' ? 'png' : targetMime === 'image/jpeg' ? 'jpg' : 'webp';

  return {
    blob,
    mimeType: targetMime,
    fileName: `${target.leafPublicId}.${ext}`,
    width: activeCanvas.width,
    height: activeCanvas.height,
    bytes: blob.size,
    health: classifyFileHealth(blob.size),
  };
}

export async function convertRawFileToWebP(
  file: File,
  domain: CmsMediaDomain,
  entitySlug: string,
  slot?: string | null,
  year?: string
): Promise<File> {
  const profile = getDomainStudioProfile(domain, slot);
  const loaded = await loadStudioSource(file);

  const longest = Math.max(loaded.width, loaded.height);
  const scale = longest > profile.maxEdgePx ? profile.maxEdgePx / longest : 1;
  const outW = Math.max(16, Math.round(loaded.width * scale));
  const outH = Math.max(16, Math.round(loaded.height * scale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) return file;
  ctx.drawImage(loaded.canvas, 0, 0, outW, outH);

  const exported = await exportCanvasStandardized(outCanvas, {
    format: 'image/webp',
    qualityPreset: 'balanced',
    hasTransparency: file.type === 'image/png' || file.type === 'image/webp',
    baseQuality: profile.defaultWebpQuality,
    domain,
    entitySlug,
    slot: slot || undefined,
    year,
  });

  return new File([exported.blob], exported.fileName, { type: exported.mimeType });
}
