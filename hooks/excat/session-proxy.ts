// SPDX-License-Identifier: MIT
'use client';

import { getTierBudget } from '@/lib/excat/core/device-tier';
import { excatIoScheduler } from '@/lib/excat/host/io-scheduler';
import type { JobProgress, SingleFlightRunner } from '@/lib/excat/host/job-runner';
import { proxyCachePath } from '@/lib/excat/host/proxy-cache';
import type { ExcatStorageAdapter } from '@/lib/excat/host/storage';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { runProxyInWorker } from '@/lib/excat/workers/worker-client';

export async function attachCachedProxyFromOpfs(
  storage: ExcatStorageAdapter,
  projectId: string,
  framePool: MediaFramePool,
  mediaId: string,
  fingerprint?: string
): Promise<boolean> {
  if (!fingerprint) return false;
  const recipeVersion = Math.round(100 + getTierBudget().proxyKeyFrameSec * 100);
  const path = proxyCachePath(projectId, fingerprint, recipeVersion);
  const bytes = await storage.readBytes(path).catch(() => null);
  if (!bytes || bytes.byteLength === 0) return false;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  framePool.attachProxy(mediaId, new Blob([copy], { type: 'video/mp4' }));
  return true;
}

export function scheduleBackgroundVideoProxy(params: {
  readonly storage: ExcatStorageAdapter;
  readonly projectId: string;
  readonly runner: SingleFlightRunner;
  readonly framePool: MediaFramePool;
  readonly mediaId: string;
  readonly name: string;
  readonly sourceBlob: Blob;
  readonly fingerprint: string;
  readonly onJob: (p: JobProgress | null) => void;
}): void {
  if (typeof VideoEncoder === 'undefined') return;
  const { storage, projectId, runner, framePool, mediaId, name, sourceBlob, fingerprint, onJob } = params;
  void runner
    .run(`proxy:${mediaId}`, ({ signal, report }) => excatIoScheduler.runScheduled(async () => {
      const res = await runProxyInWorker({ storage, projectId, sourceBlob, fingerprint, signal, onProgress: (pct) => report(pct, `Membuat proxy ${name}`) });
      const pBytes = await storage.readBytes(res.cachePath);
      if (pBytes && pBytes.byteLength > 0) {
        const copy = new Uint8Array(pBytes.byteLength);
        copy.set(pBytes);
        framePool.attachProxy(mediaId, new Blob([copy], { type: 'video/mp4' }));
      }
      return res.cachePath;
    }, signal), onJob)
    .catch(() => undefined)
    .finally(() => onJob(null));
}

export function bindAdaptiveScrubProxy(params: {
  readonly storage: ExcatStorageAdapter;
  readonly projectId: string;
  readonly runner: SingleFlightRunner;
  readonly framePool: MediaFramePool;
  readonly onJob: (p: JobProgress | null) => void;
}): () => void {
  const triggered = new Set<string>();
  params.framePool.setOnSlowScrubMedia((mediaId) => {
    if (triggered.has(mediaId)) return;
    triggered.add(mediaId);
    const snap = params.framePool.exportMediaSnapshot().find((m) => m.id === mediaId);
    if (!snap || snap.kind !== 'video' || snap.proxy) return;
    scheduleBackgroundVideoProxy({
      storage: params.storage,
      projectId: params.projectId,
      runner: params.runner,
      framePool: params.framePool,
      mediaId,
      name: mediaId,
      sourceBlob: snap.blob,
      fingerprint: snap.fingerprint || mediaId,
      onJob: params.onJob,
    });
  });
  return () => params.framePool.setOnSlowScrubMedia(null);
}
