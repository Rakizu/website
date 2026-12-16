// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import { asLen, FPS_PRESETS, secondsToTicks, type FrameRate } from '../core/ticks';
import type { MediaAsset } from '../core/types';

export function buildMediaFingerprint(meta: { name: string; size: number; lastModified: number }): string {
  return `${meta.name}:${meta.size}:${meta.lastModified}`;
}

export function snapFloatFpsToFrameRate(fps: number): FrameRate {
  if (!Number.isFinite(fps) || fps <= 0) return { num: 30, den: 1 };
  let best = FPS_PRESETS[4];
  let bestDiff = Infinity;
  for (const preset of FPS_PRESETS) {
    const val = preset.num / preset.den;
    const diff = Math.abs(val - fps);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = preset;
    }
  }
  return best;
}

async function readImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  if (typeof createImageBitmap !== 'function') return { width: 1920, height: 1080 };
  try {
    const bmp = await createImageBitmap(blob);
    const dims = { width: bmp.width || 1920, height: bmp.height || 1080 };
    bmp.close();
    return dims;
  } catch {
    return { width: 1920, height: 1080 };
  }
}

export async function probeMediaBlob(
  blob: Blob,
  meta: { readonly id: string; readonly name: string; readonly lastModified: number }
): Promise<MediaAsset> {
  const fingerprint = buildMediaFingerprint({ name: meta.name, size: blob.size, lastModified: meta.lastModified });

  if (blob.type.startsWith('image/')) {
    const dims = await readImageDimensions(blob);
    return {
      id: meta.id,
      name: meta.name,
      kind: 'image',
      fingerprint,
      width: dims.width,
      height: dims.height,
      rate: null,
      duration: asLen(secondsToTicks(5)),
      hasAudio: false,
    };
  }

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    const audioTrack = await input.getPrimaryAudioTrack();

    if (videoTrack) {
      const width = await videoTrack.getDisplayWidth();
      const height = await videoTrack.getDisplayHeight();
      const durationSec = await videoTrack.computeDuration();
      const metrics = await videoTrack.computeFrameRateMetrics().catch(() => null);
      const avgFps = metrics && 'averageFrameRate' in metrics && typeof metrics.averageFrameRate === 'number'
        ? metrics.averageFrameRate
        : 30;
      const videoCodec = videoTrack.codec ?? undefined;
      return {
        id: meta.id,
        name: meta.name,
        kind: 'video',
        fingerprint,
        width: width || 1920,
        height: height || 1080,
        rate: snapFloatFpsToFrameRate(avgFps),
        duration: asLen(Math.max(1, secondsToTicks(Math.max(0.05, durationSec)))),
        hasAudio: Boolean(audioTrack),
        ...(videoCodec ? { videoCodec } : {}),
      };
    }

    if (audioTrack) {
      const durationSec = await audioTrack.computeDuration();
      return {
        id: meta.id,
        name: meta.name,
        kind: 'audio',
        fingerprint,
        width: 0,
        height: 0,
        rate: null,
        duration: asLen(Math.max(1, secondsToTicks(Math.max(0.05, durationSec)))),
        hasAudio: true,
      };
    }

    throw new Error(`No supported video or audio tracks found in ${meta.name}`);
  } finally {
    input.dispose();
  }
}
