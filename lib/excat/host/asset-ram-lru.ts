// SPDX-License-Identifier: MIT

export const RAM_CACHE_MAX_ITEM_BYTES = 2 * 1024 * 1024;
export const RAM_CACHE_MAX_TOTAL_BYTES = 50 * 1024 * 1024;

const ramCache = new Map<string, Uint8Array>();
let ramTotalBytes = 0;

export function clearAssetRamCache(): void {
  ramCache.clear();
  ramTotalBytes = 0;
}

export function getAssetRamCacheStats(): { readonly count: number; readonly totalBytes: number } {
  return { count: ramCache.size, totalBytes: ramTotalBytes };
}

export function putAssetRamCache(id: string, bytes: Uint8Array): void {
  if (bytes.byteLength === 0 || bytes.byteLength > RAM_CACHE_MAX_ITEM_BYTES) return;
  const old = ramCache.get(id);
  if (old) { ramTotalBytes -= old.byteLength; ramCache.delete(id); }
  while (ramTotalBytes + bytes.byteLength > RAM_CACHE_MAX_TOTAL_BYTES && ramCache.size > 0) {
    const oldestKey = ramCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = ramCache.get(oldestKey);
    if (evicted) ramTotalBytes -= evicted.byteLength;
    ramCache.delete(oldestKey);
  }
  ramCache.set(id, bytes);
  ramTotalBytes += bytes.byteLength;
}

export function getAssetRamCache(id: string): Uint8Array | null {
  const hit = ramCache.get(id);
  if (!hit) return null;
  ramCache.delete(id);
  ramCache.set(id, hit);
  return hit;
}
