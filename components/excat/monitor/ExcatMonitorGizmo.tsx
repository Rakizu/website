// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem } from '@/lib/excat/core/types';

interface ExcatMonitorGizmoProps {
  readonly clip: ClipItem | null;
  readonly dispatcher: ExcatDispatcher;
  readonly cropMode: boolean;
}

type DragKind = 'move' | 'scale' | 'rotate';

export function ExcatMonitorGizmo({ clip, dispatcher, cropMode }: ExcatMonitorGizmoProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [snapGuide, setSnapGuide] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const dragRef = useRef<{
    kind: DragKind;
    startX: number;
    startY: number;
    orig: ClipItem['transform'];
    centerPx: { x: number; y: number };
    key: string;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const box = boxRef.current;
      if (!d || !box || !clip) return;
      const rect = box.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) return;

      if (d.kind === 'move') {
        let nx = d.orig.x + (e.clientX - d.startX) / rect.width;
        let ny = d.orig.y + (e.clientY - d.startY) / rect.height;
        const sx = Math.abs(nx) < 0.015;
        const sy = Math.abs(ny) < 0.015;
        if (sx) nx = 0;
        if (sy) ny = 0;
        setSnapGuide({ x: sx, y: sy });
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { x: Number(nx.toFixed(3)), y: Number(ny.toFixed(3)) } }, { coalesceKey: d.key });
      } else if (d.kind === 'scale') {
        const dx = (e.clientX - d.startX) / Math.max(100, rect.width * 0.35);
        const nextScale = Math.max(0.1, Math.min(4, d.orig.scale + dx));
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { scale: Number(nextScale.toFixed(3)) } }, { coalesceKey: d.key });
      } else {
        const deg = (Math.atan2(e.clientY - d.centerPx.y, e.clientX - d.centerPx.x) * 180) / Math.PI + 90;
        const norm = Math.round(((deg + 180) % 360 + 360) % 360 - 180);
        dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { rotation: norm } }, { coalesceKey: d.key });
      }
    };

    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        setSnapGuide({ x: false, y: false });
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [clip, dispatcher]);

  if (!clip) return null;

  const startDrag = (e: React.PointerEvent, kind: DragKind) => {
    e.stopPropagation();
    const rect = boxRef.current?.getBoundingClientRect();
    dragRef.current = {
      kind,
      startX: e.clientX,
      startY: e.clientY,
      orig: clip.transform,
      centerPx: rect ? { x: rect.left + rect.width * (0.5 + clip.transform.x), y: rect.top + rect.height * (0.5 + clip.transform.y) } : { x: e.clientX, y: e.clientY },
      key: `gizmo_${kind}_${clip.id}_${Date.now()}`,
    };
  };

  const wPct = Math.max(12, Math.min(180, clip.transform.scale * 76));
  const hPct = Math.max(12, Math.min(180, clip.transform.scale * 62));

  return (
    <div ref={boxRef} className="absolute inset-0 pointer-events-none overflow-hidden">
      {snapGuide.x && <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#00D4DA]/85" />}
      {snapGuide.y && <div className="absolute left-0 right-0 top-1/2 h-px bg-[#00D4DA]/85" />}

      <div
        onPointerDown={(e) => startDrag(e, 'move')}
        style={{
          left: `${(0.5 + clip.transform.x) * 100}%`,
          top: `${(0.5 + clip.transform.y) * 100}%`,
          width: `${wPct}%`,
          height: `${hPct}%`,
          transform: `translate(-50%, -50%) rotate(${clip.transform.rotation}deg)`,
        }}
        className={`pointer-events-auto absolute border-2 cursor-move ${cropMode ? 'border-amber-400 border-dashed' : 'border-[#00D4DA]'}`}
      >
        <button
          type="button"
          aria-label="Rotate clip handle"
          onPointerDown={(e) => startDrag(e, 'rotate')}
          className="absolute -top-6 left-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#00D4DA] border border-[#071316] cursor-grab"
        />
        <span className="absolute -top-6 left-1/2 translate-x-3 px-1.5 py-0.5 rounded bg-[#0B0B0E]/90 border border-[#00D4DA]/40 text-[9px] font-mono text-[#00D4DA] whitespace-nowrap">
          {Math.round(clip.transform.scale * 100)}% · {Math.round(clip.transform.rotation)}°
        </span>

        {(
          [
            '-top-1.5 -left-1.5',
            '-top-1.5 left-1/2 -translate-x-1/2',
            '-top-1.5 -right-1.5',
            'top-1/2 -left-1.5 -translate-y-1/2',
            'top-1/2 -right-1.5 -translate-y-1/2',
            '-bottom-1.5 -left-1.5',
            '-bottom-1.5 left-1/2 -translate-x-1/2',
            '-bottom-1.5 -right-1.5',
          ] as const
        ).map((pos, idx) => (
          <span
            key={idx}
            onPointerDown={(e) => startDrag(e, 'scale')}
            className={`absolute w-2.5 h-2.5 rounded-xs bg-white border border-[#00D4DA] cursor-nwse-resize ${pos}`}
          />
        ))}
      </div>
    </div>
  );
}
