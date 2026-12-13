// SPDX-License-Identifier: MIT

import type { Tick } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import type { CompositorBackendKind } from '../render/compositor-bridge';
import type { RenderWorkerRequest, RenderWorkerResponse } from './excat-render.worker';

/** Coalesced OffscreenCanvas bridge isolating 60fps preview rendering off the main UI thread. */
export class ExcatRenderWorkerBridge {
  private worker: Worker | null = null;
  private initialized = false;
  private onBackend?: (backend: CompositorBackendKind) => void;

  static isSupported(canvas: HTMLCanvasElement | null): boolean {
    return Boolean(
      canvas
      && typeof Worker !== 'undefined'
      && typeof OffscreenCanvas !== 'undefined'
      && typeof (canvas as unknown as { transferControlToOffscreen?: unknown }).transferControlToOffscreen === 'function'
    );
  }

  attachCanvas(canvas: HTMLCanvasElement, onBackend?: (backend: CompositorBackendKind) => void): boolean {
    if (this.initialized || !ExcatRenderWorkerBridge.isSupported(canvas)) return false;
    this.onBackend = onBackend;
    try {
      const offscreen = canvas.transferControlToOffscreen();
      this.worker = new Worker(new URL('./excat-render.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = (ev: MessageEvent<RenderWorkerResponse>) => {
        if (ev.data.type === 'ready') this.onBackend?.(ev.data.backend);
      };
      this.post({ type: 'init', canvas: offscreen }, [offscreen]);
      this.initialized = true;
      return true;
    } catch {
      this.dispose();
      return false;
    }
  }

  registerMedia(mediaId: string, blob: Blob, kind: 'video' | 'audio' | 'image', proxy?: Blob): void {
    this.post({ type: 'register-media', mediaId, blob, kind, proxy });
  }

  requestRender(doc: ExcatDocument, playhead: Tick, quality: 'auto' | 'full' | 'half' | 'proxy', resting: boolean): boolean {
    if (!this.worker || !this.initialized) return false;
    this.post({ type: 'render', doc, playhead, quality, resting });
    return true;
  }

  private post(req: RenderWorkerRequest, transfer?: Transferable[]): void {
    if (!this.worker) return;
    if (transfer && transfer.length > 0) this.worker.postMessage(req, transfer);
    else this.worker.postMessage(req);
  }

  dispose(): void {
    if (this.worker) {
      this.post({ type: 'dispose' });
      this.worker.terminate();
      this.worker = null;
    }
    this.initialized = false;
  }
}
