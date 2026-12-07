import React from 'react';
import { Eraser, Paintbrush, RotateCcw } from 'lucide-react';
import type { BackgroundSpec } from '@/lib/studio/core/types';

interface CutoutRefineControlsProps {
  background: BackgroundSpec;
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  onSetBrushMode: (mode: 'erase' | 'restore' | null) => void;
  onSetBrushRadius: (r: number) => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

export function CutoutRefineControls({
  background,
  maskBrushMode,
  maskBrushRadius,
  onSetBrushMode,
  onSetBrushRadius,
  onChangeBg,
}: CutoutRefineControlsProps) {
  return (
    <div className="pt-3 border-t border-[#0B1E4D]/12 space-y-3">
      <div>
        <div className="flex justify-between text-xs mb-1">
          <label htmlFor="anti-halo-slider" className="font-semibold text-[#141D33]">
            Anti-Halo Tepi (Adobe Style)
          </label>
          <span className="font-mono text-[#4D5B7C]">{background.decontaminateStrength}%</span>
        </div>
        <input
          id="anti-halo-slider"
          type="range"
          min={0}
          max={100}
          step={5}
          value={background.decontaminateStrength}
          onChange={(e) => onChangeBg({ decontaminateStrength: Number(e.target.value) })}
          className="w-full accent-[#1B45B4] cursor-pointer"
        />
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1">
          <label htmlFor="edge-tighten-slider" className="font-semibold text-[#141D33]">
            Rapatkan / Lembutkan Tepi
          </label>
          <span className="font-mono text-[#4D5B7C]">
            {background.edgeTighten > 0 ? `+${background.edgeTighten}` : background.edgeTighten}
          </span>
        </div>
        <input
          id="edge-tighten-slider"
          type="range"
          min={-30}
          max={30}
          step={2}
          value={background.edgeTighten}
          onChange={(e) => onChangeBg({ edgeTighten: Number(e.target.value) })}
          className="w-full accent-[#1B45B4] cursor-pointer"
        />
      </div>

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
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <label htmlFor="brush-size" className="font-semibold text-[#4D5B7C]">Ukuran Kuas</label>
              <span className="font-mono text-[#0B1E4D]">{Math.round(maskBrushRadius * 100)}%</span>
            </div>
            <input
              id="brush-size"
              type="range"
              min={0.015}
              max={0.09}
              step={0.005}
              value={maskBrushRadius}
              onChange={(e) => onSetBrushRadius(Number(e.target.value))}
              className="w-full accent-[#1B45B4] cursor-pointer"
            />
          </div>
        )}
      </div>
    </div>
  );
}
