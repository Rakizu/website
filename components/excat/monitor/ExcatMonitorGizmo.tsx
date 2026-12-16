// SPDX-License-Identifier: MIT
'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem, CropRect, MediaAsset } from '@/lib/excat/core/types';
import type { TransientPlayheadListener } from '@/lib/excat/media/transient-store';
import { computeClipGizmoBounds, computeCropPatch, computeRadialScale, isClipActiveAtPlayhead, type CropEdge } from '@/lib/excat/render/gizmo-bounds';
import { useMonitorTouchGestures } from '@/hooks/excat/useMonitorTouchGestures';

export interface ExcatMonitorGizmoProps {
  readonly clip: ClipItem | null;
  readonly mediaAsset: MediaAsset | null;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
  readonly playhead: Tick;
  readonly getPlayhead?: () => Tick;
  readonly subscribePlayhead?: (fn: TransientPlayheadListener) => () => void;
  readonly playing: boolean;
  readonly isTouchLayout?: boolean;
  readonly mode: 'none' | 'transform' | 'crop';
  readonly onActivateTransform: () => void;
  readonly dispatcher: ExcatDispatcher;
}

type DragKind = 'move' | 'scale' | 'rotate' | 'crop';
const CORNER_HANDLES: readonly { readonly edge: CropEdge; readonly cls: string }[] = [
  { edge: 'nw', cls: '-top-2 -left-2 cursor-nwse-resize' }, { edge: 'ne', cls: '-top-2 -right-2 cursor-nesw-resize' },
  { edge: 'sw', cls: '-bottom-2 -left-2 cursor-nesw-resize' }, { edge: 'se', cls: '-bottom-2 -right-2 cursor-nwse-resize' },
];
const CROP_EDGE_HANDLES: readonly { readonly edge: CropEdge; readonly cls: string }[] = [
  { edge: 'n', cls: '-top-1.5 left-1/2 -translate-x-1/2 w-6 h-2 cursor-ns-resize' },
  { edge: 's', cls: '-bottom-1.5 left-1/2 -translate-x-1/2 w-6 h-2 cursor-ns-resize' },
  { edge: 'w', cls: 'top-1/2 -left-1.5 -translate-y-1/2 w-2 h-6 cursor-ew-resize' },
  { edge: 'e', cls: 'top-1/2 -right-1.5 -translate-y-1/2 w-2 h-6 cursor-ew-resize' },
];

export function ExcatMonitorGizmo(p: ExcatMonitorGizmoProps) {
  const { clip, mediaAsset, canvasWidth, canvasHeight, playhead, getPlayhead, subscribePlayhead, playing, isTouchLayout, mode, onActivateTransform, dispatcher } = p;
  const boxRef = useRef<HTMLDivElement>(null);
  const clipFrameRef = useRef<HTMLDivElement>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [activeDrag, setActiveDrag] = useState<DragKind | null>(null);
  const dragRef = useRef<{
    pointerId: number; kind: DragKind; edge?: CropEdge; startX: number; startY: number;
    orig: ClipItem['transform']; origCrop: CropRect; boxSizePx: { w: number; h: number }; centerPx: { x: number; y: number }; key: string;
  } | null>(null);

  const cancelSingleDrag = useCallback(() => {
    dragRef.current = null;
    setActiveDrag(null);
    setSnapGuide({ x: false, y: false });
  }, []);

  const touchPinch = useMonitorTouchGestures({ clip: mode !== 'crop' ? clip : null, boxRef, dispatcher, onCancelSingleDrag: cancelSingleDrag });

  const subscribe = useCallback((fn: () => void) => (subscribePlayhead ? subscribePlayhead(() => fn()) : () => {}), [subscribePlayhead]);
  const isAtPlayhead = useSyncExternalStore(
    subscribe,
    () => Boolean(clip && isClipActiveAtPlayhead(clip, getPlayhead ? getPlayhead() : playhead)),
    () => Boolean(clip && isClipActiveAtPlayhead(clip, playhead))
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const rect = boxRef.current?.getBoundingClientRect();
      if (!d || d.pointerId !== e.pointerId || !rect || !clip || rect.width <= 1 || rect.height <= 1) return;
      if (d.kind === 'move') {
        let nx = d.orig.x + (e.clientX - d.startX) / rect.width;
        let ny = d.orig.y + (e.clientY - d.startY) / rect.height;
        const sx = Math.abs(nx) < 0.015, sy = Math.abs(ny) < 0.015;
        if (sx) nx = 0;
        if (sy) ny = 0;
        setSnapGuide({ x: sx, y: sy });
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) } }, { coalesceKey: d.key });
      } else if (d.kind === 'scale') {
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { scale: computeRadialScale(d.orig.scale, { x: d.startX, y: d.startY }, { x: e.clientX, y: e.clientY }, d.centerPx) } }, { coalesceKey: d.key });
      } else if (d.kind === 'rotate') {
        const deg = (Math.atan2(e.clientY - d.centerPx.y, e.clientX - d.centerPx.x) * 180) / Math.PI + 90;
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { rotation: Math.round(((deg + 180) % 360 + 360) % 360 - 180) } }, { coalesceKey: d.key });
      } else if (d.edge) {
        dispatcher.dispatch({ op: 'clipSetCrop', clipId: clip.id, patch: computeCropPatch(d.origCrop, d.edge, e.clientX - d.startX, e.clientY - d.startY, d.boxSizePx.w, d.boxSizePx.h, d.orig.rotation) }, { coalesceKey: d.key });
      }
    };
    const onUp = (e: PointerEvent) => { if (dragRef.current?.pointerId === e.pointerId) cancelSingleDrag(); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); window.removeEventListener('pointercancel', onUp); };
  }, [clip, dispatcher, cancelSingleDrag]);

  if (!clip || playing || !isAtPlayhead) return null;
  const bounds = computeClipGizmoBounds(clip, canvasWidth, canvasHeight, mediaAsset, clip.start);
  if (!bounds) return null;
  if (mode === 'none') {
    return (
      <div
        ref={boxRef} onPointerDown={touchPinch.onPointerDown} onPointerMove={touchPinch.onPointerMove}
        onPointerUp={touchPinch.onPointerEnd} onPointerCancel={touchPinch.onPointerEnd}
        onClick={(e) => { e.stopPropagation(); if (!touchPinch.pinching) onActivateTransform(); }}
        aria-label="Activate clip transform" className="absolute inset-0 cursor-default touch-none"
      />
    );
  }

  const startDrag = (e: React.PointerEvent, kind: DragKind, edge?: CropEdge) => {
    e.stopPropagation();
    const rect = boxRef.current?.getBoundingClientRect();
    const fRect = clipFrameRef.current?.getBoundingClientRect();
    dragRef.current = {
      pointerId: e.pointerId, kind, edge, startX: e.clientX, startY: e.clientY, orig: clip.transform, origCrop: clip.crop,
      boxSizePx: fRect ? { w: fRect.width, h: fRect.height } : { w: rect?.width ?? 100, h: rect?.height ?? 100 },
      centerPx: rect ? { x: rect.left + rect.width * (0.5 + clip.transform.x), y: rect.top + rect.height * (0.5 + clip.transform.y) } : { x: e.clientX, y: e.clientY },
      key: `gizmo_${kind}_${clip.id}_${Date.now()}`,
    };
    setActiveDrag(kind);
  };

  const cropHud = `${Math.round((clip.crop.right - clip.crop.left) * 100)}×${Math.round((clip.crop.bottom - clip.crop.top) * 100)}%`;
  const cornerSz = isTouchLayout ? 'w-4 h-4 before:content-[""] before:absolute before:-inset-3' : 'w-2.5 h-2.5';

  return (
    <div ref={boxRef} onPointerDown={touchPinch.onPointerDown} onPointerMove={touchPinch.onPointerMove} onPointerUp={touchPinch.onPointerEnd} onPointerCancel={touchPinch.onPointerEnd} className="absolute inset-0 pointer-events-none touch-none">
      {(snapGuide.x || snapGuide.y || touchPinch.snapState.x || touchPinch.snapState.y) && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          {(snapGuide.x || touchPinch.snapState.x) && <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#00D4DA]/85" />}
          {(snapGuide.y || touchPinch.snapState.y) && <div className="absolute left-0 right-0 top-1/2 h-px bg-[#00D4DA]/85" />}
        </div>
      )}
      <div
        ref={clipFrameRef} onPointerDown={(e) => startDrag(e, 'move')}
        style={{ left: `${bounds.leftPct}%`, top: `${bounds.topPct}%`, width: `${bounds.widthPct}%`, height: `${bounds.heightPct}%`, transform: `translate(-50%, -50%) rotate(${bounds.rotationDeg}deg)` }}
        className={`pointer-events-auto absolute border cursor-move touch-none ${mode === 'crop' ? 'border-amber-400 border-dashed bg-amber-400/5' : 'border-[#00D4DA]/90'}`}
      >
        {mode === 'transform' && (
          <>
            <span className="pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 w-px h-4 bg-[#00D4DA]/80" />
            <button type="button" onPointerDown={(e) => startDrag(e, 'rotate')} aria-label="Rotate clip handle" className={`absolute -top-6 left-1/2 -translate-x-1/2 ${isTouchLayout ? 'w-5 h-5 before:content-[""] before:absolute before:-inset-3' : 'w-3.5 h-3.5'} rounded-full bg-[#00D4DA] border border-[#071316] cursor-grab active:cursor-grabbing`} />
          </>
        )}
        {(activeDrag || touchPinch.pinching) && (
          <span className="pointer-events-none absolute -top-6 left-1/2 translate-x-3 px-1.5 py-0.5 rounded bg-[#0B0B0E]/90 border border-[#00D4DA]/40 text-[9px] font-mono text-[#00D4DA] whitespace-nowrap">
            {mode === 'crop' ? `Crop ${cropHud}` : `${Math.round(clip.transform.scale * 100)}% · ${Math.round(clip.transform.rotation)}°`}
          </span>
        )}
        {CORNER_HANDLES.map(({ edge, cls }) => (
          <span key={edge} onPointerDown={(e) => startDrag(e, mode === 'crop' ? 'crop' : 'scale', edge)} className={`absolute rounded-xs bg-white border ${cornerSz} ${mode === 'crop' ? 'border-amber-400' : 'border-[#00D4DA]'} ${cls}`} />
        ))}
        {mode === 'crop' && CROP_EDGE_HANDLES.map(({ edge, cls }) => (
          <span key={edge} onPointerDown={(e) => startDrag(e, 'crop', edge)} className={`absolute rounded-xs bg-amber-400 border border-[#071316] ${cls}`} />
        ))}
      </div>
    </div>
  );
}
