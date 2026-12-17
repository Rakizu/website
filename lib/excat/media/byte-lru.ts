// SPDX-License-Identifier: MIT

export function estimateImageSourceBytes(src: CanvasImageSource): number {
  const rec = src as { width?: number; height?: number; displayWidth?: number; displayHeight?: number; videoWidth?: number; videoHeight?: number };
  const w = Number(rec.displayWidth ?? rec.videoWidth ?? rec.width ?? 0);
  const h = Number(rec.displayHeight ?? rec.videoHeight ?? rec.height ?? 0);
  if (w > 0 && h > 0) return Math.max(1024, Math.round(w) * Math.round(h) * 4);
  return 640 * 360 * 4;
}

export function releaseImageSource(src: CanvasImageSource | undefined): void {
  if (!src) return;
  if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) {
    try { src.close(); } catch { /* ignore */ }
  }
}

interface LruEntry<V> {
  readonly val: V;
  readonly bytes: number;
}

const HW_DECODER_OPTS = { hardwareAcceleration: 'prefer-hardware' as const, optimizeForLatency: true };

export function buildPreviewSinkOpts(displayWidth: number, displayHeight: number, cap: number, proxyFallback: boolean) {
  if (cap <= 0 || (!(displayWidth > cap || displayHeight > cap) && !(displayWidth === 0 && proxyFallback))) {
    return { decoderOptions: HW_DECODER_OPTS };
  }
  return displayHeight > displayWidth && displayHeight > 0
    ? { height: cap, decoderOptions: HW_DECODER_OPTS }
    : { width: cap, decoderOptions: HW_DECODER_OPTS };
}

export class ByteLruCache<V extends CanvasImageSource> {
  private readonly map = new Map<string, LruEntry<V>>();
  private currentBytes = 0;

  get size(): number { return this.map.size; }
  get totalBytes(): number { return this.currentBytes; }

  get(key: string): V | undefined {
    const hit = this.map.get(key);
    if (!hit) return undefined;
    this.map.delete(key);
    this.map.set(key, hit);
    return hit.val;
  }

  findByPrefixAndBucket(mediaId: string, targetBucket: number, maxBucketDelta = 2): V | undefined {
    const prefix = `${mediaId}:`;
    let bestVal: V | undefined;
    let bestDiff = maxBucketDelta + 1;
    for (const [k, entry] of this.map) {
      if (!k.startsWith(prefix)) continue;
      const sep = k.lastIndexOf(':');
      if (sep < 0) continue;
      const bucket = Number(k.slice(sep + 1));
      if (!Number.isFinite(bucket)) continue;
      const diff = Math.abs(bucket - targetBucket);
      if (diff < bestDiff) { bestDiff = diff; bestVal = entry.val; if (diff === 0) break; }
    }
    return bestVal;
  }

  put(key: string, val: V, maxBytes: number, explicitBytes?: number): void {
    const bytes = Math.max(1024, Math.round(explicitBytes ?? estimateImageSourceBytes(val)));
    const prev = this.map.get(key);
    if (prev) {
      this.map.delete(key);
      this.currentBytes = Math.max(0, this.currentBytes - prev.bytes);
      if (prev.val !== val) releaseImageSource(prev.val);
    }
    const limit = Math.max(bytes, maxBytes);
    this.trimTo(Math.max(0, limit - bytes), val);
    this.map.set(key, { val, bytes });
    this.currentBytes += bytes;
  }

  trimTo(targetBytes: number, keepVal?: V): void {
    const cap = Math.max(0, targetBytes);
    while (this.currentBytes > cap && this.map.size > 0) {
      const oldestKey = this.map.keys().next().value;
      if (oldestKey === undefined) break;
      const entry = this.map.get(oldestKey);
      this.map.delete(oldestKey);
      if (entry) {
        this.currentBytes = Math.max(0, this.currentBytes - entry.bytes);
        if (entry.val !== keepVal) releaseImageSource(entry.val);
      }
    }
  }

  deletePrefix(prefix: string): number {
    let removed = 0;
    for (const [k, entry] of [...this.map.entries()]) {
      if (!k.startsWith(prefix)) continue;
      this.map.delete(k);
      this.currentBytes = Math.max(0, this.currentBytes - entry.bytes);
      releaseImageSource(entry.val);
      removed += 1;
    }
    return removed;
  }

  clear(): void {
    for (const entry of this.map.values()) releaseImageSource(entry.val);
    this.map.clear();
    this.currentBytes = 0;
  }
}

export function evictReadersForInputKey(
  inputKey: string,
  readers: Map<string, Promise<unknown>>,
  seqCursors: { resetKey(key: string): void }
): void {
  const sep = inputKey.lastIndexOf(':');
  if (sep <= 0) return;
  const mediaId = inputKey.slice(0, sep);
  const modePrefix = inputKey.slice(sep + 1) === 'p' ? 'proxy' : 'original';
  const rPrefix = `${mediaId}:${modePrefix}:`;
  for (const rKey of [...readers.keys()]) {
    if (rKey.startsWith(rPrefix)) {
      readers.delete(rKey);
      seqCursors.resetKey(rKey);
    }
  }
}
