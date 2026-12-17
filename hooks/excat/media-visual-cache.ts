// SPDX-License-Identifier: MIT

import { excatIoScheduler } from '@/lib/excat/host/io-scheduler';
import type { ExcatStorageAdapter } from '@/lib/excat/host/storage';
import {
  computeWaveformPeaks,
  extractAndCacheWaveform,
} from '@/lib/excat/host/waveform-filmstrip';
import { runFilmstripInWorker } from '@/lib/excat/workers/worker-client';
import type { MediaAsset } from '@/lib/excat/core/types';

export interface MediaVisualCache {
  readonly waveforms: Map<string, Float32Array>;
  readonly filmstrips: Map<string, string[]>;
}

export function createMediaVisualCache(): MediaVisualCache {
  return {
    waveforms: new Map<string, Float32Array>(),
    filmstrips: new Map<string, string[]>(),
  };
}

export function revokeFilmstripUrls(cache: MediaVisualCache): void {
  for (const urls of cache.filmstrips.values()) {
    for (const url of urls) URL.revokeObjectURL(url);
  }
  cache.filmstrips.clear();
  cache.waveforms.clear();
}

export async function populateAssetVisualCache(params: {
  readonly asset: MediaAsset;
  readonly blob: Blob;
  readonly projectId: string;
  readonly storage: ExcatStorageAdapter;
  readonly pcm: Float32Array | null;
  readonly visualCache: MediaVisualCache;
}): Promise<void> {
  const { asset, blob, projectId, storage, pcm, visualCache } = params;

  if (pcm && pcm.length > 0) {
    visualCache.waveforms.set(asset.id, computeWaveformPeaks(pcm, 96));
  } else if (asset.hasAudio) {
    const peaks = await excatIoScheduler.runScheduled(() => extractAndCacheWaveform(storage, projectId, blob, asset.fingerprint, 96)).catch(() => null);
    if (peaks) visualCache.waveforms.set(asset.id, peaks);
  }

  if (asset.kind === 'video') {
    const frames = await excatIoScheduler.runScheduled(() => runFilmstripInWorker(blob, 8, 44)).catch(() => []);
    if (frames.length > 0) {
      const oldUrls = visualCache.filmstrips.get(asset.id) ?? [];
      for (const u of oldUrls) URL.revokeObjectURL(u);
      visualCache.filmstrips.set(asset.id, frames.map((b) => URL.createObjectURL(b)));
    }
  } else if (asset.kind === 'image') {
    const oldUrls = visualCache.filmstrips.get(asset.id) ?? [];
    for (const u of oldUrls) URL.revokeObjectURL(u);
    visualCache.filmstrips.set(asset.id, [URL.createObjectURL(blob)]);
  }
}
