// SPDX-License-Identifier: MIT

export interface PllPlaybackSyncResult {
  readonly nextRate: number;
  readonly shouldHardSeek: boolean;
}

/** Smooth Phase-Locked Loop rate correction to avoid H.264 GOP flush micro-seeks. */
export function computePllPlaybackSync(
  currentSec: number,
  targetSec: number,
  baseRate: number,
  warmingUp = false
): PllPlaybackSyncResult {
  const safeBase = Math.max(0.25, Math.min(4, Number.isFinite(baseRate) ? baseRate : 1));
  if (!Number.isFinite(currentSec) || !Number.isFinite(targetSec)) {
    return { nextRate: safeBase, shouldHardSeek: false };
  }
  const err = targetSec - currentSec;
  const absErr = Math.abs(err);
  const hardThreshold = warmingUp ? Math.max(0.8, 0.5 * safeBase) : Math.max(0.24, 0.2 * safeBase);
  if (absErr > hardThreshold) {
    return { nextRate: safeBase, shouldHardSeek: true };
  }
  if (absErr <= 0.035) {
    return { nextRate: safeBase, shouldHardSeek: false };
  }
  const gain = Math.max(0.92, Math.min(1.08, 1 + err * 0.45));
  const nextRate = Math.max(0.25, Math.min(4, Number((safeBase * gain).toFixed(3))));
  return { nextRate, shouldHardSeek: false };
}
