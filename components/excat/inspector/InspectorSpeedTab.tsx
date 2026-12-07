// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

export interface SpeedRampPreset {
  readonly id: string;
  readonly label: string;
  readonly points: readonly { readonly at: number; readonly rate: number }[];
}

export const SPEED_RAMP_PRESETS: readonly SpeedRampPreset[] = [
  { id: 'montage', label: 'Montage', points: [{ at: 0, rate: 0.6 }, { at: 0.3, rate: 2.8 }, { at: 0.7, rate: 0.5 }, { at: 1, rate: 1.8 }] },
  { id: 'hero', label: 'Hero', points: [{ at: 0, rate: 2.2 }, { at: 0.45, rate: 0.35 }, { at: 0.65, rate: 0.35 }, { at: 1, rate: 2.2 }] },
  { id: 'bullet', label: 'Bullet', points: [{ at: 0, rate: 3.5 }, { at: 0.4, rate: 0.4 }, { at: 0.75, rate: 0.4 }, { at: 1, rate: 3.0 }] },
  { id: 'jump-cut', label: 'Jump Cut', points: [{ at: 0, rate: 0.8 }, { at: 0.5, rate: 3.2 }, { at: 1, rate: 0.8 }] },
  { id: 'flash-in', label: 'Flash In', points: [{ at: 0, rate: 3.6 }, { at: 0.35, rate: 1.0 }, { at: 1, rate: 1.0 }] },
  { id: 'flash-out', label: 'Flash Out', points: [{ at: 0, rate: 1.0 }, { at: 0.65, rate: 1.0 }, { at: 1, rate: 3.6 }] },
];

interface InspectorSpeedTabProps {
  readonly clip: ClipItem;
  readonly playhead: Tick;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
}

export function InspectorSpeedTab({ clip, playhead, dispatcher, locale }: InspectorSpeedTabProps) {
  const [sub, setSub] = useState<'normal' | 'curve'>(clip.speed.kind === 'curve' ? 'curve' : 'normal');
  const speedRate = clip.speed.kind === 'constant' ? clip.speed.rate : 1;
  const pts = clip.speed.kind === 'curve' ? clip.speed.points : SPEED_RAMP_PRESETS[0].points;

  const svgPts = pts.map((p) => `${Math.round(p.at * 220)},${Math.round(90 - (Math.min(4, p.rate) / 4) * 80)}`).join(' ');

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1 bg-[#0E0E11] p-1 rounded-lg border border-white/10">
        <button type="button" onClick={() => setSub('normal')} className={`h-6 rounded text-[11px] font-semibold cursor-pointer ${sub === 'normal' ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA]'}`}>
          Normal
        </button>
        <button type="button" onClick={() => setSub('curve')} className={`h-6 rounded text-[11px] font-semibold cursor-pointer ${sub === 'curve' ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA]'}`}>
          {locale === 'en' ? 'Curve Ramp' : 'Kurva Ramp'}
        </button>
      </div>

      {sub === 'normal' ? (
        <div className="p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-2.5">
          <div className="flex justify-between text-[11px]">
            <span>{locale === 'en' ? 'Playback Rate' : 'Kecepatan Klip'}</span>
            <span className="font-mono text-[#00D4DA]">{speedRate.toFixed(2)}x</span>
          </div>
          <input type="range" min={0.1} max={10} step={0.05} value={speedRate} onChange={(e) => dispatcher.dispatch({ op: 'clipSetSpeed', clipId: clip.id, speed: { kind: 'constant', rate: Number(e.target.value) } }, { coalesceKey: `spd_${clip.id}` })} className="w-full accent-[#00D4DA]" />
          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button type="button" onClick={() => dispatcher.dispatch({ op: 'clipSetReversed', clipId: clip.id, reversed: !clip.reversed })} className={`h-7 rounded border text-[11px] font-semibold cursor-pointer ${clip.reversed ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-white/12 bg-[#0E0E11]'}`}>
              {locale === 'en' ? 'Reverse Clip' : 'Putar Terbalik'}
            </button>
            <button type="button" disabled={clip.kind !== 'media'} onClick={() => dispatcher.dispatch({ op: 'clipFreezeFrame', clipId: clip.id, at: playhead })} className="h-7 rounded border border-white/12 bg-[#0E0E11] hover:bg-[#2B2B33] text-[11px] font-semibold disabled:opacity-40 cursor-pointer">
              Freeze Frame
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="rounded-lg bg-[#0B0B0E] border border-white/10 p-2">
            <svg viewBox="0 0 220 96" className="w-full h-24">
              <line x1="0" y1="70" x2="220" y2="70" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" />
              <polyline fill="none" stroke="#00D4DA" strokeWidth="2.5" points={svgPts} />
            </svg>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SPEED_RAMP_PRESETS.map((preset) => (
              <button key={preset.id} type="button" onClick={() => dispatcher.dispatch({ op: 'clipSetSpeed', clipId: clip.id, speed: { kind: 'curve', points: preset.points } })} className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/50 text-[11px] font-semibold cursor-pointer">
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
