// SPDX-License-Identifier: MIT

import type { ClipItem } from '../core/types';

export interface SequenceClipIndex {
  readonly allByLane: ReadonlyMap<string, readonly ClipItem[]>;
  readonly videoMediaByLane: ReadonlyMap<string, readonly ClipItem[]>;
}

const INDEX_CACHE = new WeakMap<Record<string, ClipItem>, SequenceClipIndex>();
const EMPTY_CLIPS: readonly ClipItem[] = Object.freeze([]);

function sortByStartAsc(a: ClipItem, b: ClipItem): number {
  return a.start - b.start;
}

/**
 * Returns a cached per-lane sorted clip index keyed by immutable `seq.clips` reference.
 * Avoids rebuilding per-lane `.filter().sort()` arrays on every playback frame.
 */
export function getSequenceClipIndex(clips: Record<string, ClipItem>): SequenceClipIndex {
  const hit = INDEX_CACHE.get(clips);
  if (hit) return hit;

  const allByLane = new Map<string, ClipItem[]>();
  const videoMediaByLane = new Map<string, ClipItem[]>();
  const values = Object.values(clips);
  for (let i = 0; i < values.length; i += 1) {
    const c = values[i];
    if (c.disabled) continue;
    let laneList = allByLane.get(c.laneId);
    if (!laneList) { laneList = []; allByLane.set(c.laneId, laneList); }
    laneList.push(c);
    if (c.kind === 'media') {
      let mediaList = videoMediaByLane.get(c.laneId);
      if (!mediaList) { mediaList = []; videoMediaByLane.set(c.laneId, mediaList); }
      mediaList.push(c);
    }
  }
  for (const list of allByLane.values()) list.sort(sortByStartAsc);
  for (const list of videoMediaByLane.values()) list.sort(sortByStartAsc);

  const built: SequenceClipIndex = { allByLane, videoMediaByLane };
  INDEX_CACHE.set(clips, built);
  return built;
}

export function getIndexedLaneClips(map: ReadonlyMap<string, readonly ClipItem[]>, laneId: string): readonly ClipItem[] {
  return map.get(laneId) ?? EMPTY_CLIPS;
}
