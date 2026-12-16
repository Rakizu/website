// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';
import { getTierBudget } from '../core/device-tier';
import { readReverseCacheManifest, reverseFrameChunkPath, type ReverseClipCacheManifest } from '../host/reverse-cache';
import type { ExcatStorageAdapter } from '../host/storage';
import { buildPreviewSinkOpts, ByteLruCache } from './byte-lru';

export type DecodeQualityMode = 'proxy' | 'original';

interface RegisteredMedia {
  readonly kind: 'video' | 'audio' | 'image';
  readonly original: Blob;
  proxy?: Blob;
  fingerprint?: string;
}

interface DecoderReader {
  readonly input: Input;
  readonly sink: CanvasSink;
}

export class MediaFramePool {
  private readonly media = new Map<string, RegisteredMedia>();
  private readonly imageBitmaps = new Map<string, ImageBitmap>();
  private readonly readers = new Map<string, Promise<DecoderReader | null>>();
  private readonly frameCache = new ByteLruCache<CanvasImageSource>();
  private readonly reverseManifests = new Map<string, ReverseClipCacheManifest | null>();
  private reverseStorage: { readonly storage: ExcatStorageAdapter; readonly projectId: string } | null = null;

  configureReverseStorage(storage: ExcatStorageAdapter, projectId: string): void {
    this.reverseStorage = { storage, projectId };
  }

  registerMedia(mediaId: string, originalBlob: Blob, kind: 'video' | 'audio' | 'image', proxyBlob?: Blob, fingerprint?: string): void {
    this.media.set(mediaId, { kind, original: originalBlob, proxy: proxyBlob, fingerprint });
  }
  attachProxy(mediaId: string, proxyBlob: Blob): void { const e = this.media.get(mediaId); if (e) e.proxy = proxyBlob; }
  aliasMedia(sourceId: string, targetId: string): void { const e = this.media.get(sourceId); if (e) this.media.set(targetId, e); }
  exportMediaSnapshot() { return [...this.media.entries()].map(([id, m]) => ({ id, kind: m.kind, blob: m.original, proxy: m.proxy, fingerprint: m.fingerprint })); }

  private putCachedFrame(key: string, frame: CanvasImageSource, explicitBytes?: number): void {
    this.frameCache.put(key, frame, getTierBudget().frameCacheBytes, explicitBytes);
  }
  trimCache(keepRatio = 0.5): void {
    const ratio = Math.max(0, Math.min(1, Number.isFinite(keepRatio) ? keepRatio : 0.5));
    const budget = getTierBudget();
    this.frameCache.trimTo(Math.floor(budget.frameCacheBytes * ratio));
    const targetReaders = ratio <= 0 ? 0 : Math.max(1, Math.floor(budget.maxDecoderReaders * ratio));
    while (this.readers.size > targetReaders) {
      const oldest = this.readers.keys().next().value;
      if (!oldest) break;
      const p = this.readers.get(oldest);
      this.readers.delete(oldest);
      void p?.then((r) => r?.input.dispose()).catch(() => undefined);
    }
  }
  getCacheStats() {
    const b = getTierBudget();
    return { entries: this.frameCache.size, bytes: this.frameCache.totalBytes, maxBytes: b.frameCacheBytes, readers: this.readers.size, maxReaders: b.maxDecoderReaders };
  }

  private async tryReverseCachedFrame(entry: RegisteredMedia, mediaId: string, timeSec: number): Promise<CanvasImageSource | null> {
    if (!this.reverseStorage || !entry.fingerprint || typeof createImageBitmap !== 'function') return null;
    const { storage, projectId } = this.reverseStorage;
    if (!this.reverseManifests.has(mediaId)) {
      this.reverseManifests.set(mediaId, await readReverseCacheManifest(storage, projectId, entry.fingerprint));
    }
    const manifest = this.reverseManifests.get(mediaId);
    if (!manifest || manifest.fps <= 0) return null;
    const frameIdx = Math.max(0, Math.min(manifest.totalFrames - 1, Math.round(timeSec * manifest.fps)));
    const bytes = await storage.readBytes(reverseFrameChunkPath(projectId, entry.fingerprint, frameIdx));
    if (!bytes) return null;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return createImageBitmap(new Blob([copy], { type: 'image/webp' })).catch(() => null);
  }

  private getReader(mediaId: string, mode: DecodeQualityMode, maxLongSide?: number): Promise<DecoderReader | null> {
    const entry = this.media.get(mediaId);
    if (!entry || entry.kind !== 'video') return Promise.resolve(null);
    const budget = getTierBudget();
    const useProxy = mode === 'proxy' && Boolean(entry.proxy);
    const cap = maxLongSide !== undefined ? maxLongSide : mode === 'proxy' ? budget.previewLongSidePaused : 0;
    const readerKey = `${mediaId}:${useProxy ? 'proxy' : 'original'}:${cap || 'full'}`;
    const res = this.readers.get(readerKey);
    if (res) { this.readers.delete(readerKey); this.readers.set(readerKey, res); return res; }
    const maxReaders = Math.max(1, budget.maxDecoderReaders);
    while (this.readers.size >= maxReaders) {
      const oldest = this.readers.keys().next().value;
      if (!oldest) break;
      const p = this.readers.get(oldest);
      this.readers.delete(oldest);
      void p?.then((r) => r?.input.dispose()).catch(() => undefined);
    }

    const blob = useProxy && entry.proxy ? entry.proxy : entry.original;
    const promise = (async () => {
      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
      try {
        const videoTrack = await input.getPrimaryVideoTrack();
        if (!videoTrack) { input.dispose(); return null; }
        const sinkOpts = buildPreviewSinkOpts(videoTrack.displayWidth || 0, videoTrack.displayHeight || 0, cap, mode === 'proxy');
        return { input, sink: new CanvasSink(videoTrack, sinkOpts) };
      } catch (err) {
        input.dispose();
        throw err;
      }
    })();
    this.readers.set(readerKey, promise);
    return promise;
  }

  async getFrame(
    mediaId: string,
    sourceTimeSec: number,
    mode: DecodeQualityMode,
    opts?: { readonly reversed?: boolean; readonly maxLongSide?: number }
  ): Promise<CanvasImageSource | null> {
    const entry = this.media.get(mediaId);
    if (!entry) return null;

    if (entry.kind === 'image') {
      const cachedImg = this.imageBitmaps.get(mediaId);
      if (cachedImg) return cachedImg;
      if (typeof createImageBitmap !== 'function') return null;
      const bmp = await createImageBitmap(entry.original);
      this.imageBitmaps.set(mediaId, bmp);
      return bmp;
    }

    if (entry.kind !== 'video') return null;
    const quantMs = Math.max(0, Math.round(sourceTimeSec * 60));
    const useProxy = mode === 'proxy' && Boolean(entry.proxy);
    const budget = getTierBudget();
    const cap = opts?.maxLongSide !== undefined ? opts.maxLongSide : mode === 'proxy' ? budget.previewLongSidePaused : 0;
    const cacheKey = `${mediaId}:${useProxy ? 'p' : 'o'}:${cap || 'full'}:${quantMs}`;
    const hit = this.frameCache.get(cacheKey);
    if (hit) return hit;

    if (opts?.reversed) {
      const revHit = await this.tryReverseCachedFrame(entry, mediaId, sourceTimeSec);
      if (revHit) {
        this.putCachedFrame(cacheKey, revHit);
        return revHit;
      }
    }

    const reader = await this.getReader(mediaId, mode, opts?.maxLongSide);
    if (!reader) return null;
    const wrapped = await reader.sink.getCanvas(Math.max(0, sourceTimeSec)).catch(() => null);
    if (!wrapped) return null;
    try {
      this.putCachedFrame(cacheKey, wrapped.canvas);
      return wrapped.canvas;
    } catch {
      return null;
    }
  }

  prefetchAhead(mediaId: string, timesSec: readonly number[], mode: DecodeQualityMode): void {
    for (const t of timesSec.slice(0, 3)) {
      if (t >= 0) void this.getFrame(mediaId, t, mode).catch(() => undefined);
    }
  }

  async dispose(): Promise<void> {
    for (const bmp of this.imageBitmaps.values()) bmp.close();
    this.imageBitmaps.clear();
    this.frameCache.clear();
    for (const rPromise of this.readers.values()) {
      const r = await rPromise.catch(() => null);
      r?.input.dispose();
    }
    this.readers.clear();
    this.reverseManifests.clear();
  }
}
