// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { collectSnapTargets, findSnapTarget } from '@/lib/excat/core/snap-engine';
import { asTick, secondsToTicks, ticksToSeconds, type Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, Sequence } from '@/lib/excat/core/types';

export type TimelineToolMode = 'select' | 'blade';

interface ActiveGesture {
  readonly pointerId: number;
  readonly kind: 'move' | 'trim-left' | 'trim-right';
  readonly clip: ClipItem;
  readonly startClientX: number;
  readonly moved: boolean;
  readonly coalesceKey: string;
}

export function useTimelinePointer(params: {
  readonly sequence: Sequence;
  readonly dispatcher: ExcatDispatcher;
  readonly playhead?: Tick;
  readonly getPlayhead?: () => Tick;
  readonly pxPerSec: number;
  readonly snapEnabled: boolean;
  readonly toolMode: TimelineToolMode;
  readonly trackListRef: React.RefObject<HTMLDivElement | null>;
  readonly onSelectClip: (clipId: string | null) => void;
}) {
  const { sequence, dispatcher, playhead, getPlayhead, pxPerSec, snapEnabled, toolMode, trackListRef, onSelectClip } = params;
  const [snapGuideTick, setSnapGuideTick] = useState<Tick | null>(null);
  const gestureRef = useRef<ActiveGesture | null>(null);
  const playheadRef = useRef<Tick>(playhead ?? asTick(0));
  useEffect(() => { if (playhead !== undefined) playheadRef.current = playhead; }, [playhead]);

  const clientXToTick = useCallback(
    (clientX: number, scrollEl: HTMLDivElement | null): Tick => {
      if (!scrollEl) return asTick(0);
      const rect = scrollEl.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left + scrollEl.scrollLeft);
      return asTick(secondsToTicks(x / pxPerSec));
    },
    [pxPerSec]
  );

  const abortClipGesture = useCallback(() => {
    if (gestureRef.current) {
      gestureRef.current = null;
      setSnapGuideTick(null);
    }
  }, []);

  const startClipGesture = (e: React.PointerEvent, clip: ClipItem, kind: ActiveGesture['kind']) => {
    e.stopPropagation();
    onSelectClip(clip.id);
    if (toolMode === 'blade' && kind === 'move') {
      const cutAt = clientXToTick(e.clientX, trackListRef.current);
      if (cutAt > clip.start && cutAt < clip.start + clip.length) {
        dispatcher.dispatch({ op: 'clipSplit', clipIds: [clip.id], at: cutAt });
      }
      return;
    }
    const lane = sequence.lanes[clip.laneId];
    if (lane?.locked) return;
    gestureRef.current = { pointerId: e.pointerId, kind, clip, startClientX: e.clientX, moved: kind !== 'move', coalesceKey: `${kind}_${clip.id}_${Date.now()}` };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const g = gestureRef.current;
      if (!g || e.pointerId !== g.pointerId) return;
      const dxPx = e.clientX - g.startClientX;
      if (!g.moved) {
        if (Math.abs(dxPx) < 6) return;
        gestureRef.current = { ...g, moved: true };
      }
      const curClip = sequence.clips[g.clip.id] ?? g.clip;
      const rawDelta = (dxPx < 0 ? -1 : 1) * Math.round(secondsToTicks(Math.abs(dxPx) / pxPerSec));
      const tol = Math.round(secondsToTicks(10 / pxPerSec));
      const exclude = new Set([g.clip.id]);
      const curPlayhead = getPlayhead ? getPlayhead() : playheadRef.current;
      const targets = snapEnabled ? collectSnapTargets(sequence, exclude, curPlayhead) : [];

      if (g.kind === 'move') {
        const rawStart = Math.max(0, g.clip.start + rawDelta);
        const snapStart = snapEnabled ? findSnapTarget(rawStart, targets, tol) : { snappedTick: asTick(rawStart), guideTick: null };
        const snapEnd = snapEnabled && !snapStart.guideTick
          ? findSnapTarget(rawStart + g.clip.length, targets, tol)
          : { snappedTick: asTick(rawStart + g.clip.length), guideTick: null };
        const finalStart = snapStart.guideTick !== null ? snapStart.snappedTick : snapEnd.guideTick !== null ? Math.max(0, snapEnd.snappedTick - g.clip.length) : rawStart;
        setSnapGuideTick(snapStart.guideTick ?? snapEnd.guideTick);

        let targetLaneId = curClip.laneId;
        const listEl = trackListRef.current;
        if (listEl) {
          const lanesTopDown = [...sequence.laneOrder].reverse().map((id) => sequence.lanes[id]).filter(Boolean);
          const rect = listEl.getBoundingClientRect();
          const idx = Math.floor((e.clientY - rect.top + listEl.scrollTop - 24) / 48);
          const candidateLane = lanesTopDown[idx];
          if (candidateLane && !candidateLane.locked && candidateLane.kind === sequence.lanes[g.clip.laneId]?.kind) targetLaneId = candidateLane.id;
        }
        const moveDelta = finalStart - curClip.start;
        if (moveDelta !== 0 || targetLaneId !== curClip.laneId) {
          const ids = sequence.linkedAudio && curClip.linkGroup
            ? Object.values(sequence.clips).filter((c) => c.linkGroup === curClip.linkGroup).map((c) => c.id)
            : [curClip.id];
          dispatcher.dispatch(
            { op: 'clipMove', clipIds: ids, delta: moveDelta, laneId: ids.length === 1 ? targetLaneId : undefined },
            { coalesceKey: g.coalesceKey }
          );
        }
      } else if (g.kind === 'trim-left') {
        const rawEdge = Math.max(0, Math.min(g.clip.start + g.clip.length - secondsToTicks(0.1), g.clip.start + rawDelta));
        const snapped = snapEnabled ? findSnapTarget(rawEdge, targets, tol) : { snappedTick: asTick(rawEdge), guideTick: null };
        setSnapGuideTick(snapped.guideTick);
        dispatcher.dispatch({ op: 'clipTrim', clipId: g.clip.id, edge: 'start', to: snapped.snappedTick }, { coalesceKey: g.coalesceKey });
      } else {
        const rawEnd = Math.max(g.clip.start + secondsToTicks(0.1), g.clip.start + g.clip.length + rawDelta);
        const snapped = snapEnabled ? findSnapTarget(rawEnd, targets, tol) : { snappedTick: asTick(rawEnd), guideTick: null };
        setSnapGuideTick(snapped.guideTick);
        dispatcher.dispatch({ op: 'clipTrim', clipId: g.clip.id, edge: 'end', to: snapped.snappedTick }, { coalesceKey: g.coalesceKey });
      }
    };

    const onUp = (e: PointerEvent) => {
      if (gestureRef.current?.pointerId === e.pointerId) abortClipGesture();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [sequence, dispatcher, getPlayhead, pxPerSec, snapEnabled, trackListRef, abortClipGesture]);

  const snapGuidePx = snapGuideTick !== null ? Math.round(ticksToSeconds(snapGuideTick) * pxPerSec) : null;
  return { startClipGesture, abortClipGesture, clientXToTick, snapGuidePx };
}
