// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import type { TitleSpec } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { CAPCUT_TITLE_PRESETS } from '@/lib/excat/text/caption-presets';
import { BUILTIN_STICKER_SHAPES_ALL } from '@/lib/excat/text/shape-renderer';

const STICKER_CATS: readonly string[] = ['all', 'cta', 'wordart', 'ui', 'mood', 'aesthetic', 'censor', 'doodle'];

interface ExcatTextDockTabProps {
  readonly isTextTab: boolean;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onAddTextOrShape: (
    kind: 'title' | 'caption' | 'shape',
    label: string,
    shapeId?: string,
    titlePatch?: Partial<TitleSpec>,
    animationId?: string
  ) => void;
}

export function ExcatTextDockTab({ isTextTab, locale, t, onAddTextOrShape }: ExcatTextDockTabProps) {
  const [stickerCat, setStickerCat] = useState<string>('all');
  const filteredStickers = BUILTIN_STICKER_SHAPES_ALL.filter((s) => stickerCat === 'all' || s.category === stickerCat);
  return (
    <div className="space-y-2.5">
      {isTextTab && (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => onAddTextOrShape('title', 'EXCat Title')} className="h-8 rounded-md bg-[#00D4DA] text-[#071316] font-bold cursor-pointer">
              {t.dock.addTitleBtn}
            </button>
            <button type="button" onClick={() => onAddTextOrShape('caption', 'Subtitle')} className="h-8 rounded-md border border-white/15 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer">
              {t.dock.addCaptionBtn}
            </button>
          </div>
          <div className="text-[11px] font-semibold text-[#A1A1AA]">{locale === 'en' ? 'Popular Text & Lower-Thirds' : 'Gaya Teks & Lower-Third Populer'}</div>
          <div className="grid grid-cols-2 gap-1.5">
            {CAPCUT_TITLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onAddTextOrShape('title', preset.sampleText, undefined, preset.patch, preset.defaultAnimationId)}
                className="p-2 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/45 text-left cursor-pointer space-y-0.5"
              >
                <div className="font-semibold text-[11px] text-[#00D4DA] truncate">{locale === 'en' ? preset.nameEn : preset.nameId}</div>
                <div className="text-[9px] text-[#A1A1AA] truncate">{preset.sampleText}</div>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-[#A1A1AA]">{t.dock.stickersHeading} ({filteredStickers.length})</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {STICKER_CATS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setStickerCat(c)}
            className={`px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase cursor-pointer ${stickerCat === c ? 'bg-[#00D4DA]/20 text-[#00D4DA]' : 'bg-[#202026] text-[#A1A1AA] hover:text-white'}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto pr-0.5">
        {filteredStickers.map((s) => (
          <button key={s.id} type="button" onClick={() => onAddTextOrShape('shape', s.name, s.id)} className="p-2 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/45 text-left font-medium text-white cursor-pointer flex items-center justify-between gap-1">
            <span className="truncate">{s.name}</span>
            {s.tier === 'pro' && <span className="px-1 py-0.2 rounded text-[8px] font-bold bg-[#C79A45]/20 text-[#C79A45] border border-[#C79A45]/40 shrink-0">PRO</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
