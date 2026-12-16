// SPDX-License-Identifier: MIT

type CachedThumb = ImageBitmap | HTMLImageElement;

const MAX_TIMELINE_THUMBS = 120;
const cache = new Map<string, CachedThumb>();
const inFlight = new Set<string>();

function evictIfNeeded(): void {
  while (cache.size >= MAX_TIMELINE_THUMBS) {
    const oldestKey = cache.keys().next().value;
    if (!oldestKey) break;
    const val = cache.get(oldestKey);
    cache.delete(oldestKey);
    if (val && typeof ImageBitmap !== 'undefined' && val instanceof ImageBitmap) {
      try { val.close(); } catch { /* ignore */ }
    }
  }
}

function isThumbReady(v: CachedThumb): boolean {
  if (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap) return v.width > 0;
  return 'complete' in v && v.complete && v.naturalWidth > 0;
}

function loadFallbackImg(url: string, onLoad: () => void): void {
  if (typeof Image === 'undefined') { inFlight.delete(url); return; }
  const img = new Image();
  img.onload = () => { inFlight.delete(url); evictIfNeeded(); cache.set(url, img); onLoad(); };
  img.onerror = () => { inFlight.delete(url); };
  img.src = url;
}

/** True-LRU timeline thumbnail loader decoding downscaled ImageBitmap (`resizeHeight: 80`) off-thread when supported. */
export function getTimelineThumbnail(url: string, onLoad: () => void): CachedThumb | null {
  const hit = cache.get(url);
  if (hit) {
    cache.delete(url);
    cache.set(url, hit);
    return isThumbReady(hit) ? hit : null;
  }
  if (inFlight.has(url)) return null;
  inFlight.add(url);

  if (typeof createImageBitmap === 'function' && typeof fetch === 'function') {
    void fetch(url)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('thumb fetch'))))
      .then((blob) => createImageBitmap(blob, { resizeHeight: 80 }))
      .then((bmp) => {
        inFlight.delete(url);
        evictIfNeeded();
        cache.set(url, bmp);
        onLoad();
      })
      .catch(() => loadFallbackImg(url, onLoad));
    return null;
  }

  loadFallbackImg(url, onLoad);
  return null;
}

export function clearTimelineThumbnailCache(): void {
  for (const val of cache.values()) {
    if (typeof ImageBitmap !== 'undefined' && val instanceof ImageBitmap) {
      try { val.close(); } catch { /* ignore */ }
    }
  }
  cache.clear();
  inFlight.clear();
}
