// SPDX-License-Identifier: MIT

export type MemoryPressureLevel = 'ok' | 'warn' | 'critical';

export function readJsHeapRatio(): number | null {
  try {
    const perf = typeof performance !== 'undefined' ? performance : undefined;
    const mem = (perf as { memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number } } | undefined)?.memory;
    if (!mem || !mem.usedJSHeapSize || !mem.jsHeapSizeLimit || mem.jsHeapSizeLimit <= 0) return null;
    return mem.usedJSHeapSize / mem.jsHeapSizeLimit;
  } catch {
    return null;
  }
}

export function classifyMemoryPressure(ratio: number | null): MemoryPressureLevel {
  if (ratio === null || !Number.isFinite(ratio)) return 'ok';
  if (ratio >= 0.85) return 'critical';
  if (ratio >= 0.70) return 'warn';
  return 'ok';
}

export function startMemoryPressureMonitor(
  onPressure: (level: Exclude<MemoryPressureLevel, 'ok'>, ratio: number) => void,
  intervalMs = 4000
): () => void {
  if (typeof window === 'undefined' || readJsHeapRatio() === null) return () => {};
  const id = window.setInterval(() => {
    const ratio = readJsHeapRatio();
    const level = classifyMemoryPressure(ratio);
    if (level !== 'ok' && ratio !== null) onPressure(level, ratio);
  }, Math.max(1000, intervalMs));
  return () => window.clearInterval(id);
}
