// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';
import { readReverseCacheManifest, reverseFrameChunkPath, type ReverseClipCacheManifest } from '../host/reverse-cache';
import type { ExcatStorageAdapter } from '../host/storage';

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

const MAX_CACHE_ENTRIES = 64;

export class MediaFramePool {
  private readonly media = new Map<string, RegisteredMedia>();
  private readonly imageBitmaps = new Map<string, ImageBitmap>();
  private readonly readers = new Map<string, Promise<DecoderReader | null>>();
  private readonly frameCache = new Map<string, CanvasImageSource>();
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

  private putCachedFrame(key: string, frame: CanvasImageSource): void {
    if (this.frameCache.has(key)) this.frameCache.delete(key);
    this.frameCache.set(key, frame);
    while (this.frameCache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.frameCache.keys().next().value;
      if (oldestKey === undefined) break;
      const evicted = this.frameCache.get(oldestKey);
      this.frameCache.delete(oldestKey);
      if (evicted && typeof ImageBitmap !== 'undefined' && evicted instanceof ImageBitmap) evicted.close();
    }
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

  private getReader(mediaId: string, mode: DecodeQualityMode): Promise<DecoderReader | null> {
    const entry = this.media.get(mediaId);
    if (!entry || entry.kind !== 'video') return Promise.resolve(null);
    const useProxy = mode === 'proxy' && Boolean(entry.proxy);
    const readerKey = `${mediaId}:${useProxy ? 'proxy' : 'original'}`;
    const res = this.readers.get(readerKey);
    if (res) { this.readers.delete(readerKey); this.readers.set(readerKey, res); return res; }
    if (this.readers.size >= 4) {
      const oldest = this.readers.keys().next().value;
      if (oldest) { const p = this.readers.get(oldest); this.readers.delete(oldest); void p?.then((r) => r?.input.dispose()).catch(() => undefined); }
    }

    const blob = useProxy && entry.proxy ? entry.proxy : entry.original;
    const promise = (async () => {
      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
      const videoTrack = await input.getPrimaryVideoTrack();
      if (!videoTrack) {
        input.dispose();
        return null;
      }
      return { input, sink: new CanvasSink(videoTrack) };
    })();
    this.readers.set(readerKey, promise);
    return promise;
  }

  async getFrame(
    mediaId: string,
    sourceTimeSec: number,
    mode: DecodeQualityMode,
    opts?: { readonly reversed?: boolean }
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
    const cacheKey = `${mediaId}:${useProxy ? 'p' : 'o'}:${quantMs}`;
    const hit = this.frameCache.get(cacheKey);
    if (hit) {
      this.frameCache.delete(cacheKey);
      this.frameCache.set(cacheKey, hit);
      return hit;
    }

    if (opts?.reversed) {
      const revHit = await this.tryReverseCachedFrame(entry, mediaId, sourceTimeSec);
      if (revHit) {
        this.putCachedFrame(cacheKey, revHit);
        return revHit;
      }
    }

    const reader = await this.getReader(mediaId, mode);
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
    for (const frame of this.frameCache.values()) {
      if (typeof ImageBitmap !== 'undefined' && frame instanceof ImageBitmap) frame.close();
    }
    this.frameCache.clear();
    for (const rPromise of this.readers.values()) {
      const r = await rPromise.catch(() => null);
      r?.input.dispose();
    }
    this.readers.clear();
    this.reverseManifests.clear();
  }
}
