// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { TitleSpec } from '@/lib/excat/core/types';
import type { ExcatCanonicalAsset } from '@/lib/excat/host/asset-naming-contract';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { CAPCUT_TITLE_PRESETS } from '@/lib/excat/text/caption-presets';
import { FUNCTIONAL_OVERLAY_SHAPES } from '@/lib/excat/text/shape-renderer';
import { ExcatCloudAssetBrowser } from './ExcatCloudAssetBrowser';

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
  readonly onInsertCloudAsset: (file: File, asset: ExcatCanonicalAsset) => Promise<void> | void;
}

export function ExcatTextDockTab({ isTextTab, locale, t, onAddTextOrShape, onInsertCloudAsset }: ExcatTextDockTabProps) {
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

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[#A1A1AA]">{locale === 'en' ? 'Functional Overlay Tools' : 'Alat Overlay Fungsional'}</div>
        <div className="grid grid-cols-3 gap-1">
          {FUNCTIONAL_OVERLAY_SHAPES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onAddTextOrShape('shape', s.name, s.id)}
              className="px-1.5 py-1.5 rounded border border-white/10 bg-[#202026] hover:bg-[#2B2B33] text-[10px] font-medium text-white truncate cursor-pointer"
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <ExcatCloudAssetBrowser domain="sticker" locale={locale} onInsertCloudAsset={onInsertCloudAsset} />
    </div>
  );
}
