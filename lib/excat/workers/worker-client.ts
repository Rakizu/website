// SPDX-License-Identifier: MIT

import { ExcatMaskStore } from '../ai/mask-store';
import { getCoreExecutionProfile } from '../core/device-tier';
import { runVideoCutoutScan } from '../ai/video-cutout-worker';
import type { ClipItem, ExcatDocument, MediaAsset } from '../core/types';
import type { ExportVideoSpec } from '../export/export-capabilities';
import type { FileSystemFileHandleLike } from '../export/stream-target';
import { exportTimelineVideo, type ExportProgressEvent } from '../export/video-exporter';
import { ensureVideoProxy } from '../host/proxy-cache';
import type { ExcatStorageAdapter } from '../host/storage';
import { extractFilmstripFrames } from '../host/waveform-filmstrip';
import type { MediaFramePool } from '../media/frame-decoder';
import type { ExcatWorkerRequest, ExcatWorkerResponse } from './excat-worker-protocol';
import { excatWorkerPool } from './worker-pool';

function executePooledTask<TRes extends ExcatWorkerResponse>(
  req: ExcatWorkerRequest,
  opts?: { readonly signal?: AbortSignal; readonly onProgress?: (res: Extract<ExcatWorkerResponse, { type: 'progress' }>) => void }
): Promise<TRes> {
  excatWorkerPool.syncProfile(getCoreExecutionProfile());
  return excatWorkerPool.enqueue<TRes>(req, opts);
}

export async function runExportInWorker(params: {
  readonly doc: ExcatDocument;
  readonly framePool: MediaFramePool;
  readonly spec: ExportVideoSpec;
  readonly storage: ExcatStorageAdapter;
  readonly projectId: string;
  readonly pcmByMediaId: Readonly<Record<string, Float32Array>>;
  readonly fileHandle?: FileSystemFileHandleLike | null;
  readonly useOpfsStream?: boolean;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ev: ExportProgressEvent) => void;
}) {
  if (typeof Worker !== 'undefined') {
    const res = await executePooledTask<Extract<ExcatWorkerResponse, { type: 'export-done' }>>(
      {
        type: 'export-video',
        doc: params.doc,
        spec: params.spec,
        projectId: params.projectId,
        mediaItems: params.framePool.exportMediaSnapshot(),
        pcmByMediaId: params.pcmByMediaId,
        fileHandle: params.fileHandle,
        useOpfsStream: params.useOpfsStream,
      },
      { signal: params.signal, onProgress: (p) => { if (p.exportEvent) params.onProgress?.(p.exportEvent); } }
    );
    return { blob: res.blob, mimeType: res.mimeType, width: res.width, height: res.height, totalFrames: res.totalFrames, sinkMode: res.sinkMode, encoderMode: res.encoderMode };
  }
  return exportTimelineVideo(params);
}

export async function runProxyInWorker(params: {
  readonly storage: ExcatStorageAdapter;
  readonly projectId: string;
  readonly sourceBlob: Blob;
  readonly fingerprint: string;
  readonly signal?: AbortSignal;
  readonly onProgress?: (percent: number) => void;
}): Promise<{ readonly cachePath: string; readonly cached: boolean }> {
  if (typeof Worker !== 'undefined') {
    const res = await executePooledTask<Extract<ExcatWorkerResponse, { type: 'proxy-done' }>>(
      { type: 'proxy-transcode', projectId: params.projectId, sourceBlob: params.sourceBlob, fingerprint: params.fingerprint },
      { signal: params.signal, onProgress: (p) => params.onProgress?.(p.percent) }
    );
    return { cachePath: res.cachePath, cached: res.cached };
  }
  return ensureVideoProxy(params.storage, params.projectId, params.sourceBlob, params.fingerprint, { signal: params.signal, onProgress: params.onProgress });
}

export async function runCutoutInWorker(params: {
  readonly storage: ExcatStorageAdapter;
  readonly projectId: string;
  readonly asset: MediaAsset;
  readonly clip: ClipItem;
  readonly framePool: MediaFramePool;
  readonly onProgress?: (pct: number) => void;
}): Promise<number> {
  const sourceItem = params.framePool.exportMediaSnapshot().find((m) => m.id === params.asset.id);
  if (typeof Worker !== 'undefined' && sourceItem) {
    const res = await executePooledTask<Extract<ExcatWorkerResponse, { type: 'cutout-done' }>>(
      { type: 'cutout-scan', projectId: params.projectId, asset: params.asset, clip: params.clip, sourceBlob: sourceItem.blob },
      { onProgress: (p) => params.onProgress?.(p.percent) }
    );
    return res.savedFrames;
  }
  return runVideoCutoutScan({
    store: new ExcatMaskStore(params.storage),
    projectId: params.projectId,
    asset: params.asset,
    clip: params.clip,
    framePool: params.framePool,
    onProgress: params.onProgress,
  });
}

export async function runFilmstripInWorker(
  sourceBlob: Blob,
  count: number,
  thumbHeight: number,
  signal?: AbortSignal
): Promise<readonly Blob[]> {
  if (typeof Worker !== 'undefined') {
    const res = await executePooledTask<Extract<ExcatWorkerResponse, { type: 'filmstrip-done' }>>(
      { type: 'filmstrip-extract', sourceBlob, count, thumbHeight },
      { signal }
    );
    return res.frames;
  }
  return extractFilmstripFrames(sourceBlob, count, thumbHeight, signal);
}
