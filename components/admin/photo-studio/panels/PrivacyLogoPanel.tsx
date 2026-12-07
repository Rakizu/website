import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { CornerPosition, PrivacyBox, WatermarkSpec } from '@/lib/studio/core/types';

const CORNERS: readonly { id: CornerPosition; label: string }[] = [
  { id: 'top-left', label: 'Kiri Atas' },
  { id: 'top-right', label: 'Kanan Atas' },
  { id: 'bottom-left', label: 'Kiri Bawah' },
  { id: 'bottom-right', label: 'Kanan Bawah' },
];

interface PrivacyLogoPanelProps {
  regions: PrivacyBox[];
  drawEnabled: boolean;
  drawStyle: 'mosaic' | 'blur';
  watermark: WatermarkSpec;
  onToggleDraw: (enabled: boolean) => void;
  onChangeStyle: (style: 'mosaic' | 'blur') => void;
  onAddCenterBox: () => void;
  onRemoveBox: (id: string) => void;
  onChangeWatermark: (patch: Partial<WatermarkSpec>) => void;
}

export function PrivacyLogoPanel({
  regions,
  drawEnabled,
  drawStyle,
  watermark,
  onToggleDraw,
  onChangeStyle,
  onAddCenterBox,
  onRemoveBox,
  onChangeWatermark,
}: PrivacyLogoPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C]">
          Sensor Privasi Wajah &amp; Data
        </h3>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChangeStyle('mosaic')}
            aria-pressed={drawStyle === 'mosaic'}
            className={`py-1.5 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
              drawStyle === 'mosaic'
                ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15'
            }`}
          >
            Kotak Mozaik
          </button>
          <button
            type="button"
            onClick={() => onChangeStyle('blur')}
            aria-pressed={drawStyle === 'blur'}
            className={`py-1.5 px-2 rounded-lg border text-xs font-semibold cursor-pointer ${
              drawStyle === 'blur'
                ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15'
            }`}
          >
            Blur Halus
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onToggleDraw(!drawEnabled)}
            aria-pressed={drawEnabled}
            className={`py-2 px-2 rounded-lg border text-xs font-bold cursor-pointer ${
              drawEnabled
                ? 'bg-[#1B45B4] text-white border-[#1B45B4]'
                : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/20 hover:bg-[#F8F7F4]'
            }`}
          >
            {drawEnabled ? 'Mode Tarik Aktif' : 'Tarik di Foto'}
          </button>

          <button
            type="button"
            onClick={onAddCenterBox}
            className="py-2 px-2 rounded-lg border border-[#0B1E4D]/20 bg-[#FDFCFA] hover:bg-[#F8F7F4] text-xs font-semibold text-[#141D33] inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Tengah</span>
          </button>
        </div>

        {regions.length > 0 && (
          <ul className="space-y-1 max-h-24 overflow-y-auto">
            {regions.map((box, idx) => (
              <li
                key={box.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#F8F7F4] border border-[#0B1E4D]/12 text-xs"
              >
                <span className="font-medium text-[#141D33]">
                  Area Sensor #{idx + 1} ({box.style === 'mosaic' ? 'Mozaik' : 'Blur'})
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveBox(box.id)}
                  aria-label={`Hapus area sensor ${idx + 1}`}
                  className="text-red-700 hover:text-red-900 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="pt-3 border-t border-[#0B1E4D]/12 space-y-2.5">
        <label className="flex items-center justify-between gap-2 cursor-pointer">
          <div className="flex items-center gap-2">
            <img
              src="/uploads/school-logo.png"
              alt="Logo sekolah"
              className="w-6 h-6 object-contain rounded border border-[#0B1E4D]/12 bg-white p-0.5"
            />
            <span className="text-xs font-bold text-[#141D33]">Tempel Logo Sekolah</span>
          </div>
          <input
            type="checkbox"
            checked={watermark.enabled}
            onChange={(e) => onChangeWatermark({ enabled: e.target.checked })}
            className="w-4 h-4 accent-[#1B45B4] cursor-pointer"
          />
        </label>

        {watermark.enabled && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              {CORNERS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onChangeWatermark({ position: c.id })}
                  aria-pressed={watermark.position === c.id}
                  className={`py-1.5 px-2 rounded-md border text-[11px] font-semibold cursor-pointer ${
                    watermark.position === c.id
                      ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                      : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <label htmlFor="wm-opacity" className="font-semibold text-[#141D33]">Transparansi Logo</label>
                <span className="font-mono text-[#4D5B7C]">{Math.round(watermark.opacity * 100)}%</span>
              </div>
              <input
                id="wm-opacity"
                type="range"
                min={0.25}
                max={0.95}
                step={0.05}
                value={watermark.opacity}
                onChange={(e) => onChangeWatermark({ opacity: Number(e.target.value) })}
                className="w-full accent-[#1B45B4] cursor-pointer"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
