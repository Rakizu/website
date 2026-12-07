import React, { useMemo } from 'react';
import { COLOR_PRESETS } from '@/lib/studio/core/presets';
import type { ColorPresetId, CustomColorPreset, ToneSpec } from '@/lib/studio/core/types';
import { renderPresetThumbnails } from '@/lib/studio/passes/compose-render';
import { IconAutoCorrectSun } from '../StudioIcons';
import { StudioFluidSlider } from '../ui/StudioFluidSlider';
import { CustomPresetImportBar } from './CustomPresetImportBar';

interface AutoFixPanelProps {
  sourceCanvas: HTMLCanvasElement | null;
  tone: ToneSpec;
  customPresets: readonly CustomColorPreset[];
  importError: string | null;
  onToggleAutoEnhance: () => void;
  onSelectPreset: (preset: ColorPresetId) => void;
  onSelectCustomPreset: (preset: CustomColorPreset) => void;
  onChangeStrength: (strength: number) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onExportPreset: (preset: CustomColorPreset) => void;
  onDeletePreset: (id: string) => void;
}

export function AutoFixPanel({
  sourceCanvas,
  tone,
  customPresets,
  importError,
  onToggleAutoEnhance,
  onSelectPreset,
  onSelectCustomPreset,
  onChangeStrength,
  onImportFiles,
  onExportPreset,
  onDeletePreset,
}: AutoFixPanelProps) {
  const thumbnails = useMemo(() => {
    if (!sourceCanvas) return {};
    return renderPresetThumbnails(sourceCanvas);
  }, [sourceCanvas]);

  const hasActiveTemplate = tone.preset !== 'normal' || Boolean(tone.customPresetId);

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">
          Perbaikan Cepat
        </h3>
        <button
          type="button"
          onClick={onToggleAutoEnhance}
          aria-pressed={tone.autoEnhance}
          className={`w-full p-3 rounded-xl border-2 text-left flex items-center gap-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
            tone.autoEnhance
              ? 'border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
              : 'border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-[#141D33]'
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-[#0B1E4D] text-white flex items-center justify-center shrink-0">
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
          Template Bawaan Studio
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {COLOR_PRESETS.map((preset) => {
            const active = !tone.customPresetId && tone.preset === preset.id;
            const thumb = thumbnails[preset.id];
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset.id)}
                aria-pressed={active}
                className={`rounded-xl border p-1.5 text-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                  active
                    ? 'border-2 border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
                    : 'border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-[#141D33]'
                }`}
              >
                <div className="w-full aspect-[4/3] rounded-md bg-[#E6EAF2] overflow-hidden mb-1">
                  {thumb && <img src={thumb} alt={preset.label} className="w-full h-full object-cover" />}
                </div>
                <span className="block text-[11px] font-semibold truncate px-0.5">
                  {preset.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {hasActiveTemplate && (
        <StudioFluidSlider
          id="preset-strength"
          label="Kekuatan Template"
          value={tone.presetStrength}
          min={0}
          max={100}
          step={5}
          defaultValue={85}
          formatValue={(v) => `${v}%`}
          onChange={onChangeStrength}
        />
      )}

      <CustomPresetImportBar
        sourceCanvas={sourceCanvas}
        customPresets={customPresets}
        activeCustomPresetId={tone.customPresetId}
        importError={importError}
        onImportFiles={onImportFiles}
        onSelectCustomPreset={onSelectCustomPreset}
        onExportPreset={onExportPreset}
        onDeletePreset={onDeletePreset}
      />
    </div>
  );
}
