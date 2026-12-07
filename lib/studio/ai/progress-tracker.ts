import type { BgRemovalProgress } from './bg-remover';

export interface MonotonicProgressController {
  setPhase: (label: string, floorPercent: number, trickleCeiling?: number) => void;
  reportStream: (key: string, current: number, total: number, label: string) => void;
  complete: (label: string) => void;
  stop: () => void;
}

/**
 * Strictly monotonic, asymptotically eased progress tracker.
 * Prevents backward jumps across multi-chunk WASM/ONNX downloads and stalls during GPU wait phases.
 */
export function createMonotonicProgress(
  onProgress?: (p: BgRemovalProgress) => void
): MonotonicProgressController {
  let currentPct = 4;
  let ceilingPct = 18;
  let activeLabel = 'Menyiapkan pemrosesan...';
  let timer: ReturnType<typeof setInterval> | null = null;
  const streams = new Map<string, { current: number; total: number }>();

  const emit = (force = false) => {
    const rounded = Math.max(0, Math.min(100, Math.round(currentPct)));
    if (force || onProgress) {
      onProgress?.({ label: activeLabel, percent: rounded });
    }
  };

  const ensureTimer = () => {
    if (timer !== null) return;
    timer = setInterval(() => {
      if (currentPct >= ceilingPct) return;
      const gap = ceilingPct - currentPct;
      const step = Math.max(0.28, gap * 0.07);
      currentPct = Math.min(ceilingPct, currentPct + step);
      emit();
    }, 120);
  };

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const setPhase = (label: string, floorPercent: number, trickleCeiling?: number) => {
    activeLabel = label;
    if (floorPercent > currentPct) {
      currentPct = Math.min(99, floorPercent);
    }
    if (typeof trickleCeiling === 'number') {
      ceilingPct = Math.max(currentPct, Math.min(96, trickleCeiling));
      ensureTimer();
    }
    emit(true);
  };

  const reportStream = (key: string, current: number, total: number, label: string) => {
    activeLabel = label;
    if (total > 0) {
      streams.set(key, { current: Math.min(total, Math.max(0, current)), total });
      let sumCur = 0;
      let sumTot = 0;
      for (const s of streams.values()) {
        sumCur += s.current;
        sumTot += s.total;
      }
      const ratio = sumTot > 0 ? sumCur / sumTot : 0;
      const mapped = 14 + ratio * 64;
      if (mapped > currentPct) {
        currentPct = Math.min(78, mapped);
      }
    }
    ceilingPct = Math.max(ceilingPct, Math.min(92, currentPct + 12));
    ensureTimer();
    emit();
  };

  const complete = (label: string) => {
    stop();
    activeLabel = label;
    currentPct = 100;
    emit(true);
  };

  ensureTimer();
  emit(true);

  return { setPhase, reportStream, complete, stop };
}
