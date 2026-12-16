// SPDX-License-Identifier: MIT
'use client';

import { useRef, useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { computeTwoFingerTransform, type TouchPoint2D } from '@/lib/excat/core/touch-gesture-math';
import type { ClipItem } from '@/lib/excat/core/types';

export function useMonitorTouchGestures(params: {
  readonly clip: ClipItem | null;
  readonly boxRef: React.RefObject<HTMLDivElement | null>;
  readonly dispatcher: ExcatDispatcher;
  readonly onCancelSingleDrag: () => void;
}) {
  const { clip, boxRef, dispatcher, onCancelSingleDrag } = params;
  const pointersRef = useRef(new Map<number, TouchPoint2D>());
  const pinchRef = useRef<{ p1: TouchPoint2D; p2: TouchPoint2D; orig: ClipItem['transform']; key: string } | null>(null);
  const [snapState, setSnapState] = useState<{ x: boolean; y: boolean; angle: boolean }>({ x: false, y: false, angle: false });
  const [pinching, setPinching] = useState(false);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!clip || e.pointerType === 'mouse') return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 2) {
      onCancelSingleDrag();
      const [p1, p2] = [...pointersRef.current.values()];
      pinchRef.current = { p1, p2, orig: clip.transform, key: `pinch_${clip.id}_${Date.now()}` };
      setPinching(true);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!clip || !pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size < 2 || !pinchRef.current) return;
    const rect = boxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 1 || rect.height <= 1) return;
    const [cur1, cur2] = [...pointersRef.current.values()];
    const res = computeTwoFingerTransform(pinchRef.current.orig, pinchRef.current.p1, pinchRef.current.p2, cur1, cur2, rect);
    setSnapState({ x: res.snappedX, y: res.snappedY, angle: res.snappedAngle });
    dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: res.patch }, { coalesceKey: pinchRef.current.key });
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchRef.current = null;
      setPinching(false);
      setSnapState({ x: false, y: false, angle: false });
    }
  };

  return { pinching, snapState, onPointerDown, onPointerMove, onPointerEnd };
}
