// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { StereoLevels } from '@/lib/excat/media/realtime-audio';

interface ExcatVuMeterProps {
  readonly levels: StereoLevels;
}

function MeterBar({ label, value }: { readonly label: string; readonly value: number }) {
  const pct = Math.min(100, Math.max(0, Math.round(value * 100)));
  const color = pct > 88 ? 'bg-red-500' : pct > 65 ? 'bg-amber-400' : 'bg-[#34D399]';
  return (
    <div className="flex items-center gap-1" title={`${label}: ${pct}%`}>
      <span className="text-[9px] font-mono text-[#71717A] w-2">{label}</span>
      <div className="w-12 sm:w-16 h-1.5 rounded-full bg-[#0B0B0E] border border-white/10 overflow-hidden">
        <div className={`h-full transition-all duration-75 ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function ExcatVuMeter({ levels }: ExcatVuMeterProps) {
  return (
    <div aria-label="Stereo VU Meter" className="hidden md:flex flex-col gap-0.5 px-2 py-0.5 rounded bg-[#0E0E11] border border-white/10">
      <MeterBar label="L" value={levels.leftNorm} />
      <MeterBar label="R" value={levels.rightNorm} />
    </div>
  );
}
