// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import type { MediaAsset } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import type { MediaVisualCache } from '@/hooks/excat/media-visual-cache';

interface ExcatMediaGridProps {
  readonly assets: readonly MediaAsset[];
  readonly t: ExcatMessages;
  readonly visualCache?: MediaVisualCache;
  readonly wideGrid?: boolean;
  readonly isTouchLayout?: boolean;
  readonly onPlaceAsset: (asset: MediaAsset) => void;
}

export function ExcatMediaGrid({ assets, t, visualCache, wideGrid, isTouchLayout, onPlaceAsset }: ExcatMediaGridProps) {
  if (assets.length === 0) {
    return <p className="text-[11px] text-[#A1A1AA] py-6 text-center leading-relaxed">{t.dock.mediaEmptyHint}</p>;
  }

  return (
    <div className={`grid ${wideGrid ? 'grid-cols-2 sm:grid-cols-3 gap-2' : 'grid-cols-2 gap-2'}`}>
      {assets.map((m) => {
        const thumbUrl = visualCache?.filmstrips.get(m.id)?.[0];
        const peaks = visualCache?.waveforms.get(m.id);
        return (
          <div key={m.id} className="relative p-2 rounded-lg border border-white/10 bg-[#202026] space-y-1">
            <div className="h-14 rounded bg-[#0E0E11] overflow-hidden flex items-center justify-center text-[10px] font-mono uppercase text-[#A1A1AA]">
              {thumbUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img src={thumbUrl} alt={m.name} className="w-full h-full object-cover" />
              ) : peaks && peaks.length > 0 ? (
                <svg viewBox="0 0 96 24" preserveAspectRatio="none" className="w-full h-full px-1 py-1" aria-hidden="true">
                  {Array.from({ length: 24 }, (_, i) => {
                    const pk = peaks[Math.min(peaks.length - 1, Math.floor((i / 24) * peaks.length))] ?? 0.1;
                    const h = Math.max(2, Math.round(pk * 20));
                    return <rect key={i} x={i * 4 + 0.5} y={(24 - h) / 2} width="2.8" height={h} rx="1" fill="#34D399" />;
                  })}
                </svg>
              ) : (
                <span>{m.kind}</span>
              )}
            </div>
            <div className={`font-medium text-white truncate text-[11px] ${isTouchLayout ? 'pr-9' : 'pr-6'}`}>{m.name}</div>
            <div className="text-[10px] text-[#A1A1AA]">{m.width ? `${m.width}x${m.height}` : 'PCM'}{m.videoCodec ? ` · ${m.videoCodec}` : ''}</div>
            {m.kind === 'video' && m.videoCodec && !m.videoCodec.toLowerCase().startsWith('avc') && (
              <div className="text-[9px] text-amber-300 leading-tight">{t.dock.nonH264Warning}</div>
            )}
            <button
              type="button"
              onClick={() => onPlaceAsset(m)}
              title={t.dock.addToTimelineTip}
              aria-label={`${t.common.add} ${m.name}`}
              className={`absolute bottom-2 right-2 ${isTouchLayout ? 'w-9 h-9' : 'w-6 h-6'} rounded-md bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] inline-flex items-center justify-center cursor-pointer`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
