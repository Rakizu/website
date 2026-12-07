// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Check, Eraser, Paintbrush } from 'lucide-react';
import type { FractionalStroke } from '@/lib/excat/ai/mask-store';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatMaskBrushOverlayProps {
  readonly active: boolean;
  readonly locale: ExcatLocale;
  readonly onCommitStroke: (stroke: FractionalStroke) => void;
  readonly onClose: () => void;
}

export function ExcatMaskBrushOverlay({ active, locale, onCommitStroke, onClose }: ExcatMaskBrushOverlayProps) {
  const [mode, setMode] = useState<'add' | 'erase'>('erase');
  const [radius, setRadius] = useState(0.06);
  const [points, setPoints] = useState<{ u: number; v: number }[]>([]);
  const areaRef = useRef<HTMLDivElement>(null);
  const drawingRef = useRef(false);

  if (!active) return null;

  const toUv = (clientX: number, clientY: number) => {
    const r = areaRef.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || r.height <= 0) return { u: 0.5, v: 0.5 };
    return {
      u: Math.max(0, Math.min(1, (clientX - r.left) / r.width)),
      v: Math.max(0, Math.min(1, (clientY - r.top) / r.height)),
    };
  };

  return (
    <div ref={areaRef} onPointerDown={(e) => { drawingRef.current = true; setPoints([toUv(e.clientX, e.clientY)]); }} onPointerMove={(e) => { if (drawingRef.current) setPoints((p) => [...p, toUv(e.clientX, e.clientY)]); }} onPointerUp={() => { if (drawingRef.current && points.length > 0) { drawingRef.current = false; onCommitStroke({ mode, radius, points }); setPoints([]); } }} className="absolute inset-0 z-20 cursor-crosshair bg-black/15 border-2 border-[#00D4DA]">
      <div onPointerDown={(e) => e.stopPropagation()} className="absolute top-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-[#161619]/95 border border-white/15 flex items-center gap-2 text-[10px] text-white shadow-xl">
        <button type="button" onClick={() => setMode('add')} className={`px-2 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer ${mode === 'add' ? 'bg-[#00D4DA] text-[#071316] font-bold' : 'text-[#A1A1AA]'}`}>
          <Paintbrush className="w-3 h-3" /><span>{locale === 'en' ? 'Restore' : 'Pulihkan'}</span>
        </button>
        <button type="button" onClick={() => setMode('erase')} className={`px-2 py-0.5 rounded-full inline-flex items-center gap-1 cursor-pointer ${mode === 'erase' ? 'bg-[#00D4DA] text-[#071316] font-bold' : 'text-[#A1A1AA]'}`}>
          <Eraser className="w-3 h-3" /><span>{locale === 'en' ? 'Erase' : 'Hapus'}</span>
        </button>
        <input type="range" min={0.02} max={0.18} step={0.01} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-16 accent-[#00D4DA]" />
        <button type="button" onClick={onClose} className="px-2 py-0.5 rounded-full bg-emerald-500 text-[#071316] font-bold inline-flex items-center gap-1 cursor-pointer">
          <Check className="w-3 h-3" /><span>{locale === 'en' ? 'Done' : 'Selesai'}</span>
        </button>
      </div>
    </div>
  );
}
