// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import type { MediaAsset } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';

interface ExcatMediaGridProps {
  readonly assets: readonly MediaAsset[];
  readonly t: ExcatMessages;
  readonly onPlaceAsset: (asset: MediaAsset) => void;
}

export function ExcatMediaGrid({ assets, t, onPlaceAsset }: ExcatMediaGridProps) {
  if (assets.length === 0) {
    return <p className="text-[11px] text-[#A1A1AA] py-6 text-center leading-relaxed">{t.dock.mediaEmptyHint}</p>;
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      {assets.map((m) => (
        <div key={m.id} className="relative p-2 rounded-lg border border-white/10 bg-[#202026] space-y-1">
          <div className="h-12 rounded bg-[#0E0E11] flex items-center justify-center text-[10px] font-mono uppercase text-[#A1A1AA]">
            {m.kind}
          </div>
          <div className="font-medium text-white truncate text-[11px] pr-6">{m.name}</div>
          <div className="text-[10px] text-[#A1A1AA]">{m.width ? `${m.width}x${m.height}` : 'PCM'}{m.videoCodec ? ` · ${m.videoCodec}` : ''}</div>
          {m.kind === 'video' && m.videoCodec && !m.videoCodec.toLowerCase().startsWith('avc') && (
            <div className="text-[9px] text-amber-300 leading-tight">{t.dock.nonH264Warning}</div>
          )}
          <button
            type="button"
            onClick={() => onPlaceAsset(m)}
            title={t.dock.addToTimelineTip}
            aria-label={`${t.common.add} ${m.name}`}
            className="absolute bottom-2 right-2 w-6 h-6 rounded-md bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] inline-flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
