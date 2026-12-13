// SPDX-License-Identifier: MIT

import { ExcatMaskStore } from '../ai/mask-store';
import { runVideoCutoutScan } from '../ai/video-cutout-worker';
import type { ClipItem, ExcatDocument, MediaAsset } from '../core/types';
import type { ExportVideoSpec } from '../export/export-capabilities';
import type { FileSystemFileHandleLike } from '../export/stream-target';
import { exportTimelineVideo, type ExportProgressEvent } from '../export/video-exporter';
import { ensureVideoProxy } from '../host/proxy-cache';
import type { ExcatStorageAdapter } from '../host/storage';
import type { MediaFramePool } from '../media/frame-decoder';
import type { ExcatWorkerRequest, ExcatWorkerResponse } from './excat-worker-protocol';

function executeWorkerTask<TRes extends ExcatWorkerResponse>(
  req: ExcatWorkerRequest,
  opts?: { readonly signal?: AbortSignal; readonly onProgress?: (res: Extract<ExcatWorkerResponse, { type: 'progress' }>) => void }
): Promise<TRes> {
  return new Promise<TRes>((resolve, reject) => {
    const worker = new Worker(new URL('./excat-media.worker.ts', import.meta.url), { type: 'module' });
    const onAbort = () => worker.postMessage({ type: 'abort' } satisfies ExcatWorkerRequest);
    opts?.signal?.addEventListener('abort', onAbort, { once: true });

    const cleanup = () => {
      opts?.signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };

    worker.onmessage = (ev: MessageEvent<ExcatWorkerResponse>) => {
      const msg = ev.data;
      if (msg.type === 'progress') {
        opts?.onProgress?.(msg);
      } else if (msg.type === 'error') {
        cleanup();
        reject(new Error(msg.message));
      } else {
        cleanup();
        resolve(msg as TRes);
      }
    };
    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err.message || 'Dedicated worker crashed'));
    };
    worker.postMessage(req);
  });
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
    const res = await executeWorkerTask<Extract<ExcatWorkerResponse, { type: 'export-done' }>>(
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
      {
        signal: params.signal,
        onProgress: (p) => { if (p.exportEvent) params.onProgress?.(p.exportEvent); },
      }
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
    const res = await executeWorkerTask<Extract<ExcatWorkerResponse, { type: 'proxy-done' }>>(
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
    const res = await executeWorkerTask<Extract<ExcatWorkerResponse, { type: 'cutout-done' }>>(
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
