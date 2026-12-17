// SPDX-License-Identifier: MIT

import { ALL_FORMATS, BlobSource, CanvasSink, Input } from 'mediabunny';
import { getTierBudget } from '../core/device-tier';
import { type ReverseClipCacheManifest } from '../host/reverse-cache';
import type { ExcatStorageAdapter } from '../host/storage';
import { buildPreviewSinkOpts, ByteLruCache, evictReadersForInputKey } from './byte-lru';
import { ScrubFrameCoalescer, tryReverseCachedFrame } from './scrub-frame-coalescer';
import { SequentialCanvasCursor } from './sequential-sink-cursor';

export type DecodeQualityMode = 'proxy' | 'original';

interface RegisteredMedia { readonly kind: 'video' | 'audio' | 'image'; readonly original: Blob; proxy?: Blob; fingerprint?: string; }
interface DecoderInputEntry { readonly input: Input; readonly track: NonNullable<Awaited<ReturnType<Input['getPrimaryVideoTrack']>>>; }
interface DecoderReader { readonly sink: CanvasSink; }

export class MediaFramePool {
  private readonly media = new Map<string, RegisteredMedia>();
  private readonly imageBitmaps = new Map<string, ImageBitmap>();
  private readonly inputs = new Map<string, Promise<DecoderInputEntry | null>>();
  private readonly readers = new Map<string, Promise<DecoderReader | null>>();
  private readonly frameCache = new ByteLruCache<CanvasImageSource>();
  private readonly seqCursors = new SequentialCanvasCursor();
  private readonly scrubCoalescer = new ScrubFrameCoalescer();
  private readonly reverseManifests = new Map<string, ReverseClipCacheManifest | null>();
  private reverseStorage: { readonly storage: ExcatStorageAdapter; readonly projectId: string } | null = null;
  private onSlowScrubMedia: ((mediaId: string) => void) | null = null;

  configureReverseStorage(storage: ExcatStorageAdapter, projectId: string): void { this.reverseStorage = { storage, projectId }; }
  setOnSlowScrubMedia(cb: ((mediaId: string) => void) | null): void { this.onSlowScrubMedia = cb; }
  registerMedia(mediaId: string, originalBlob: Blob, kind: 'video' | 'audio' | 'image', proxyBlob?: Blob, fingerprint?: string): void {
    this.media.set(mediaId, { kind, original: originalBlob, proxy: proxyBlob, fingerprint });
  }
  attachProxy(mediaId: string, proxyBlob: Blob): void { const e = this.media.get(mediaId); if (e) e.proxy = proxyBlob; }
  aliasMedia(sourceId: string, targetId: string): void { const e = this.media.get(sourceId); if (e) this.media.set(targetId, e); }
  getMediaBlob(mediaId: string, preferProxy = false): Blob | null { const e = this.media.get(mediaId); return e ? (preferProxy && e.proxy ? e.proxy : e.original) : null; }
  exportMediaSnapshot() { return [...this.media.entries()].map(([id, m]) => ({ id, kind: m.kind, blob: m.original, proxy: m.proxy, fingerprint: m.fingerprint })); }
  private putCachedFrame(key: string, frame: CanvasImageSource, explicitBytes?: number): void { this.frameCache.put(key, frame, getTierBudget().frameCacheBytes, explicitBytes); }

  trimCache(keepRatio = 0.5): void {
    const ratio = Math.max(0, Math.min(1, Number.isFinite(keepRatio) ? keepRatio : 0.5));
    const budget = getTierBudget();
    this.frameCache.trimTo(Math.floor(budget.frameCacheBytes * ratio));
    const targetInputs = ratio <= 0 ? 0 : Math.max(1, Math.floor(budget.maxDecoderReaders * ratio));
    while (this.inputs.size > targetInputs) {
      const oldest = this.inputs.keys().next().value;
      if (!oldest) break;
      const p = this.inputs.get(oldest); this.inputs.delete(oldest);
      evictReadersForInputKey(oldest, this.readers, this.seqCursors);
      void p?.then((r) => r?.input.dispose()).catch(() => undefined);
    }
    this.readers.clear(); this.seqCursors.disposeAll(); this.scrubCoalescer.clear();
  }

  pruneToMediaIds(validMediaIds: ReadonlySet<string>): number {
    let pruned = 0;
    for (const mediaId of [...this.media.keys()]) {
      if (validMediaIds.has(mediaId)) continue;
      this.media.delete(mediaId); this.reverseManifests.delete(mediaId);
      const bmp = this.imageBitmaps.get(mediaId);
      if (bmp) { try { bmp.close(); } catch { /* ignore */ } this.imageBitmaps.delete(mediaId); }
      this.frameCache.deletePrefix(`${mediaId}:`);
      for (const s of ['p', 'o'] as const) {
        const ik = `${mediaId}:${s}`, p = this.inputs.get(ik);
        if (p) { this.inputs.delete(ik); void p.then((r) => r?.input.dispose()).catch(() => undefined); }
        evictReadersForInputKey(ik, this.readers, this.seqCursors);
      }
      pruned += 1;
    }
    return pruned;
  }

  getCacheStats() { const b = getTierBudget(); return { entries: this.frameCache.size, bytes: this.frameCache.totalBytes, maxBytes: b.frameCacheBytes, readers: this.readers.size, maxReaders: b.maxDecoderReaders }; }

  private resolveKeyParams(mediaId: string, mode: DecodeQualityMode, maxLongSide?: number) {
    const entry = this.media.get(mediaId), useProxy = mode === 'proxy' && Boolean(entry?.proxy);
    const cap = maxLongSide !== undefined ? maxLongSide : mode === 'proxy' ? getTierBudget().previewLongSidePaused : 0;
    return { entry, useProxy, cap, readerKey: `${mediaId}:${useProxy ? 'proxy' : 'original'}:${cap || 'full'}` };
  }

  private getInput(mediaId: string, useProxy: boolean, blob: Blob): Promise<DecoderInputEntry | null> {
    const ik = `${mediaId}:${useProxy ? 'p' : 'o'}`;
    const hit = this.inputs.get(ik);
    if (hit) { this.inputs.delete(ik); this.inputs.set(ik, hit); return hit; }
    const maxReaders = Math.max(1, getTierBudget().maxDecoderReaders);
    while (this.inputs.size >= maxReaders) {
      const oldest = this.inputs.keys().next().value;
      if (!oldest) break;
      const p = this.inputs.get(oldest); this.inputs.delete(oldest);
      evictReadersForInputKey(oldest, this.readers, this.seqCursors);
      void p?.then((r) => r?.input.dispose()).catch(() => undefined);
    }
    const promise = (async () => {
      const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) });
      try { const track = await input.getPrimaryVideoTrack(); if (!track) { input.dispose(); return null; } return { input, track }; }
      catch (err) { input.dispose(); throw err; }
    })();
    this.inputs.set(ik, promise); return promise;
  }

  private getReader(mediaId: string, mode: DecodeQualityMode, maxLongSide?: number): Promise<DecoderReader | null> {
    const { entry, useProxy, cap, readerKey } = this.resolveKeyParams(mediaId, mode, maxLongSide);
    if (!entry || entry.kind !== 'video') return Promise.resolve(null);
    const res = this.readers.get(readerKey);
    if (res) { this.readers.delete(readerKey); this.readers.set(readerKey, res); return res; }
    const maxReaderCap = Math.max(2, getTierBudget().maxDecoderReaders * 2);
    while (this.readers.size >= maxReaderCap) {
      const oldestR = this.readers.keys().next().value;
      if (!oldestR) break;
      this.readers.delete(oldestR); this.seqCursors.resetKey(oldestR);
    }
    const blob = useProxy && entry.proxy ? entry.proxy : entry.original;
    const promise = this.getInput(mediaId, useProxy, blob).then((ent) => (ent ? { sink: new CanvasSink(ent.track, buildPreviewSinkOpts(ent.track.displayWidth || 0, ent.track.displayHeight || 0, cap, mode === 'proxy')) } : null));
    this.readers.set(readerKey, promise); return promise;
  }

  peekFrame(mediaId: string, sourceTimeSec: number, mode: DecodeQualityMode, maxLongSide?: number): CanvasImageSource | null {
    const { entry, useProxy, cap } = this.resolveKeyParams(mediaId, mode, maxLongSide);
    if (!entry) return null;
    if (entry.kind === 'image') return this.imageBitmaps.get(mediaId) ?? null;
    return entry.kind === 'video' ? (this.frameCache.get(`${mediaId}:${useProxy ? 'p' : 'o'}:${cap || 'full'}:${Math.max(0, Math.round(sourceTimeSec * 60))}`) ?? null) : null;
  }

  /** Bridges <video> cold-start/seek warmup using any cached quality tier (e.g. paused/scrub frame). */
  peekAnyCachedFrame(mediaId: string, sourceTimeSec: number): CanvasImageSource | null {
    const entry = this.media.get(mediaId);
    if (!entry) return null;
    if (entry.kind === 'image') return this.imageBitmaps.get(mediaId) ?? null;
    return this.frameCache.findByPrefixAndBucket(mediaId, Math.max(0, Math.round(sourceTimeSec * 60)), 3) ?? null;
  }

  async getFrame(
    mediaId: string, sourceTimeSec: number, mode: DecodeQualityMode,
    opts?: { readonly reversed?: boolean; readonly maxLongSide?: number; readonly sequential?: boolean; readonly scrub?: boolean }
  ): Promise<CanvasImageSource | null> {
    const { entry, useProxy, cap, readerKey } = this.resolveKeyParams(mediaId, mode, opts?.maxLongSide);
    if (!entry) return null;
    if (entry.kind === 'image') {
      const cachedImg = this.imageBitmaps.get(mediaId);
      if (cachedImg) return cachedImg;
      if (typeof createImageBitmap !== 'function') return null;
      const bmp = await createImageBitmap(entry.original);
      this.imageBitmaps.set(mediaId, bmp); return bmp;
    }
    if (entry.kind !== 'video') return null;
    const cacheKey = `${mediaId}:${useProxy ? 'p' : 'o'}:${cap || 'full'}:${Math.max(0, Math.round(sourceTimeSec * 60))}`;
    const hit = this.frameCache.get(cacheKey);
    if (hit) return hit;
    if (opts?.reversed) {
      const revHit = await tryReverseCachedFrame(this.reverseStorage, this.reverseManifests, entry, mediaId, sourceTimeSec);
      if (revHit) { this.putCachedFrame(cacheKey, revHit); return revHit; }
    }
    const reader = await this.getReader(mediaId, mode, opts?.maxLongSide);
    if (!reader) return null;
    const t = Math.max(0, sourceTimeSec);
    const decodeOne = async (): Promise<CanvasImageSource | null> => {
      const again = this.frameCache.get(cacheKey);
      if (again) return again;
      const wrapped = opts?.sequential ? await this.seqCursors.nextFrame(readerKey, reader.sink, t).catch(() => null) : await reader.sink.getCanvas(t).catch(() => null);
      if (!wrapped) return null;
      try { this.putCachedFrame(cacheKey, wrapped.canvas); return wrapped.canvas; } catch { return null; }
    };
    return opts?.scrub ? this.scrubCoalescer.request(mediaId, t, decodeOne, this.onSlowScrubMedia) : decodeOne();
  }

  prefetchAhead(mediaId: string, timesSec: readonly number[], mode: DecodeQualityMode, maxLongSide?: number): void {
    for (const t of timesSec.slice(0, 2)) { if (t >= 0) void this.getFrame(mediaId, t, mode, { maxLongSide, sequential: true }).catch(() => undefined); }
  }
  async dispose(): Promise<void> {
    this.scrubCoalescer.clear(); this.seqCursors.disposeAll();
    for (const bmp of this.imageBitmaps.values()) bmp.close();
    this.imageBitmaps.clear(); this.frameCache.clear();
    for (const rPromise of this.inputs.values()) { const r = await rPromise.catch(() => null); r?.input.dispose(); }
    this.inputs.clear(); this.readers.clear(); this.reverseManifests.clear();
  }
}
