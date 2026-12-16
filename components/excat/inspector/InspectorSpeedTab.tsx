// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { CAPCUT_SPEED_PRESETS } from '@/lib/excat/core/speed-presets';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_BTN_SECONDARY, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';

interface InspectorSpeedTabProps {
  readonly clip: ClipItem;
  readonly playhead: Tick;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
}

export function InspectorSpeedTab({ clip, playhead, dispatcher, locale }: InspectorSpeedTabProps) {
  const [sub, setSub] = useState<'normal' | 'curve'>(clip.speed.kind === 'curve' ? 'curve' : 'normal');
  const speedRate = clip.speed.kind === 'constant' ? clip.speed.rate : 1;
  const pts = clip.speed.kind === 'curve' ? clip.speed.points : CAPCUT_SPEED_PRESETS[0].points;

  const svgPts = pts.map((p) => `${Math.round(p.at * 220)},${Math.round(90 - (Math.min(4, p.rate) / 4) * 80)}`).join(' ');

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1 bg-[#0E0E11] p-1 rounded-lg border border-white/10">
        <button type="button" aria-pressed={sub === 'normal'} onClick={() => setSub('normal')} className={`h-6 rounded text-[11px] font-semibold ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${sub === 'normal' ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA] hover:text-white'}`}>
          Normal
        </button>
        <button type="button" aria-pressed={sub === 'curve'} onClick={() => setSub('curve')} className={`h-6 rounded text-[11px] font-semibold ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${sub === 'curve' ? 'bg-[#00D4DA] text-[#071316]' : 'text-[#A1A1AA] hover:text-white'}`}>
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
            <button type="button" aria-pressed={Boolean(clip.reversed)} onClick={() => dispatcher.dispatch({ op: 'clipSetReversed', clipId: clip.id, reversed: !clip.reversed })} className={`h-7 rounded text-[11px] font-semibold ${clip.reversed ? EXCAT_BTN_ACCENT_SOFT : EXCAT_BTN_SECONDARY}`}>
              {locale === 'en' ? 'Reverse Clip' : 'Putar Terbalik'}
            </button>
            <button type="button" disabled={clip.kind !== 'media'} onClick={() => dispatcher.dispatch({ op: 'clipFreezeFrame', clipId: clip.id, at: playhead })} className={`h-7 rounded text-[11px] font-semibold ${EXCAT_BTN_SECONDARY}`}>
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
            {CAPCUT_SPEED_PRESETS.map((preset) => (
              <button key={preset.id} type="button" onClick={() => dispatcher.dispatch({ op: 'clipSetSpeed', clipId: clip.id, speed: { kind: 'curve', points: preset.points } })} className={`h-7 px-2 rounded text-[11px] font-semibold hover:border-[#00D4DA]/50 ${EXCAT_BTN_SECONDARY}`}>
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
