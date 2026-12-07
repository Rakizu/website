import React from 'react';
import { Eraser, Paintbrush, Pipette, RotateCcw } from 'lucide-react';
import type { BackgroundSpec, BgEngineQuality } from '@/lib/studio/core/types';
import { StudioFluidSlider } from '../ui/StudioFluidSlider';

interface CutoutRefineControlsProps {
  background: BackgroundSpec;
  activeEngineUsed: BgEngineQuality;
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  wandPickActive: boolean;
  onSetBrushMode: (mode: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onToggleWandPick: (active: boolean) => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

export function CutoutRefineControls({
  background,
  activeEngineUsed,
  maskBrushMode,
  maskBrushRadius,
  wandPickActive,
  onSetBrushMode,
  onSetBrushRadius,
  onToggleWandPick,
  onChangeBg,
}: CutoutRefineControlsProps) {
  return (
    <div className="pt-3.5 border-t border-[#0B1E4D]/12 space-y-3.5">
      {activeEngineUsed === 'classic' && (
        <div className="p-3 rounded-xl bg-[#F8F7F4] border border-[#0B1E4D]/12 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onToggleWandPick(!wandPickActive)}
              aria-pressed={wandPickActive}
              className={`flex-1 py-2 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                wandPickActive
                  ? 'bg-[#1B45B4] text-white border-[#1B45B4]'
                  : 'bg-[#FDFCFA] text-[#0B1E4D] border-[#0B1E4D]/20 hover:bg-[#E6EAF2]'
              }`}
            >
              <Pipette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{wandPickActive ? 'Klik Area Latar di Foto...' : 'Pipet Warna Latar'}</span>
            </button>
            {background.wandSeedPoint && (
              <button
                type="button"
                onClick={() => onChangeBg({ wandSeedPoint: null })}
                className="px-2.5 py-2 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] text-xs font-semibold text-[#1B45B4] hover:underline cursor-pointer"
              >
                Auto
              </button>
            )}
          </div>

          <StudioFluidSlider
            id="wand-tolerance-slider"
            label="Toleransi Warna Latar"
            value={background.wandTolerance}
            min={5}
            max={65}
            step={1}
            defaultValue={24}
            onChange={(wandTolerance) => onChangeBg({ wandTolerance })}
          />

          <label className="flex items-center justify-between text-xs font-semibold text-[#141D33] cursor-pointer">
            <span>Lindungi Area Putih Dalam</span>
            <input
              type="checkbox"
              checked={background.wandContiguous}
              onChange={(e) => onChangeBg({ wandContiguous: e.target.checked })}
              className="accent-[#1B45B4] w-4 h-4 cursor-pointer"
            />
          </label>
        </div>
      )}

      <StudioFluidSlider
        id="edge-crispness-slider"
        label="Ketajaman Tepi (Anti-Kabut)"
        value={background.edgeCrispness}
        min={0}
        max={100}
        step={5}
        defaultValue={activeEngineUsed === 'cloud' ? 0 : 45}
        formatValue={(v) => `${v}%`}
        onChange={(edgeCrispness) => onChangeBg({ edgeCrispness })}
      />

      <StudioFluidSlider
        id="anti-halo-slider"
        label="Anti-Halo Tepi (Adobe Style)"
        value={background.decontaminateStrength}
        min={0}
        max={100}
        step={5}
        defaultValue={85}
        formatValue={(v) => `${v}%`}
        onChange={(decontaminateStrength) => onChangeBg({ decontaminateStrength })}
      />

      <StudioFluidSlider
        id="edge-tighten-slider"
        label="Rapatkan / Mundurkan Tepi"
        value={background.edgeTighten}
        min={-30}
        max={30}
        step={2}
        defaultValue={0}
        onChange={(edgeTighten) => onChangeBg({ edgeTighten })}
      />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#141D33]">Kuas Rapikan (Tombol [ / ])</span>
          {background.maskStrokes.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeBg({ maskStrokes: [] })}
              className="text-xs font-semibold text-[#1B45B4] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset Kuas</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onSetBrushMode(maskBrushMode === 'erase' ? null : 'erase')}
            aria-pressed={maskBrushMode === 'erase'}
            className={`py-2 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              maskBrushMode === 'erase'
                ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#F8F7F4]'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hapus Sisa</span>
          </button>
          <button
            type="button"
            onClick={() => onSetBrushMode(maskBrushMode === 'restore' ? null : 'restore')}
            aria-pressed={maskBrushMode === 'restore'}
            className={`py-2 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              maskBrushMode === 'restore'
                ? 'bg-[#1B45B4] text-white border-[#1B45B4]'
                : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#F8F7F4]'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Pulihkan</span>
          </button>
        </div>

        {maskBrushMode && (
          <StudioFluidSlider
            id="brush-size"
            label="Ukuran Kuas"
            value={maskBrushRadius}
            min={0.015}
            max={0.09}
            step={0.005}
            defaultValue={0.035}
            formatValue={(v) => `${Math.round(v * 100)}%`}
            onChange={onSetBrushRadius}
          />
        )}
      </div>
    </div>
  );
}
