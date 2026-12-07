import React from 'react';
import type { ToneSpec } from '@/lib/studio/core/types';

interface SliderMeta {
  key: 'brightness' | 'shadows' | 'highlights' | 'contrast' | 'vibrance' | 'warmth' | 'sharpness';
  label: string;
  min: number;
  max: number;
  gradient: string;
}

const SLIDERS: readonly SliderMeta[] = [
  { key: 'brightness', label: 'Terang (Eksposur)', min: -40, max: 40, gradient: 'linear-gradient(90deg, #1E293B, #E2E8F0, #FFFFFF)' },
  { key: 'shadows', label: 'Angkat Bayangan', min: -30, max: 50, gradient: 'linear-gradient(90deg, #091229, #64748B, #E2E8F0)' },
  { key: 'highlights', label: 'Redam Silau (Highlight)', min: -50, max: 30, gradient: 'linear-gradient(90deg, #94A3B8, #E2E8F0, #FFFFFF)' },
  { key: 'contrast', label: 'Kontras Filmik', min: -35, max: 45, gradient: 'linear-gradient(90deg, #94A3B8, #475569, #0B1E4D)' },
  { key: 'vibrance', label: 'Vibrance (Kulit Aman)', min: -50, max: 55, gradient: 'linear-gradient(90deg, #94A3B8, #C79A45, #1B45B4)' },
  { key: 'warmth', label: 'Hangat / Sejuk', min: -35, max: 35, gradient: 'linear-gradient(90deg, #60A5FA, #E2E8F0, #F59E0B)' },
  { key: 'sharpness', label: 'Ketajaman Halus', min: 0, max: 50, gradient: 'linear-gradient(90deg, #CBD5E1, #141D33)' },
];

interface ToneSlidersPanelProps {
  tone: ToneSpec;
  onChangeTone: (patch: Partial<ToneSpec>) => void;
  onResetTone: () => void;
}

export function ToneSlidersPanel({
  tone,
  onChangeTone,
  onResetTone,
}: ToneSlidersPanelProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C]">
          Color Grading Halus
        </h3>
        <button
          type="button"
          onClick={onResetTone}
          className="text-[11px] font-semibold text-[#1B45B4] hover:underline cursor-pointer"
        >
          Reset Warna
        </button>
      </div>

      {SLIDERS.map((item) => {
        const val = tone[item.key];
        const id = `tone-${item.key}`;
        return (
          <div key={item.key} className="space-y-0.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor={id} className="font-semibold text-[#141D33]">{item.label}</label>
              <button
                type="button"
                onClick={() => onChangeTone({ [item.key]: 0 })}
                title="Klik untuk kembalikan ke 0"
                className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#E6EAF2] text-[#0B1E4D] font-bold cursor-pointer"
              >
                {val > 0 ? `+${val}` : val}
              </button>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden mb-1" style={{ background: item.gradient }} />
            <input
              id={id}
              type="range"
              min={item.min}
              max={item.max}
              value={val}
              onChange={(e) => onChangeTone({ [item.key]: Number(e.target.value) })}
              className="w-full accent-[#1B45B4] cursor-pointer"
            />
          </div>
        );
      })}
    </div>
  );
}
