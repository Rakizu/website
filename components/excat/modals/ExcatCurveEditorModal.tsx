// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { evalEase } from '@/lib/excat/core/keyframes';
import type { ClipItem, Ease } from '@/lib/excat/core/types';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatCurveEditorModalProps {
  readonly open: boolean;
  readonly clip: ClipItem;
  readonly propName: string;
  readonly atProgress: number;
  readonly currentVal: number;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
  readonly onClose: () => void;
}

const PRESETS: readonly { readonly id: 'hold' | 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'; readonly label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'ease-in', label: 'Ease In' },
  { id: 'ease-out', label: 'Ease Out' },
  { id: 'ease-in-out', label: 'Ease In-Out' },
  { id: 'hold', label: 'Hold' },
];

export function ExcatCurveEditorModal({
  open,
  clip,
  propName,
  atProgress,
  currentVal,
  dispatcher,
  locale,
  onClose,
}: ExcatCurveEditorModalProps) {
  const [mode, setMode] = useState<'preset' | 'bezier'>('preset');
  const [preset, setPreset] = useState<'hold' | 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'>('ease-in-out');
  const [x1, setX1] = useState(0.42);
  const [y1, setY1] = useState(0);
  const [x2, setX2] = useState(0.58);
  const [y2, setY2] = useState(1);

  if (!open) return null;

  const activeEase: Ease = mode === 'bezier' ? { bezier: [x1, y1, x2, y2] } : preset;
  const pts: string[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const u = i / 24;
    const y = evalEase(activeEase, u);
    pts.push(`${Math.round(u * 220)},${Math.round((1 - Math.max(0, Math.min(1, y))) * 110 + 10)}`);
  }

  const applyEase = () => {
    dispatcher.dispatch({
      op: 'keyframeSet',
      clipId: clip.id,
      prop: propName,
      key: { at: Math.max(0, Math.min(1, atProgress)), value: currentVal, ease: activeEase },
    });
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Keyframe Curve Editor" className="fixed inset-0 z-[255] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-2.5 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between">
          <span className="font-bold text-white">{locale === 'en' ? 'Keyframe Curve Editor' : 'Editor Kurva Keyframe'} · {propName}</span>
          <button type="button" onClick={onClose} aria-label="Close" className="w-7 h-7 rounded hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="rounded-lg bg-[#0B0B0E] border border-white/10 p-2">
            <svg viewBox="0 0 220 130" className="w-full h-32">
              <line x1="0" y1="120" x2="220" y2="10" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
              <polyline fill="none" stroke="#00D4DA" strokeWidth="2.5" points={pts.join(' ')} />
            </svg>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" onClick={() => { setMode('preset'); setPreset(p.id); }} className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${mode === 'preset' && preset === p.id ? 'border-[#00D4DA] bg-[#00D4DA]/20 text-[#00D4DA]' : 'border-white/12 bg-[#202026]'}`}>
                {p.label}
              </button>
            ))}
            <button type="button" onClick={() => setMode('bezier')} className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${mode === 'bezier' ? 'border-[#00D4DA] bg-[#00D4DA]/20 text-[#00D4DA]' : 'border-white/12 bg-[#202026]'}`}>
              Cubic Bezier
            </button>
          </div>

          {mode === 'bezier' && (
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-[#202026] border border-white/10">
              <label className="space-y-0.5 text-[10px]"><span>P1.x ({x1.toFixed(2)})</span><input type="range" min={0} max={1} step={0.02} value={x1} onChange={(e) => setX1(Number(e.target.value))} className="w-full accent-[#00D4DA]" /></label>
              <label className="space-y-0.5 text-[10px]"><span>P1.y ({y1.toFixed(2)})</span><input type="range" min={0} max={1} step={0.02} value={y1} onChange={(e) => setY1(Number(e.target.value))} className="w-full accent-[#00D4DA]" /></label>
              <label className="space-y-0.5 text-[10px]"><span>P2.x ({x2.toFixed(2)})</span><input type="range" min={0} max={1} step={0.02} value={x2} onChange={(e) => setX2(Number(e.target.value))} className="w-full accent-[#00D4DA]" /></label>
              <label className="space-y-0.5 text-[10px]"><span>P2.y ({y2.toFixed(2)})</span><input type="range" min={0} max={1} step={0.02} value={y2} onChange={(e) => setY2(Number(e.target.value))} className="w-full accent-[#00D4DA]" /></label>
            </div>
          )}

          <button type="button" onClick={applyEase} className="w-full h-8 rounded-lg bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] font-bold cursor-pointer">
            {locale === 'en' ? 'Apply Curve Keyframe' : 'Terapkan Kurva Keyframe'}
          </button>
        </div>
      </div>
    </div>
  );
}
