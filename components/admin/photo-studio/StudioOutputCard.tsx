import React from 'react';
import { CheckCircle2, Info } from 'lucide-react';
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
  const healthBadge =
    !estimate || estimate.health === 'optimal'
      ? { label: 'Sangat Ringan (<500 KB)', cls: 'text-[#0B1E4D] bg-[#E6EAF2]' }
      : estimate.health === 'moderate'
        ? { label: 'Baik untuk Web', cls: 'text-[#141D33] bg-[#E6EAF2]' }
        : { label: 'Cukup Besar · Turunkan ke Ringan', cls: 'text-[#8C6419] bg-[#F5E9CE]' };

  return (
    <section
      aria-label="Pratinjau Output dan Rekomendasi Berkas"
      className="shrink-0 border-t border-[#0B1E4D]/15 bg-[#F8F7F4] p-3.5 space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-[#0B1E4D]">Output Preview Web</span>
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${healthBadge.cls}`}>
          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>{healthBadge.label}</span>
        </span>
      </div>

      <div className="flex items-center gap-3 rounded-lg border border-[#0B1E4D]/12 bg-[#FDFCFA] p-2">
        <div
          className="w-14 h-11 rounded-md border border-[#0B1E4D]/12 shrink-0 overflow-hidden flex items-center justify-center"
          style={{
            backgroundImage:
              'linear-gradient(45deg, #CBD5E1 25%, transparent 25%), linear-gradient(-45deg, #CBD5E1 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #CBD5E1 75%), linear-gradient(-45deg, transparent 75%, #CBD5E1 75%)',
            backgroundSize: '10px 10px',
            backgroundPosition: '0 0, 0 5px, 5px -5px, -5px 0',
          }}
        >
          {estimate?.previewDataUrl && (
            <img
              src={estimate.previewDataUrl}
              alt="Pratinjau hasil ekspor"
              className="w-full h-full object-contain"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 text-xs">
          <div className="font-bold text-[#141D33]">
            {estimate ? `${estimate.width} x ${estimate.height} px` : 'Menghitung...'}
          </div>
          <div className="text-[#4D5B7C] mt-0.5">
            {estimate ? (
              <>
                {sourceBytes > 0 ? `${formatBytesReadable(sourceBytes)} -> ` : ''}
                <strong className="text-[#0B1E4D]">{formatBytesReadable(estimate.bytes)}</strong>
                {estimate.savingsPercent > 0 ? ` (-${estimate.savingsPercent}%)` : ''}
              </>
            ) : (
              'Menyiapkan estimasi ukuran'
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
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
                  className={`py-1.5 px-2 rounded-md text-[11px] font-bold border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                    active
                      ? 'bg-[#0B1E4D] text-white border-[#0B1E4D]'
                      : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'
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
                  className={`py-1.5 px-1 rounded-md text-[11px] font-semibold border cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4] ${
                    active
                      ? 'bg-[#1B45B4] text-white border-[#1B45B4]'
                      : 'bg-[#FDFCFA] text-[#141D33] border-[#0B1E4D]/15 hover:bg-[#E6EAF2]'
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
    </section>
  );
}
