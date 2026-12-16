// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Play, Plus, Search, Square } from 'lucide-react';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import type { SfxLoadableItem } from '@/lib/excat/media/organic-sfx-loader';
import type { ExtendedSfxCategory } from '@/lib/excat/media/sfx/sfx-catalog-loader';
import { getSfxWaveformInfo, stopPreviewSfx, togglePreviewSfx, type SfxPlaybackState } from '@/lib/excat/media/sfx/sfx-preview-player';
import { EXCAT_BTN_PRIMARY, EXCAT_BTN_SECONDARY, EXCAT_CHIP_ACTIVE, EXCAT_CHIP_IDLE, EXCAT_FOCUS_RING } from '../ui/button-styles';

type SfxFilterCat = 'all' | 'impact' | ExtendedSfxCategory;

const CATS: readonly { id: SfxFilterCat; idLabel: string; enLabel: string }[] = [
  { id: 'all', idLabel: 'Semua', enLabel: 'All' }, { id: 'transition', idLabel: 'Transisi', enLabel: 'Transition' },
  { id: 'cinematic', idLabel: 'Sinema', enLabel: 'Cinema' }, { id: 'impact', idLabel: 'Impact', enLabel: 'Impact' },
  { id: 'comedy', idLabel: 'Komedi', enLabel: 'Comedy' }, { id: 'musical', idLabel: 'Musik', enLabel: 'Musical' },
  { id: 'action', idLabel: 'Aksi', enLabel: 'Action' }, { id: 'horror', idLabel: 'Horor', enLabel: 'Horror' },
  { id: 'foley', idLabel: 'Foley', enLabel: 'Foley' }, { id: 'ambience', idLabel: 'Suasana', enLabel: 'Ambience' },
  { id: 'animal', idLabel: 'Hewan', enLabel: 'Animal' }, { id: 'scifi', idLabel: 'Sci-Fi', enLabel: 'Sci-Fi' },
  { id: 'traffic', idLabel: 'Lalu Lintas', enLabel: 'Traffic' }, { id: 'ui', idLabel: 'UI', enLabel: 'UI' },
];

const CAT_COLORS: Readonly<Record<string, string>> = {
  transition: '#00D4DA', cinematic: '#A855F7', impact: '#F97316', action: '#EF4444',
  horror: '#E11D48', comedy: '#FACC15', musical: '#34D399', ambience: '#38BDF8',
};

interface ExcatSfxWaveformListProps {
  readonly items: readonly SfxLoadableItem[];
  readonly locale: ExcatLocale;
  readonly isTouchLayout?: boolean;
  readonly onInsert: (item: SfxLoadableItem, label: string) => Promise<void>;
  readonly onError: (msg: string) => void;
}

export function ExcatSfxWaveformList({ items, locale, isTouchLayout, onInsert, onError }: ExcatSfxWaveformListProps) {
  const [cat, setCat] = useState<SfxFilterCat>('all');
  const [query, setQuery] = useState('');
  const [playState, setPlayState] = useState<SfxPlaybackState>({ activeId: null, progress01: 0, loadingId: null });
  const [peakTick, setPeakTick] = useState(0);

  useEffect(() => () => stopPreviewSfx(), []);

  const q = query.trim().toLowerCase();
  const filtered = items.filter((s) => {
    if (cat !== 'all' && s.category !== cat) return false;
    if (!q) return true;
    return s.nameId.toLowerCase().includes(q) || s.nameEn.toLowerCase().includes(q) || s.category.includes(q);
  });

  const btnSize = isTouchLayout ? 'w-9 h-9' : 'w-7 h-7';

  return (
    <div className="pt-1 border-t border-white/10 space-y-1.5" data-peak-tick={peakTick}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold text-[#E4E4E7]">{locale === 'en' ? `Sound Effects (${items.length})` : `Efek Suara (${items.length})`}</div>
        <div className="relative w-32">
          <Search className="w-3 h-3 text-[#71717A] absolute left-2 top-2" aria-hidden="true" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={locale === 'en' ? 'Search SFX...' : 'Cari SFX...'} className={`w-full h-7 pl-6 pr-2 rounded bg-[#0E0E11] border border-white/12 text-[10px] text-white placeholder:text-[#71717A] ${EXCAT_FOCUS_RING}`} />
        </div>
      </div>

      <div className="flex flex-wrap gap-1">
        {CATS.map((c) => (
          <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={`${isTouchLayout ? 'px-2.5 py-1' : 'px-2 py-0.5'} rounded text-[10px] font-semibold ${cat === c.id ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
            {locale === 'en' ? c.enLabel : c.idLabel}
          </button>
        ))}
      </div>

      <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
        {filtered.map((item) => {
          const label = locale === 'en' ? item.nameEn : item.nameId;
          const isPlaying = playState.activeId === item.id;
          const isLoading = playState.loadingId === item.id;
          const { peaks, isRealPcm } = getSfxWaveformInfo(item);
          const barColor = CAT_COLORS[item.category] ?? '#34D399';
          const progX = isPlaying ? playState.progress01 * 108 : -1;

          return (
            <div key={item.id} className={`px-2 py-1.5 rounded-lg bg-[#202026] border flex items-center justify-between gap-2 ${isPlaying ? 'border-[#00D4DA]/70' : 'border-white/8'}`}>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => { void togglePreviewSfx(item, setPlayState, () => setPeakTick((n) => n + 1)).catch((e) => onError(e instanceof Error ? e.message : 'Audio error')); }}
                aria-label={isPlaying ? `Stop ${label}` : `Play ${label}`}
                className={`${btnSize} rounded-md shrink-0 inline-flex items-center justify-center ${isPlaying ? 'bg-[#00D4DA] text-[#071316]' : EXCAT_BTN_SECONDARY}`}
              >
                {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : isPlaying ? <Square className="w-3 h-3 fill-current" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-medium text-[11px] text-white truncate">{label}</span>
                  <span className="text-[9px] font-mono text-[#A1A1AA] shrink-0">
                    {isRealPcm && <span className="text-[#34D399] mr-1">●</span>}
                    {item.durationSec.toFixed(1)}s
                  </span>
                </div>
                <svg viewBox="0 0 108 16" preserveAspectRatio="none" className="w-full h-3.5 rounded bg-[#121318] block" aria-hidden="true">
                  {Array.from({ length: peaks.length }, (_, i) => {
                    const h = Math.max(2, Math.round(peaks[i] * 14));
                    const activeBar = isPlaying && i * 3 <= progX;
                    return <rect key={i} x={i * 3 + 0.5} y={(16 - h) / 2} width="2" height={h} rx="0.7" fill={activeBar ? '#FFFFFF' : barColor} opacity={activeBar ? 1 : isRealPcm ? 0.85 : 0.62} />;
                  })}
                  {progX >= 0 && <line x1={progX} y1="0" x2={progX} y2="16" stroke="#00D4DA" strokeWidth="1.5" />}
                </svg>
              </div>

              <button type="button" onClick={() => { void onInsert(item, label); }} aria-label={`Insert ${label}`} className={`${btnSize} rounded-md shrink-0 inline-flex items-center justify-center ${EXCAT_BTN_PRIMARY}`}>
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
