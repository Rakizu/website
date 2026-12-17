// SPDX-License-Identifier: MIT

import { ExcatMaskStore } from '../ai/mask-store';
import { runVideoCutoutScan } from '../ai/video-cutout-worker';
import { exportTimelineVideo } from '../export/video-exporter';
import { ensureVideoProxy } from '../host/proxy-cache';
import { MemoryStorageAdapter, OpfsStorageAdapter } from '../host/storage';
import { extractFilmstripFrames } from '../host/waveform-filmstrip';
import { MediaFramePool } from '../media/frame-decoder';
import type { ExcatWorkerRequest, ExcatWorkerResponse } from './excat-worker-protocol';

let activeController: AbortController | null = null;

function createWorkerStorage() {
  if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.getDirectory === 'function') {
    return new OpfsStorageAdapter();
  }
  return new MemoryStorageAdapter();
}

const scope = self as unknown as {
  addEventListener(type: 'message', listener: (ev: MessageEvent<ExcatWorkerRequest>) => void): void;
  postMessage(msg: ExcatWorkerResponse): void;
};

function postMsg(msg: ExcatWorkerResponse): void {
  scope.postMessage(msg);
}

scope.addEventListener('message', (ev: MessageEvent<ExcatWorkerRequest>) => {
  const req = ev.data;
  if (req.type === 'abort') {
    activeController?.abort();
    return;
  }

  void (async () => {
    const ctrl = new AbortController();
    activeController = ctrl;
    const storage = createWorkerStorage();
    const pool = new MediaFramePool();

    try {
      if (req.type === 'export-video') {
        pool.configureReverseStorage(storage, req.projectId);
        for (const m of req.mediaItems) pool.registerMedia(m.id, m.blob, m.kind, m.proxy, m.fingerprint);
        const res = await exportTimelineVideo({
          doc: req.doc,
          framePool: pool,
          spec: req.spec,
          storage,
          projectId: req.projectId,
          pcmByMediaId: req.pcmByMediaId,
          fileHandle: req.fileHandle,
          useOpfsStream: req.useOpfsStream,
          signal: ctrl.signal,
          onProgress: (exportEvent) => postMsg({ type: 'progress', percent: exportEvent.percent, stage: exportEvent.stage, exportEvent }),
        });
        postMsg({ type: 'export-done', ...res });
      } else if (req.type === 'proxy-transcode') {
        const res = await ensureVideoProxy(storage, req.projectId, req.sourceBlob, req.fingerprint, {
          signal: ctrl.signal,
          onProgress: (percent) => postMsg({ type: 'progress', percent, stage: 'Proxy transcode' }),
        });
        postMsg({ type: 'proxy-done', ...res });
      } else if (req.type === 'cutout-scan') {
        const store = new ExcatMaskStore(storage);
        pool.registerMedia(req.asset.id, req.sourceBlob, req.asset.kind, undefined, req.asset.fingerprint);
        const savedFrames = await runVideoCutoutScan({
          store,
          projectId: req.projectId,
          asset: req.asset,
          clip: req.clip,
          framePool: pool,
          onProgress: (percent) => postMsg({ type: 'progress', percent, stage: 'AI Cutout' }),
        });
        postMsg({ type: 'cutout-done', savedFrames });
      } else if (req.type === 'filmstrip-extract') {
        const frames = await extractFilmstripFrames(req.sourceBlob, req.count, req.thumbHeight, ctrl.signal);
        postMsg({ type: 'filmstrip-done', frames });
      }
    } catch (err) {
      postMsg({ type: 'error', message: err instanceof Error ? err.message : 'Worker execution failed' });
    } finally {
      if (activeController === ctrl) activeController = null;
      await pool.dispose().catch(() => undefined);
    }
  })();
});
