import React, { useMemo } from 'react';
import { COLOR_PRESETS } from '@/lib/studio/core/presets';
import type { ColorPresetId, ToneSpec } from '@/lib/studio/core/types';
import { renderPresetThumbnails } from '@/lib/studio/passes/compose-render';
import { IconAutoCorrectSun } from '../StudioIcons';

interface AutoFixPanelProps {
  sourceCanvas: HTMLCanvasElement | null;
  tone: ToneSpec;
  onToggleAutoEnhance: () => void;
  onSelectPreset: (preset: ColorPresetId) => void;
  onChangeStrength: (strength: number) => void;
}

export function AutoFixPanel({
  sourceCanvas,
  tone,
  onToggleAutoEnhance,
  onSelectPreset,
  onChangeStrength,
}: AutoFixPanelProps) {
  const thumbnails = useMemo(() => {
    if (!sourceCanvas) return {};
    return renderPresetThumbnails(sourceCanvas);
  }, [sourceCanvas]);

  return (
    <div className="space-y-3.5">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">
          Perbaikan Cepat
        </h3>
        <button
          type="button"
          onClick={onToggleAutoEnhance}
          aria-pressed={tone.autoEnhance}
          className={`w-full p-2.5 rounded-xl border-2 text-left flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
            tone.autoEnhance
              ? 'border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
              : 'border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-[#141D33]'
          }`}
        >
          <div className="w-9 h-9 rounded-lg bg-[#0B1E4D] text-white flex items-center justify-center shrink-0">
            <IconAutoCorrectSun className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold">
              {tone.autoEnhance ? 'Perbaiki Otomatis Aktif' : 'Perbaiki Foto Otomatis'}
            </div>
            <div className="text-[11px] text-[#4D5B7C]">
              Cahaya alami, redam silau &amp; warna kulit aman
            </div>
          </div>
        </button>
      </div>

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">
          Template Color Grading
        </h3>
        <div className="grid grid-cols-3 gap-1.5">
          {COLOR_PRESETS.map((preset) => {
            const active = tone.preset === preset.id;
            const thumb = thumbnails[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                aria-pressed={active}
                className={`rounded-lg border p-1 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                  active
                    ? 'border-2 border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
                    : 'border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-[#141D33]'
                }`}
              >
                <div className="w-full aspect-[4/3] rounded bg-[#E6EAF2] overflow-hidden mb-1">
                  {thumb && (
                    <img src={thumb} alt={preset.label} className="w-full h-full object-cover" />
                  )}
                </div>
                <span className="block text-[10px] font-semibold truncate px-0.5">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {tone.preset !== 'normal' && (
        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="preset-strength" className="font-semibold text-[#141D33]">
              Kekuatan Preset
            </label>
            <span className="font-mono text-[#0B1E4D] font-bold">{tone.presetStrength}%</span>
          </div>
          <input
            id="preset-strength"
            type="range"
            min={0}
            max={100}
            step={5}
            value={tone.presetStrength}
            onChange={(e) => onChangeStrength(Number(e.target.value))}
            className="w-full accent-[#1B45B4] cursor-pointer"
          />
        </div>
      )}
    </div>
  );
}
