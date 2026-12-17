// SPDX-License-Identifier: MIT

import { CONCAT_PERMISSIVE_MODELS, isModelAllowed } from '@/lib/excat/ai/concat-model-catalog';
import { getTierBudget } from '@/lib/excat/core/device-tier';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { registerPrebuiltAudioBuffer } from '@/lib/excat/media/audio-buffer-store';
import { excatIoScheduler, yieldToMain } from '@/lib/excat/host/io-scheduler';
import type { SingleFlightRunner, JobProgress } from '@/lib/excat/host/job-runner';
import { attachCachedProxyFromOpfs, scheduleBackgroundVideoProxy } from './session-proxy';
import { MemoryStorageAdapter, OpfsStorageAdapter, type ExcatStorageAdapter } from '@/lib/excat/host/storage';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { probeMediaBlob } from '@/lib/excat/media/media-probe';
import { asLen, asTick, type Tick } from '@/lib/excat/core/ticks';
import { findNonOverlappingStart } from '@/lib/excat/core/commands-clip';
import type { MediaAsset } from '@/lib/excat/core/types';
import { populateAssetVisualCache, type MediaVisualCache } from './media-visual-cache';

export function createBrowserStorage(): ExcatStorageAdapter {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.getDirectory === 'function') {
    return new OpfsStorageAdapter();
  }
  return new MemoryStorageAdapter();
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function decodeAudioPcmMono(blob: Blob): Promise<Float32Array | null> {
  try {
    if (typeof OfflineAudioContext !== 'undefined') {
      const dec = await new OfflineAudioContext(1, 1, 48_000).decodeAudioData(await blob.arrayBuffer());
      const pcm = new Float32Array(dec.getChannelData(0));
      registerPrebuiltAudioBuffer(pcm, dec);
      return pcm;
    }
    if (typeof AudioContext === 'undefined') return null;
    const ctx = new AudioContext();
    try {
      const dec = await ctx.decodeAudioData(await blob.arrayBuffer());
      const pcm = new Float32Array(dec.getChannelData(0));
      registerPrebuiltAudioBuffer(pcm, dec);
      return pcm;
    } finally { await ctx.close().catch(() => undefined); }
  } catch { return null; }
}

export async function importSingleMediaFile(params: {
  readonly file: File;
  readonly projectId: string;
  readonly playhead: Tick;
  readonly storage: ExcatStorageAdapter;
  readonly dispatcher: ExcatDispatcher;
  readonly framePool: MediaFramePool;
  readonly runner: SingleFlightRunner;
  readonly pcmMap: Map<string, Float32Array>;
  readonly visualCache?: MediaVisualCache;
  readonly onJob: (p: JobProgress | null) => void;
}): Promise<string | null> {
  const { file, projectId, playhead, storage, dispatcher, framePool, runner, pcmMap, visualCache, onJob } = params;
  const mediaId = `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const asset: MediaAsset = await probeMediaBlob(file, { id: mediaId, name: file.name, lastModified: file.lastModified });
  const mediaPath = `projects/${projectId}/media/${asset.id}`;
  framePool.registerMedia(asset.id, file, asset.kind);
  void excatIoScheduler.runScheduled(async () => {
    if (storage.writeBlob) await storage.writeBlob(mediaPath, file);
    else await storage.writeBytes(mediaPath, new Uint8Array(await file.arrayBuffer()));
  }).catch(() => undefined);

  let decodedPcm: Float32Array | null = null;
  if (asset.hasAudio) {
    decodedPcm = await decodeAudioPcmMono(file);
    if (decodedPcm) pcmMap.set(asset.id, decodedPcm);
  }
  if (visualCache) {
    void populateAssetVisualCache({ asset, blob: file, projectId, storage, pcm: decodedPcm, visualCache });
  }

  const snap = dispatcher.getSnapshot();
  const seq = snap.sequences[snap.activeSequenceId];
  const wantKind = asset.kind === 'audio' ? 'audio' : 'video';
  let targetLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === wantKind);
  if (!targetLane) targetLane = seq.laneOrder[0];

  const clipLen = asLen(Math.max(1, asset.duration));
  const startTick = findNonOverlappingStart(seq, targetLane, playhead, clipLen);
  const batchRes = dispatcher.dispatchBatch([
    { op: 'mediaAdd', asset },
    {
      op: 'clipAdd',
      laneId: targetLane,
      kind: 'media',
      mediaId: asset.id,
      start: startTick,
      length: clipLen,
      sourceIn: asTick(0),
    },
  ]);
  if (!batchRes.ok) return null;

  const assetFps = asset.rate ? asset.rate.num / Math.max(1, asset.rate.den) : 30;
  const maxDirect = getTierBudget().tier === 'low' ? 960 : 1280;
  const hadProxy = asset.kind === 'video' ? await attachCachedProxyFromOpfs(storage, projectId, framePool, asset.id, asset.fingerprint) : false;
  const canDirectHwPlay = Boolean(asset.videoCodec?.toLowerCase().startsWith('avc') && Math.max(asset.width, asset.height) <= maxDirect && assetFps <= 36);
  if (asset.kind === 'video' && !hadProxy && !canDirectHwPlay) {
    scheduleBackgroundVideoProxy({ storage, projectId, runner, framePool, mediaId: asset.id, name: asset.name, sourceBlob: file, fingerprint: asset.fingerprint, onJob });
  }

  return batchRes.changes.clipsAdded[0] ?? null;
}

export function getLocalFolderPicker(): (() => Promise<import('@/lib/excat/host/fs-folder-sync').LocalDirectoryHandleLike>) | null {
  if (typeof window === 'undefined') return null;
  const picker = (window as unknown as {
    showDirectoryPicker?: () => Promise<import('@/lib/excat/host/fs-folder-sync').LocalDirectoryHandleLike>;
  }).showDirectoryPicker;
  return picker ?? null;
}

export async function runAutoCaptionsTask(params: {
  readonly dispatcher: ExcatDispatcher;
  readonly runner: SingleFlightRunner;
  readonly pcmMap: Map<string, Float32Array>;
  readonly onJob: (p: JobProgress | null) => void;
}): Promise<string> {
  const firstPcm = params.pcmMap.values().next().value;
  if (!firstPcm) return 'Tambahkan video/audio terlebih dahulu untuk Auto-Caption.';
  const wEntry = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'whisper-tiny-ggml');
  if (wEntry && !isModelAllowed(wEntry).allowed) return `Model >50 MB diblokir di mode rendah (${isModelAllowed(wEntry).reason}).`;
  const { layoutWordsIntoCaptionCues, transcribePcmWithWhisper } = await import('@/lib/excat/ai/whisper-captions');
  const { cuesToCaptionCommands } = await import('@/lib/excat/host/srt-codec');
  return params.runner
    .run('whisper', async () => {
      const words = await transcribePcmWithWhisper(firstPcm, {
        onProgress: (pct, stage) => params.onJob({ slot: 'whisper', percent: pct, stage }),
      });
      const cues = layoutWordsIntoCaptionCues(words);
      if (cues.length > 0) {
        const laneRes = params.dispatcher.dispatch({ op: 'laneAdd', kind: 'caption', name: 'Auto Caption' });
        if (laneRes.ok) params.dispatcher.dispatchBatch(cuesToCaptionCommands(laneRes.changes.lanesChanged[0], cues));
      }
      return `${cues.length} segmen Auto-Caption dibuat lokal.`;
    }, params.onJob)
    .finally(() => params.onJob(null));
}

export async function reloadProjectMediaBlobs(
  projectId: string,
  storage: ExcatStorageAdapter,
  framePool: MediaFramePool,
  pcmMap: Map<string, Float32Array>,
  assets: Readonly<Record<string, MediaAsset>>,
  visualCache?: MediaVisualCache
): Promise<void> {
  for (const asset of Object.values(assets)) {
    const mediaPath = `projects/${projectId}/media/${asset.id}`;
    const storedFile = storage.readFile ? await storage.readFile(mediaPath) : null;
    let blob: Blob | null = storedFile;
    if (!blob) {
      const raw = await storage.readBytes(mediaPath);
      if (!raw) continue;
      const copy = new Uint8Array(raw.byteLength); copy.set(raw); blob = new Blob([copy]);
    }
    framePool.registerMedia(asset.id, blob, asset.kind);
    if (asset.kind === 'video') await attachCachedProxyFromOpfs(storage, projectId, framePool, asset.id, asset.fingerprint);
    let pcm: Float32Array | null = pcmMap.get(asset.id) ?? null;
    if (asset.hasAudio && !pcm) { pcm = await decodeAudioPcmMono(blob); if (pcm) pcmMap.set(asset.id, pcm); }
    if (visualCache) void populateAssetVisualCache({ asset, blob, projectId, storage, pcm, visualCache });
    await yieldToMain();
  }
}
