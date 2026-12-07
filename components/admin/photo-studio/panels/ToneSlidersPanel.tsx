import React, { useState } from 'react';
import { BookmarkPlus, Check } from 'lucide-react';
import type { ToneSpec } from '@/lib/studio/core/types';
import { StudioFluidSlider } from '../ui/StudioFluidSlider';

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
  onSaveCustomPreset: (name: string) => void;
  onResetTone: () => void;
}

export function ToneSlidersPanel({
  tone,
  onChangeTone,
  onSaveCustomPreset,
  onResetTone,
}: ToneSlidersPanelProps) {
  const [savingFormOpen, setSavingFormOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCustomPreset(presetName);
    setPresetName('');
    setSavingFormOpen(false);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C]">
          Color Grading Halus
        </h3>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSavingFormOpen((v) => !v)}
            className="text-xs font-semibold text-[#0B1E4D] hover:text-[#1B45B4] inline-flex items-center gap-1 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Simpan Preset</span>
          </button>
          <button
            type="button"
            onClick={onResetTone}
            className="text-xs font-semibold text-[#1B45B4] hover:underline cursor-pointer"
          >
            Reset
          </button>
        </div>
      </div>

      {savingFormOpen && (
        <form onSubmit={handleSave} className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#0B1E4D]/15 flex items-center gap-2">
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            placeholder="Nama preset (mis. Berita Pagi)"
            aria-label="Nama preset warna baru"
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#0B1E4D]/20 bg-white text-xs text-[#141D33]"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-lg bg-[#1B45B4] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Simpan
          </button>
        </form>
      )}

      {savedNotice && (
        <div role="status" className="px-3 py-1.5 rounded-lg bg-[#E6EAF2] text-[#0B1E4D] text-xs font-semibold flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5 text-[#1B45B4]" aria-hidden="true" />
          <span>Racikan warna tersimpan di tab Perbaiki.</span>
        </div>
      )}

      <div className="space-y-3">
        {SLIDERS.map((item) => (
          <StudioFluidSlider
            key={item.key}
            id={`tone-${item.key}`}
            label={item.label}
            value={tone[item.key]}
            min={item.min}
            max={item.max}
            defaultValue={0}
            trackGradient={item.gradient}
            onChange={(val) => onChangeTone({ [item.key]: val })}
          />
        ))}
      </div>
    </div>
  );
}
