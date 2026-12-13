// SPDX-License-Identifier: MIT

import { ticksToSeconds, type Tick } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { MediaFramePool } from '../media/frame-decoder';
import { ExcatCompositorBridge, type CompositorBackendKind } from '../render/compositor-bridge';
import { planFrame, type PlannedLayer } from '../render/frame-planner';

export type RenderWorkerRequest =
  | { readonly type: 'init'; readonly canvas: OffscreenCanvas }
  | { readonly type: 'register-media'; readonly mediaId: string; readonly blob: Blob; readonly kind: 'video' | 'audio' | 'image'; readonly proxy?: Blob }
  | { readonly type: 'render'; readonly doc: ExcatDocument; readonly playhead: Tick; readonly quality: 'auto' | 'full' | 'half' | 'proxy'; readonly resting: boolean }
  | { readonly type: 'dispose' };

export type RenderWorkerResponse =
  | { readonly type: 'ready'; readonly backend: CompositorBackendKind }
  | { readonly type: 'rendered'; readonly playhead: Tick }
  | { readonly type: 'error'; readonly message: string };

let canvas: OffscreenCanvas | null = null;
let ctx: OffscreenCanvasRenderingContext2D | null = null;
const compositor = new ExcatCompositorBridge();
const framePool = new MediaFramePool();
let pendingReq: Extract<RenderWorkerRequest, { type: 'render' }> | null = null;
let busy = false;

async function drainRender(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    while (pendingReq && ctx && canvas) {
      const req = pendingReq;
      pendingReq = null;
      const rawPlan = planFrame(req.doc, req.playhead);
      const scale = req.quality === 'half' ? 0.5 : 1;
      const plan = { ...rawPlan, width: Math.max(160, Math.round(rawPlan.width * scale)), height: Math.max(90, Math.round(rawPlan.height * scale)) };
      if (canvas.width !== plan.width) canvas.width = plan.width;
      if (canvas.height !== plan.height) canvas.height = plan.height;

      const mode = req.quality === 'full' ? 'original' : req.quality === 'proxy' ? 'proxy' : req.resting ? 'original' : 'proxy';
      const seq = req.doc.sequences[req.doc.activeSequenceId];
      const sources = new Map<string, CanvasImageSource>();
      for (const layer of plan.layers) {
        if (layer.kind === 'media' && layer.mediaId) {
          const clip = seq?.clips[layer.clipId];
          const img = await framePool.getFrame(layer.mediaId, ticksToSeconds(layer.sourceTime), mode, { reversed: Boolean(clip?.reversed) });
          if (img) sources.set(layer.clipId, img);
        }
      }
      compositor.render(ctx, plan, (layer: PlannedLayer) => sources.get(layer.clipId) ?? null);
      (self as unknown as { postMessage(m: RenderWorkerResponse): void }).postMessage({ type: 'rendered', playhead: req.playhead });
    }
  } finally {
    busy = false;
  }
}

if (typeof self !== 'undefined' && typeof self.addEventListener === 'function') {
  self.addEventListener('message', (ev: MessageEvent<RenderWorkerRequest>) => {
    const req = ev.data;
    if (req.type === 'init') {
      canvas = req.canvas;
      ctx = canvas.getContext('2d');
      void compositor.ensureInitialized().then((backend) => {
        (self as unknown as { postMessage(m: RenderWorkerResponse): void }).postMessage({ type: 'ready', backend });
      });
    } else if (req.type === 'register-media') {
      framePool.registerMedia(req.mediaId, req.blob, req.kind, req.proxy);
    } else if (req.type === 'render') {
      pendingReq = req;
      void drainRender().catch((err) => {
        (self as unknown as { postMessage(m: RenderWorkerResponse): void }).postMessage({ type: 'error', message: err instanceof Error ? err.message : 'Render worker failed' });
      });
    } else if (req.type === 'dispose') {
      compositor.dispose();
      void framePool.dispose();
    }
  });
}
