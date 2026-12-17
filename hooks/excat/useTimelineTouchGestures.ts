// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useRef } from 'react';
import { computePinchZoomTimeline } from '@/lib/excat/core/touch-gesture-math';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';

export function useTimelineTouchGestures(params: {
  readonly scrollRef: React.RefObject<HTMLDivElement | null>;
  readonly pxPerSec: number;
  readonly clientXToTick: (clientX: number, scrollEl: HTMLDivElement | null) => Tick;
  readonly onSeek: (at: Tick) => void;
  readonly onScrubStart?: (at: Tick) => void;
  readonly onScrubMove?: (at: Tick) => void;
  readonly onScrubEnd?: (at?: Tick) => void;
  readonly onSetZoom: (px: number) => void;
  readonly onAbortClipGesture: () => void;
  readonly onOpenContextMenu: (x: number, y: number, clip: ClipItem) => void;
}) {
  const { scrollRef, pxPerSec, clientXToTick, onSeek, onScrubStart, onScrubMove, onScrubEnd, onSetZoom, onAbortClipGesture, onOpenContextMenu } = params;
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ startDist: number; startPx: number; startScroll: number; midX: number } | null>(null);
  const scrubPtrRef = useRef<number | null>(null);
  const lpTimerRef = useRef<number | null>(null);
  const lpStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = () => {
    if (lpTimerRef.current !== null) { window.clearTimeout(lpTimerRef.current); lpTimerRef.current = null; }
    lpStartRef.current = null;
  };

  useEffect(() => () => clearLongPress(), []);

  const onRulerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    clearLongPress();
    scrubPtrRef.current = e.pointerId;
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ }
    (onScrubStart ?? onSeek)(clientXToTick(e.clientX, scrollRef.current));
  };
  const onRulerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubPtrRef.current !== e.pointerId) return;
    const coalesced = (e.nativeEvent as PointerEvent & { getCoalescedEvents?: () => PointerEvent[] }).getCoalescedEvents?.();
    const clientX = coalesced && coalesced.length > 0 ? coalesced[coalesced.length - 1].clientX : e.clientX;
    (onScrubMove ?? onSeek)(clientXToTick(clientX, scrollRef.current));
  };
  const onRulerPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scrubPtrRef.current !== e.pointerId) return;
    scrubPtrRef.current = null;
    try { e.currentTarget.releasePointerCapture?.(e.pointerId); } catch { /* synthetic pointer */ }
    onScrubEnd?.(clientXToTick(e.clientX, scrollRef.current));
  };

  const onContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size >= 2) {
      clearLongPress();
      onAbortClipGesture();
      const [p1, p2] = [...pointersRef.current.values()];
      const el = scrollRef.current;
      const rect = el?.getBoundingClientRect();
      pinchRef.current = {
        startDist: Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        startPx: pxPerSec,
        startScroll: el?.scrollLeft ?? 0,
        midX: Math.max(0, (p1.x + p2.x) * 0.5 - (rect?.left ?? 0)),
      };
    }
  };

  const onContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [p1, p2] = [...pointersRef.current.values()];
      const curDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const res = computePinchZoomTimeline(pinchRef.current.startPx, pinchRef.current.startScroll, pinchRef.current.startDist, curDist, pinchRef.current.midX);
      onSetZoom(res.nextPxPerSec);
      if (scrollRef.current) scrollRef.current.scrollLeft = res.nextScrollLeft;
    }
  };

  const onContainerPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) pinchRef.current = null;
  };

  const startLongPress = (x: number, y: number, clip: ClipItem) => {
    clearLongPress();
    if (pointersRef.current.size >= 2) return;
    lpStartRef.current = { x, y };
    lpTimerRef.current = window.setTimeout(() => {
      lpTimerRef.current = null;
      navigator.vibrate?.(12);
      onOpenContextMenu(x, y, clip);
    }, 500);
  };

  const moveLongPress = (x: number, y: number) => {
    if (!lpStartRef.current) return;
    if (Math.hypot(x - lpStartRef.current.x, y - lpStartRef.current.y) > 8) clearLongPress();
  };

  return {
    onRulerPointerDown, onRulerPointerMove, onRulerPointerEnd,
    onContainerPointerDown, onContainerPointerMove, onContainerPointerEnd,
    startLongPress, moveLongPress, cancelLongPress: clearLongPress,
  };
}
