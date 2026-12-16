// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useRef } from 'react';
import type { StereoLevels } from '@/lib/excat/media/realtime-audio';

interface ExcatVuMeterProps {
  readonly playing?: boolean;
  readonly readLevels?: () => StereoLevels;
  readonly levels?: StereoLevels;
}

function MeterBar({ label, fillRef }: { readonly label: string; readonly fillRef: React.RefObject<HTMLDivElement | null> }) {
  return (
    <div className="flex items-center gap-1" title={`${label}: 0%`}>
      <span className="text-[9px] font-mono text-[#71717A] w-2">{label}</span>
      <div className="w-12 sm:w-16 h-1.5 rounded-full bg-[#0B0B0E] border border-white/10 overflow-hidden">
        <div ref={fillRef} className="h-full transition-[width] duration-75 bg-[#34D399]" style={{ width: '0%' }} />
      </div>
    </div>
  );
}

export function ExcatVuMeter({ playing, readLevels, levels }: ExcatVuMeterProps) {
  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const apply = (lv: StereoLevels) => {
      const setBar = (el: HTMLDivElement | null, val: number) => {
        if (!el) return;
        const pct = Math.min(100, Math.max(0, Math.round(val * 100)));
        el.style.width = `${pct}%`;
        el.className = `h-full transition-[width] duration-75 ${pct > 88 ? 'bg-red-500' : pct > 65 ? 'bg-amber-400' : 'bg-[#34D399]'}`;
      };
      setBar(leftRef.current, lv.leftNorm);
      setBar(rightRef.current, lv.rightNorm);
    };
    if (!playing || !readLevels) {
      apply(levels ?? { leftNorm: 0, rightNorm: 0 });
      return;
    }
    const id = window.setInterval(() => apply(readLevels()), 70);
    return () => {
      window.clearInterval(id);
      apply({ leftNorm: 0, rightNorm: 0 });
    };
  }, [playing, readLevels, levels]);

  return (
    <div aria-label="Stereo VU Meter" className="hidden md:flex flex-col gap-0.5 px-2 py-0.5 rounded bg-[#0E0E11] border border-white/10">
      <MeterBar label="L" fillRef={leftRef} />
      <MeterBar label="R" fillRef={rightRef} />
    </div>
  );
}
