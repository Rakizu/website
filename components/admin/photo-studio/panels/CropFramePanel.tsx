import React from 'react';
import { FlipHorizontal, FlipVertical, RotateCcw, RotateCw } from 'lucide-react';
import { ASPECT_OPTIONS } from '@/lib/studio/core/presets';
import type { AspectPresetId, FramingSpec } from '@/lib/studio/core/types';
import { StudioFluidSlider } from '../ui/StudioFluidSlider';

interface CropFramePanelProps {
  framing: FramingSpec;
  onSelectAspect: (aspect: AspectPresetId) => void;
  onChangeFraming: (patch: Partial<FramingSpec>) => void;
  onRotate: (delta: 90 | -90) => void;
}

export function CropFramePanel({
  framing,
  onSelectAspect,
  onChangeFraming,
  onRotate,
}: CropFramePanelProps) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">Rasio Ukuran Foto</h3>
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectAspect(opt.id)}
              aria-pressed={framing.aspectPreset === opt.id}
              className={`py-2 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                framing.aspectPreset === opt.id ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]' : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#F8F7F4]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="block text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">Penyesuaian Bingkai</span>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => onChangeFraming({ frameMode: 'crop' })} aria-pressed={framing.frameMode === 'crop'} className={`py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${framing.frameMode === 'crop' ? 'bg-[#1B45B4] text-white border-[#1B45B4]' : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15'}`}>
            Potong Bingkai
          </button>
          <button type="button" onClick={() => onChangeFraming({ frameMode: 'pad' })} aria-pressed={framing.frameMode === 'pad'} title="Muatkan seluruh foto ke bingkai target tanpa memotong kepala" className={`py-2 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${framing.frameMode === 'pad' ? 'bg-[#1B45B4] text-white border-[#1B45B4]' : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15'}`}>
            Muatkan Utuh
          </button>
        </div>
        {framing.frameMode === 'pad' && (
          <label className="mt-2.5 flex items-center justify-between p-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] text-xs cursor-pointer">
            <span className="font-medium text-[#141D33]">Isi pinggiran dengan blur foto</span>
            <input type="checkbox" checked={framing.padBlurBackdrop} onChange={(e) => onChangeFraming({ padBlurBackdrop: e.target.checked })} className="w-4 h-4 accent-[#1B45B4] cursor-pointer" />
          </label>
        )}
      </div>

      <div>
        <span className="block text-xs font-bold uppercase tracking-wider text-[#4D5B7C] mb-2">Putar &amp; Balik</span>
        <div className="grid grid-cols-4 gap-2">
          <button type="button" onClick={() => onRotate(-90)} aria-label="Putar kiri 90 derajat" className="py-2 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onRotate(90)} aria-label="Putar kanan 90 derajat" className="py-2 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] hover:bg-[#E6EAF2] inline-flex items-center justify-center text-[#141D33] cursor-pointer">
            <RotateCw className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onChangeFraming({ flipH: !framing.flipH })} aria-pressed={framing.flipH} aria-label="Balik horizontal" className={`py-2 rounded-lg border inline-flex items-center justify-center cursor-pointer ${framing.flipH ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]' : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'}`}>
            <FlipHorizontal className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => onChangeFraming({ flipV: !framing.flipV })} aria-pressed={framing.flipV} aria-label="Balik vertikal" className={`py-2 rounded-lg border inline-flex items-center justify-center cursor-pointer ${framing.flipV ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]' : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'}`}>
            <FlipVertical className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="space-y-3">
        <StudioFluidSlider
          id="framing-zoom"
          label="Perbesar Subjek"
          value={framing.zoom}
          min={1}
          max={2.2}
          step={0.05}
          defaultValue={1}
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={(zoom) => onChangeFraming({ zoom })}
        />
        <StudioFluidSlider
          id="framing-straighten"
          label="Luruskan Miring"
          value={framing.straightenDeg}
          min={-15}
          max={15}
          step={0.5}
          defaultValue={0}
          formatValue={(v) => `${v > 0 ? `+${v}` : v}°`}
          onChange={(straightenDeg) => onChangeFraming({ straightenDeg })}
        />
      </div>
    </div>
  );
}
