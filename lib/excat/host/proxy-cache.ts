// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } from 'mediabunny';
import { getTierBudget } from '../core/device-tier';
import { evictOpfsCacheIfNeeded, recordOpfsCacheAccess } from './opfs-quota-lru';
import { hashStringHex, writeAtomic, type ExcatStorageAdapter } from './storage';

const PROXY_DIVISOR = 4;
const SHORTEST_LONG_SIDE = 960;

function toEvenDimension(val: number): number {
  const rounded = Math.max(2, Math.round(val));
  return rounded % 2 === 0 ? rounded : Math.max(2, rounded - 1);
}

export function resolveTierProxyLongSide(): number {
  return getTierBudget().tier === 'low' ? 640 : SHORTEST_LONG_SIDE;
}

export function currentProxyRecipeVersion(maxLongSide = resolveTierProxyLongSide()): number {
  const keyFrameSec = getTierBudget().proxyKeyFrameSec;
  return Math.round(200 + keyFrameSec * 100) * 1000 + Math.max(2, Math.round(maxLongSide));
}

export function computeProxyDimensions(width: number, height: number, maxLongSide = SHORTEST_LONG_SIDE): { readonly width: number; readonly height: number } {
  const safeW = Math.max(2, Math.round(width));
  const safeH = Math.max(2, Math.round(height));
  const longSide = Math.max(safeW, safeH);
  const targetLong = Math.min(longSide, Math.max(Math.min(longSide, maxLongSide), Math.round(longSide / PROXY_DIVISOR)));
  const scale = targetLong / longSide;
  return {
    width: toEvenDimension(safeW * scale),
    height: toEvenDimension(safeH * scale),
  };
}

export function proxyCachePath(projectId: string, fingerprint: string, recipeVersion = 1): string {
  return `projects/${projectId}/cache/proxies/v${recipeVersion}_${hashStringHex(fingerprint)}.mp4`;
}

export async function ensureVideoProxy(
  storage: ExcatStorageAdapter,
  projectId: string,
  sourceBlob: Blob,
  fingerprint: string,
  opts?: { readonly onProgress?: (percent: number) => void; readonly signal?: AbortSignal }
): Promise<{ readonly cachePath: string; readonly cached: boolean }> {
  const keyFrameSec = getTierBudget().proxyKeyFrameSec;
  const maxLongSide = resolveTierProxyLongSide();
  const recipeVersion = currentProxyRecipeVersion(maxLongSide);
  const cachePath = proxyCachePath(projectId, fingerprint, recipeVersion);
  if (await storage.exists(cachePath)) {
    opts?.onProgress?.(100);
    return { cachePath, cached: true };
  }

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(sourceBlob) });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error('Source media has no video track for proxy generation');
    const srcW = await videoTrack.getDisplayWidth();
    const srcH = await videoTrack.getDisplayHeight();
    const proxyDims = computeProxyDimensions(srcW, srcH, maxLongSide);

    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat(), target });
    const conversion = await Conversion.init({
      input,
      output,
      showWarnings: false,
      video: {
        width: proxyDims.width,
        height: proxyDims.height,
        fit: 'fill',
        codec: 'avc',
        frameRate: 30,
        // Dense keyframe spacing keeps scrub seek latency down to a few ms per frame.
        keyFrameInterval: keyFrameSec,
        forceTranscode: true,
      },
      audio: { discard: true },
    });

    if (!conversion.isValid) {
      throw new Error('Unable to initialize scrub proxy conversion');
    }
    conversion.onProgress = (progress) => {
      opts?.onProgress?.(Math.min(99, Math.round(progress * 100)));
    };
    const onAbort = () => {
      void conversion.cancel();
    };
    opts?.signal?.addEventListener('abort', onAbort, { once: true });
    try {
      await conversion.execute();
    } finally {
      opts?.signal?.removeEventListener('abort', onAbort);
    }

    if (!target.buffer) throw new Error('Proxy encoder produced an empty buffer');
    await writeAtomic(storage, cachePath, new Uint8Array(target.buffer));
    await recordOpfsCacheAccess(storage, projectId, cachePath, target.buffer.byteLength);
    await evictOpfsCacheIfNeeded(storage, projectId);
    opts?.onProgress?.(100);
    return { cachePath, cached: false };
  } finally {
    input.dispose();
  }
}
