import React from 'react';
import { Loader2 } from 'lucide-react';
import type { BgEngineQuality } from '@/lib/studio/core/types';

interface StudioProgressOverlayProps {
  visible: boolean;
  label: string;
  percent: number;
  engineQuality: BgEngineQuality;
}

const ENGINE_SUBTITLE: Record<BgEngineQuality, string> = {
  cloud: 'Diproses di server GPU Cloudinary HD (0 MB beban perangkat, aman untuk HP & desktop).',
  fast: 'Berjalan lokal di browser tanpa kuota. Pemakaian pertama memuat model sekali saja.',
  classic: 'Pemisahan warna latar instan secara lokal tanpa mengunduh model.',
};

export function StudioProgressOverlay({
  visible,
  label,
  percent,
  engineQuality,
}: StudioProgressOverlayProps) {
  if (!visible) return null;

  const clamped = Math.max(4, Math.min(100, Math.round(percent)));

  return (
    <div
      role="status"
      aria-live="polite"
      className="absolute inset-0 bg-[#040A1A]/55 backdrop-blur-[2px] flex items-center justify-center p-4 z-20 transition-opacity duration-200"
    >
      <div className="w-full max-w-sm rounded-2xl bg-[#FDFCFA] border border-[#0B1E4D]/15 p-5 space-y-3 shadow-xl">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Loader2
              className="w-4 h-4 shrink-0 text-[#1B45B4] motion-safe:animate-spin"
              aria-hidden="true"
            />
            <span className="text-xs font-bold text-[#0B1E4D] truncate">
              {label || 'Memproses latar belakang...'}
            </span>
          </div>
          <span className="text-xs font-mono font-bold tabular-nums text-[#1B45B4] shrink-0">
            {clamped}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={clamped}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres hapus latar belakang"
          className="relative w-full h-2.5 rounded-full bg-[#E6EAF2] overflow-hidden"
        >
          <div
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#0B1E4D] via-[#1B45B4] to-[#3B71F3] transition-transform duration-300 ease-out motion-safe:animate-pulse"
            style={{ transform: `scaleX(${clamped / 100})` }}
          />
        </div>

        <p className="text-[11px] leading-relaxed text-[#4D5B7C]">
          {ENGINE_SUBTITLE[engineQuality]}
        </p>
      </div>
    </div>
  );
}
