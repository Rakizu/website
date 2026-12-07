// SPDX-License-Identifier: MIT

import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { SingleFlightRunner, JobProgress } from '@/lib/excat/host/job-runner';
import { ensureVideoProxy } from '@/lib/excat/host/proxy-cache';
import { MemoryStorageAdapter, OpfsStorageAdapter, type ExcatStorageAdapter } from '@/lib/excat/host/storage';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { probeMediaBlob } from '@/lib/excat/media/media-probe';
import { asLen, asTick, type Tick } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';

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
  if (typeof AudioContext === 'undefined') return null;
  const ctx = new AudioContext();
  try {
    const ab = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(ab);
    return new Float32Array(decoded.getChannelData(0));
  } catch {
    return null;
  } finally {
    await ctx.close().catch(() => undefined);
  }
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
  readonly onJob: (p: JobProgress | null) => void;
}): Promise<string | null> {
  const { file, projectId, playhead, storage, dispatcher, framePool, runner, pcmMap, onJob } = params;
  const mediaId = `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const asset: MediaAsset = await probeMediaBlob(file, { id: mediaId, name: file.name, lastModified: file.lastModified });
  const bytes = new Uint8Array(await file.arrayBuffer());
  await storage.writeBytes(`projects/${projectId}/media/${asset.id}`, bytes);
  framePool.registerMedia(asset.id, file, asset.kind);

  if (asset.hasAudio) {
    const pcm = await decodeAudioPcmMono(file);
    if (pcm) pcmMap.set(asset.id, pcm);
  }

  const snap = dispatcher.getSnapshot();
  const seq = snap.sequences[snap.activeSequenceId];
  const wantKind = asset.kind === 'audio' ? 'audio' : 'video';
  let targetLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === wantKind);
  if (!targetLane) targetLane = seq.laneOrder[0];

  const batchRes = dispatcher.dispatchBatch([
    { op: 'mediaAdd', asset },
    {
      op: 'clipAdd',
      laneId: targetLane,
      kind: 'media',
      mediaId: asset.id,
      start: playhead,
      length: asLen(Math.max(1, asset.duration)),
      sourceIn: asTick(0),
    },
  ]);
  if (!batchRes.ok) return null;

  if (asset.kind === 'video' && typeof VideoEncoder !== 'undefined') {
    void runner
      .run(`proxy:${asset.id}`, async ({ signal, report }) => {
        const res = await ensureVideoProxy(storage, projectId, file, asset.fingerprint, {
          signal,
          onProgress: (pct) => report(pct, `Membuat proxy ${asset.name}`),
        });
        const pBytes = await storage.readBytes(res.cachePath);
        if (pBytes) {
          const copy = new Uint8Array(pBytes.byteLength);
          copy.set(pBytes);
          framePool.attachProxy(asset.id, new Blob([copy], { type: 'video/mp4' }));
        }
        return res.cachePath;
      }, onJob)
      .catch(() => undefined)
      .finally(() => onJob(null));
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
  assets: Readonly<Record<string, MediaAsset>>
): Promise<void> {
  for (const asset of Object.values(assets)) {
    const raw = await storage.readBytes(`projects/${projectId}/media/${asset.id}`);
    if (!raw) continue;
    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    const blob = new Blob([copy]);
    framePool.registerMedia(asset.id, blob, asset.kind);
    if (asset.hasAudio && !pcmMap.has(asset.id)) {
      const pcm = await decodeAudioPcmMono(blob);
      if (pcm) pcmMap.set(asset.id, pcm);
    }
  }
}
