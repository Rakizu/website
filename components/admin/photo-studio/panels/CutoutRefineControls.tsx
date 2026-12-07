import React from 'react';
import { Eraser, Paintbrush, RotateCcw } from 'lucide-react';
import type { BackgroundSpec, BgEngineQuality } from '@/lib/studio/core/types';

interface RefineSliderProps {
  id: string;
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}

function RefineSlider({ id, label, valueText, min, max, step, value, onChange }: RefineSliderProps) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <label htmlFor={id} className="font-semibold text-[#141D33]">{label}</label>
        <span className="font-mono text-[#4D5B7C]">{valueText}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#1B45B4] cursor-pointer"
      />
    </div>
  );
}

interface CutoutRefineControlsProps {
  background: BackgroundSpec;
  activeEngineUsed: BgEngineQuality;
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  onSetBrushMode: (mode: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

export function CutoutRefineControls({
  background,
  activeEngineUsed,
  maskBrushMode,
  maskBrushRadius,
  onSetBrushMode,
  onSetBrushRadius,
  onChangeBg,
}: CutoutRefineControlsProps) {
  return (
    <div className="pt-3 border-t border-[#0B1E4D]/12 space-y-3">
      {activeEngineUsed === 'classic' && (
        <div className="p-2.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 space-y-2.5">
          <RefineSlider
            id="wand-tolerance-slider"
            label="Toleransi Warna Latar"
            valueText={`${background.wandTolerance}`}
            min={5}
            max={65}
            step={1}
            value={background.wandTolerance}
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

      <RefineSlider
        id="edge-crispness-slider"
        label="Ketajaman Tepi (Anti-Kabut)"
        valueText={`${background.edgeCrispness}%`}
        min={0}
        max={100}
        step={5}
        value={background.edgeCrispness}
        onChange={(edgeCrispness) => onChangeBg({ edgeCrispness })}
      />

      <RefineSlider
        id="anti-halo-slider"
        label="Anti-Halo Tepi (Adobe Style)"
        valueText={`${background.decontaminateStrength}%`}
        min={0}
        max={100}
        step={5}
        value={background.decontaminateStrength}
        onChange={(decontaminateStrength) => onChangeBg({ decontaminateStrength })}
      />

      <RefineSlider
        id="edge-tighten-slider"
        label="Rapatkan / Mundurkan Tepi"
        valueText={background.edgeTighten > 0 ? `+${background.edgeTighten}` : `${background.edgeTighten}`}
        min={-30}
        max={30}
        step={2}
        value={background.edgeTighten}
        onChange={(edgeTighten) => onChangeBg({ edgeTighten })}
      />

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#141D33]">Kuas Rapikan (Canva Style)</span>
          {background.maskStrokes.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeBg({ maskStrokes: [] })}
              className="text-[11px] font-semibold text-[#1B45B4] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>Reset Kuas</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSetBrushMode(maskBrushMode === 'erase' ? null : 'erase')}
            aria-pressed={maskBrushMode === 'erase'}
            className={`py-2 px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
            className={`py-2 px-2 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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
          <RefineSlider
            id="brush-size"
            label="Ukuran Kuas"
            valueText={`${Math.round(maskBrushRadius * 100)}%`}
            min={0.015}
            max={0.09}
            step={0.005}
            value={maskBrushRadius}
            onChange={onSetBrushRadius}
          />
        )}
      </div>
    </div>
  );
}
