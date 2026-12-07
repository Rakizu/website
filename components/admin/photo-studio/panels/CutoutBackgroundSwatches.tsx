import React from 'react';
import { Check } from 'lucide-react';
import { BG_COLOR_SWATCHES, BG_GRADIENT_SWATCHES } from '@/lib/studio/core/presets';
import type { BackgroundSpec } from '@/lib/studio/core/types';

interface CutoutBackgroundSwatchesProps {
  background: BackgroundSpec;
  isOriginal: boolean;
  onRestoreOriginal: () => void;
  onChangeBg: (patch: Partial<BackgroundSpec>) => void;
}

export function CutoutBackgroundSwatches({
  background,
  isOriginal,
  onRestoreOriginal,
  onChangeBg,
}: CutoutBackgroundSwatchesProps) {
  return (
    <>
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-[#141D33]">Pilih Latar Baru</span>
          {!isOriginal && (
            <button
              type="button"
              onClick={onRestoreOriginal}
              className="text-[11px] font-semibold text-[#1B45B4] hover:underline cursor-pointer"
            >
              Pakai Latar Asli
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => onChangeBg({ mode: 'transparent' })}
            aria-pressed={background.mode === 'transparent'}
            className={`p-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
              background.mode === 'transparent'
                ? 'border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
                : 'border-[#0B1E4D]/15 bg-[#FDFCFA] text-[#141D33] hover:bg-[#F8F7F4]'
            }`}
          >
            <span
              aria-hidden="true"
              className="w-4 h-4 rounded border border-[#0B1E4D]/25 shrink-0"
              style={{
                backgroundImage:
                  'linear-gradient(45deg, #94A3B8 25%, #FFFFFF 25%), linear-gradient(-45deg, #94A3B8 25%, #FFFFFF 25%), linear-gradient(45deg, transparent 75%, #94A3B8 75%), linear-gradient(-45deg, transparent 75%, #94A3B8 75%)',
                backgroundSize: '8px 8px',
              }}
            />
            <span>Transparan</span>
          </button>

          <button
            type="button"
            onClick={() => onChangeBg({ mode: 'bokeh' })}
            aria-pressed={background.mode === 'bokeh'}
            className={`p-2 rounded-lg border text-xs font-semibold flex items-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
              background.mode === 'bokeh'
                ? 'border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]'
                : 'border-[#0B1E4D]/15 bg-[#FDFCFA] text-[#141D33] hover:bg-[#F8F7F4]'
            }`}
          >
            <span aria-hidden="true" className="w-4 h-4 rounded bg-[#4D5B7C]/50 blur-[1px] shrink-0" />
            <span>Blur Bokeh</span>
          </button>
        </div>

        <div className="grid grid-cols-6 gap-1.5">
          {BG_COLOR_SWATCHES.map((sw) => {
            const selected =
              background.mode === 'solid' &&
              background.colorHex.toUpperCase() === sw.hex.toUpperCase();
            return (
              <button
                key={sw.id}
                type="button"
                title={sw.label}
                aria-label={`Latar ${sw.label}`}
                aria-pressed={selected}
                onClick={() => onChangeBg({ mode: 'solid', colorHex: sw.hex })}
                style={{ backgroundColor: sw.hex }}
                className={`h-8 rounded-md border flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                  selected ? 'border-2 border-[#0B1E4D] ring-1 ring-[#C79A45]' : 'border-[#0B1E4D]/25'
                }`}
              >
                {selected && (
                  <Check
                    className={`w-3.5 h-3.5 ${
                      sw.hex === '#FFFFFF' || sw.hex === '#EEF2F6' || sw.hex === '#F5E9CE'
                        ? 'text-[#0B1E4D]'
                        : 'text-white'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {BG_GRADIENT_SWATCHES.map((gr) => {
            const active =
              background.mode === 'gradient' && background.gradientColors[0] === gr.colors[0];
            return (
              <button
                key={gr.id}
                type="button"
                onClick={() => onChangeBg({ mode: 'gradient', gradientColors: gr.colors })}
                aria-pressed={active}
                className={`p-1.5 rounded-lg border text-[11px] font-semibold text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                  active ? 'border-[#1B45B4] bg-[#E6EAF2] text-[#0B1E4D]' : 'border-[#0B1E4D]/15 bg-[#FDFCFA] text-[#141D33]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="block w-full h-3.5 rounded mb-1 border border-[#0B1E4D]/10"
                  style={{
                    backgroundImage: `linear-gradient(135deg, ${gr.colors[0]}, ${gr.colors[1]})`,
                  }}
                />
                {gr.label}
              </button>
            );
          })}
        </div>
      </div>

      {background.mode === 'bokeh' && (
        <div>
          <div className="flex justify-between text-xs mb-1">
            <label htmlFor="bokeh-slider" className="font-semibold text-[#141D33]">
              Kekuatan Blur Latar
            </label>
            <span className="font-mono text-[#4D5B7C]">{background.bokehStrength}px</span>
          </div>
          <input
            id="bokeh-slider"
            type="range"
            min={6}
            max={34}
            value={background.bokehStrength}
            onChange={(e) => onChangeBg({ bokehStrength: Number(e.target.value) })}
            className="w-full accent-[#1B45B4] cursor-pointer"
          />
        </div>
      )}

      {background.mode !== 'transparent' && !isOriginal && (
        <label className="flex items-center justify-between p-2.5 rounded-lg border border-[#0B1E4D]/15 bg-[#FDFCFA] cursor-pointer">
          <span className="text-xs font-semibold text-[#141D33]">Bayangan Halus Subjek</span>
          <input
            type="checkbox"
            checked={background.softShadow}
            onChange={(e) => onChangeBg({ softShadow: e.target.checked })}
            className="w-4 h-4 accent-[#1B45B4] cursor-pointer"
          />
        </label>
      )}
    </>
  );
}
