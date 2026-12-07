import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Info } from 'lucide-react';
import type { OutputEstimate, OutputFormat, QualityPreset } from '@/lib/studio/core/types';
import { formatBytesReadable } from '@/lib/studio/io/webp-exporter';

interface StudioOutputCardProps {
  sourceBytes: number;
  estimate: OutputEstimate | null;
  format: OutputFormat;
  qualityPreset: QualityPreset;
  hasCutoutTransparent: boolean;
  onChangeFormat: (format: OutputFormat) => void;
  onChangeQuality: (preset: QualityPreset) => void;
}

export function StudioOutputCard({
  sourceBytes,
  estimate,
  format,
  qualityPreset,
  hasCutoutTransparent,
  onChangeFormat,
  onChangeQuality,
}: StudioOutputCardProps) {
  const [expanded, setExpanded] = useState(false);

  const healthLabel =
    !estimate || estimate.health === 'optimal'
      ? 'Optimal (<500 KB)'
      : estimate.health === 'moderate'
        ? 'Baik untuk Web'
        : 'Cukup Besar';
  const formatLabel = format === 'image/webp' ? 'WebP' : 'PNG';

  return (
    <section
      aria-label="Ringkasan dan Pengaturan Output Berkas"
      className="shrink-0 border-t border-[#0B1E4D]/15 bg-[#F8F7F4]"
    >
      {expanded && (
        <div className="px-4 pt-3.5 pb-3 border-b border-[#0B1E4D]/10 space-y-3 bg-[#FDFCFA]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#0B1E4D]">Kualitas &amp; Format Ekspor</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#E6EAF2] text-[#0B1E4D] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{healthLabel}</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <span className="block text-[11px] font-semibold text-[#4D5B7C] mb-1">Format</span>
              <div className="grid grid-cols-2 gap-1">
                {(['image/webp', 'image/png'] as const).map((fmt) => {
                  const active = format === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => onChangeFormat(fmt)}
                      aria-pressed={active}
                      className={`py-2 px-2 rounded-lg text-xs font-bold border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                        active
                          ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                          : 'bg-[#F8F7F4] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'
                      }`}
                    >
                      {fmt === 'image/webp' ? 'WebP' : 'PNG'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[#4D5B7C] mb-1">Kepadatan</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'light', label: 'Ringan' },
                    { id: 'balanced', label: 'Pas' },
                    { id: 'high', label: 'Tajam' },
                  ] as const
                ).map((q) => {
                  const active = qualityPreset === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => onChangeQuality(q.id)}
                      aria-pressed={active}
                      className={`py-2 px-1 rounded-lg text-xs font-semibold border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                        active
                          ? 'bg-[#1B45B4] text-white border-[#1B45B4]'
                          : 'bg-[#F8F7F4] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'
                      }`}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#4D5B7C] flex items-start gap-1.5 leading-snug">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#1B45B4]" aria-hidden="true" />
            <span>
              {hasCutoutTransparent
                ? 'WebP menjaga latar transparan jauh lebih ringan daripada PNG.'
                : 'Standar WebP disarankan agar halaman sekolah cepat dibuka di ponsel.'}
            </span>
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-[#E6EAF2]/60 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
      >
        <div
          className="w-10 h-8 rounded border border-[#0B1E4D]/15 shrink-0 overflow-hidden flex items-center justify-center bg-[#FDFCFA]"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
            backgroundSize: '8px 8px',
            backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
          }}
        >
          {estimate?.previewDataUrl && (
            <img src={estimate.previewDataUrl} alt="Pratinjau output" className="w-full h-full object-contain" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0B1E4D]">
            <span className="truncate">
              {estimate ? `${estimate.width}×${estimate.height}` : 'Menghitung...'} ·{' '}
              {estimate ? formatBytesReadable(estimate.bytes) : '...'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#0B1E4D] text-white text-[10px] font-bold shrink-0">
              {formatLabel}
            </span>
          </div>
          <div className="text-[11px] text-[#4D5B7C] truncate">
            {estimate && sourceBytes > 0 && estimate.savingsPercent > 0
              ? `Hemat ${estimate.savingsPercent}% dari ukuran asli · Klik atur format`
              : 'Klik untuk atur format & kepadatan'}
          </div>
        </div>

        <span className="text-[#4D5B7C] shrink-0">
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </span>
      </button>
    </section>
  );
}
