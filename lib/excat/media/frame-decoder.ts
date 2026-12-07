// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';

export type DecodeQualityMode = 'proxy' | 'original';

interface RegisteredMedia {
  readonly kind: 'video' | 'audio' | 'image';
  readonly original: Blob;
  proxy?: Blob;
}

interface DecoderReader {
  readonly input: Input;
  readonly sink: CanvasSink;
}

const MAX_CACHE_ENTRIES = 48;

export class MediaFramePool {
  private readonly media = new Map<string, RegisteredMedia>();
  private readonly imageBitmaps = new Map<string, ImageBitmap>();
  private readonly readers = new Map<string, Promise<DecoderReader | null>>();
  private readonly frameCache = new Map<string, CanvasImageSource>();

  registerMedia(
    mediaId: string,
    originalBlob: Blob,
    kind: 'video' | 'audio' | 'image',
    proxyBlob?: Blob
  ): void {
    this.media.set(mediaId, { kind, original: originalBlob, proxy: proxyBlob });
  }

  attachProxy(mediaId: string, proxyBlob: Blob): void {
    const entry = this.media.get(mediaId);
    if (entry) entry.proxy = proxyBlob;
  }

  private putCachedFrame(key: string, frame: CanvasImageSource): void {
    if (this.frameCache.has(key)) this.frameCache.delete(key);
    this.frameCache.set(key, frame);
    while (this.frameCache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = this.frameCache.keys().next().value;
      if (oldestKey === undefined) break;
      const evicted = this.frameCache.get(oldestKey);
      this.frameCache.delete(oldestKey);
      if (evicted && typeof ImageBitmap !== 'undefined' && evicted instanceof ImageBitmap) {
        evicted.close();
      }
    }
  }

  private getReader(mediaId: string, mode: DecodeQualityMode): Promise<DecoderReader | null> {
    const entry = this.media.get(mediaId);
    if (!entry || entry.kind !== 'video') return Promise.resolve(null);
    const useProxy = mode === 'proxy' && Boolean(entry.proxy);
    const readerKey = `${mediaId}:${useProxy ? 'proxy' : 'original'}`;
    const existing = this.readers.get(readerKey);
    if (existing) return existing;

    const blob = useProxy && entry.proxy ? entry.proxy : entry.original;
    const promise = (async () => {
      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
      const videoTrack = await input.getPrimaryVideoTrack();
      if (!videoTrack) {
        input.dispose();
        return null;
      }
      const sink = new CanvasSink(videoTrack);
      return { input, sink };
    })();
    this.readers.set(readerKey, promise);
    return promise;
  }

  async getFrame(
    mediaId: string,
    sourceTimeSec: number,
    mode: DecodeQualityMode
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

    const reader = await this.getReader(mediaId, mode);
    if (!reader) return null;
    const wrapped = await reader.sink.getCanvas(Math.max(0, sourceTimeSec));
    if (!wrapped) return null;
    this.putCachedFrame(cacheKey, wrapped.canvas);
    return wrapped.canvas;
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
  }
}
