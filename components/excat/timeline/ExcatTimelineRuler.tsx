// SPDX-License-Identifier: MIT
'use client';

import { useMemo } from 'react';
import { ticksToSeconds } from '@/lib/excat/core/ticks';
import type { Marker } from '@/lib/excat/core/types';
import { computeVisibleRulerSeconds } from './timeline-viewport-math';

interface ExcatTimelineRulerProps {
  readonly scrollLeft: number;
  readonly viewportWidth: number;
  readonly totalSec: number;
  readonly pxPerSec: number;
  readonly markers: readonly Marker[];
  readonly onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => void;
  readonly onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  readonly onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => void;
  readonly onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export function ExcatTimelineRuler(p: ExcatTimelineRulerProps) {
  const { scrollLeft, viewportWidth, totalSec, pxPerSec, markers } = p;
  const marks = useMemo(
    () => computeVisibleRulerSeconds(scrollLeft, viewportWidth, totalSec, pxPerSec),
    [scrollLeft, viewportWidth, totalSec, pxPerSec]
  );
  const minPx = Math.max(0, scrollLeft - 128);
  const maxPx = scrollLeft + Math.max(320, viewportWidth) + 128;

  return (
    <div
      onPointerDown={p.onPointerDown}
      onPointerMove={p.onPointerMove}
      onPointerUp={p.onPointerUp}
      onPointerCancel={p.onPointerCancel}
      className="h-6 border-b border-white/10 bg-[#161619] relative cursor-ew-resize select-none touch-none"
    >
      {marks.map((s) => (
        <div key={s} style={{ left: s * pxPerSec }} className="absolute top-0 bottom-0 border-l border-white/15 pl-1 text-[9px] font-mono text-[#71717A]">{s}s</div>
      ))}
      {markers.map((m) => {
        const left = Math.round(ticksToSeconds(m.at) * pxPerSec);
        if (left < minPx || left > maxPx) return null;
        return <div key={m.id} style={{ left }} title={m.label} className="absolute bottom-0 w-1.5 h-2.5 bg-[#00D4DA]" />;
      })}
    </div>
  );
}
