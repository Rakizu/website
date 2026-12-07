import React, { useMemo, useRef } from 'react';
import { AlertCircle, Download, Trash2, Upload } from 'lucide-react';
import type { CustomColorPreset, CustomPresetSourceFormat } from '@/lib/studio/core/types';
import { renderCustomPresetThumbnail } from '@/lib/studio/passes/compose-render';

interface CustomPresetImportBarProps {
  sourceCanvas: HTMLCanvasElement | null;
  customPresets: readonly CustomColorPreset[];
  activeCustomPresetId: string | null;
  importError: string | null;
  onImportFiles: (files: FileList | File[]) => void;
  onSelectCustomPreset: (preset: CustomColorPreset) => void;
  onExportPreset: (preset: CustomColorPreset) => void;
  onDeletePreset: (id: string) => void;
}

const FORMAT_TAG: Record<CustomPresetSourceFormat, string> = {
  cube: '3D LUT',
  xmp: 'XMP',
  json: 'JSON',
  manual: 'Kustom',
};

export function CustomPresetImportBar({
  sourceCanvas,
  customPresets,
  activeCustomPresetId,
  importError,
  onImportFiles,
  onSelectCustomPreset,
  onExportPreset,
  onDeletePreset,
}: CustomPresetImportBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const thumbMap = useMemo(() => {
    const map: Record<string, string> = {};
    if (!sourceCanvas) return map;
    for (const preset of customPresets) {
      const thumb = renderCustomPresetThumbnail(sourceCanvas, preset);
      if (thumb) map[preset.id] = thumb;
    }
    return map;
  }, [sourceCanvas, customPresets]);

  const activePreset = customPresets.find((p) => p.id === activeCustomPresetId) || null;

  return (
    <div className="pt-3 border-t border-[#0B1E4D]/12 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4D5B7C]">
          Template Impor &amp; Kustom
        </h3>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="px-2.5 py-1.5 rounded-lg border border-[#1B45B4]/30 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#1B45B4] inline-flex items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Impor Preset</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".cube,.xmp,.json"
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onImportFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <p className="text-[11px] text-[#4D5B7C] leading-snug">
        Mendukung file <strong>.cube</strong> (3D LUT 1:1), <strong>.xmp</strong> (Lightroom dasar), dan <strong>.json</strong> Studio.
      </p>

      {importError && (
        <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
          <span>{importError}</span>
        </div>
      )}

      {activePreset?.sourceFormat === 'xmp' && (
        <p className="text-[11px] px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#0B1E4D]/12 text-[#4D5B7C]">
          Impor XMP membaca eksposur, bayangan, sorotan, kontras, dan suhu dasar. Gunakan .cube untuk warna presisi 1:1.
        </p>
      )}

      {customPresets.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {customPresets.map((preset) => {
            const active = activeCustomPresetId === preset.id;
            const thumb = thumbMap[preset.id];
            return (
              <div
                key={preset.id}
                className={`rounded-xl border p-1.5 transition-colors ${
                  active ? 'border-2 border-[#1B45B4] bg-[#E6EAF2]' : 'border-[#0B1E4D]/15 bg-[#FDFCFA]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCustomPreset(preset)}
                  aria-pressed={active}
                  className="w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] rounded"
                >
                  <div className="relative w-full aspect-[4/3] rounded-md bg-[#E6EAF2] overflow-hidden mb-1.5">
                    {thumb && <img src={thumb} alt={preset.label} className="w-full h-full object-cover" />}
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#0B1E4D]/85 text-white text-[10px] font-bold">
                      {FORMAT_TAG[preset.sourceFormat]}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#141D33] truncate px-0.5">
                    {preset.label}
                  </div>
                </button>
                <div className="flex items-center justify-end gap-1 mt-1 px-0.5">
                  <button
                    type="button"
                    onClick={() => onExportPreset(preset)}
                    title={`Ekspor ${preset.label} sebagai JSON`}
                    aria-label={`Ekspor ${preset.label}`}
                    className="p-1 rounded hover:bg-[#E6EAF2] text-[#4D5B7C] hover:text-[#0B1E4D] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeletePreset(preset.id)}
                    title={`Hapus preset ${preset.label}`}
                    aria-label={`Hapus preset ${preset.label}`}
                    className="p-1 rounded hover:bg-red-50 text-[#4D5B7C] hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
