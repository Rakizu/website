// SPDX-License-Identifier: MIT

export type PooledCanvasSurface = HTMLCanvasElement | OffscreenCanvas;

interface PoolEntry {
  readonly key: string;
  readonly surface: PooledCanvasSurface;
}

const MAX_POOL_ENTRIES = 6;
const surfacePool: PoolEntry[] = [];

function makeSurface(width: number, height: number): PooledCanvasSurface | null {
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined') {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el;
  }
  return null;
}

export function acquirePooledSurface(width: number, height: number, slot = 'main'): PooledCanvasSurface | null {
  const w = Math.max(2, Math.round(width));
  const h = Math.max(2, Math.round(height));
  const key = `${slot}:${w}x${h}`;
  const idx = surfacePool.findIndex((e) => e.key === key);
  if (idx >= 0) {
    const [hit] = surfacePool.splice(idx, 1);
    surfacePool.push(hit);
    return hit.surface;
  }
  const created = makeSurface(w, h);
  if (!created) return null;
  surfacePool.push({ key, surface: created });
  if (surfacePool.length > MAX_POOL_ENTRIES) surfacePool.shift();
  return created;
}

export function clearSurfacePool(): void {
  surfacePool.length = 0;
}

export function getSurfacePoolSize(): number {
  return surfacePool.length;
}
