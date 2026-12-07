// SPDX-License-Identifier: MIT

import type { Tick } from './ticks';
import type { Sequence } from './types';

export function collectSnapTargets(
  seq: Sequence,
  excludeClipIds: ReadonlySet<string>,
  playhead: Tick
): Tick[] {
  const set = new Set<number>([0, playhead]);
  for (const marker of seq.markers) {
    set.add(marker.at);
  }
  for (const clip of Object.values(seq.clips)) {
    if (excludeClipIds.has(clip.id)) continue;
    set.add(clip.start);
    set.add(clip.start + clip.length);
  }
  return Array.from(set)
    .sort((a, b) => a - b)
    .map((n) => n as Tick);
}

export function findSnapTarget(
  candidateTick: number,
  targets: readonly Tick[],
  toleranceTicks: number
): { readonly snappedTick: Tick; readonly guideTick: Tick | null } {
  const clamped = Math.max(0, Math.round(candidateTick));
  if (toleranceTicks <= 0 || targets.length === 0) {
    return { snappedTick: clamped as Tick, guideTick: null };
  }

  let bestDist = toleranceTicks + 1;
  let bestTarget: Tick | null = null;
  for (const t of targets) {
    const dist = Math.abs(clamped - t);
    if (dist <= toleranceTicks && dist < bestDist) {
      bestDist = dist;
      bestTarget = t;
    }
  }

  if (bestTarget !== null) {
    return { snappedTick: bestTarget, guideTick: bestTarget };
  }
  return { snappedTick: clamped as Tick, guideTick: null };
}
