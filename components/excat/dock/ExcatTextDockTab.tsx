// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { TitleSpec } from '@/lib/excat/core/types';
import type { ExcatCanonicalAsset } from '@/lib/excat/host/asset-naming-contract';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { renderShapePresetDataUrl, renderTitlePresetDataUrl } from '@/lib/excat/render/thumbnail-presets';
import { CAPCUT_TITLE_PRESETS } from '@/lib/excat/text/caption-presets';
import { FUNCTIONAL_OVERLAY_SHAPES } from '@/lib/excat/text/shape-renderer';
import { ExcatCloudAssetBrowser } from './ExcatCloudAssetBrowser';

interface ExcatTextDockTabProps {
  readonly isTextTab: boolean;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly wideGrid?: boolean;
  readonly isTouchLayout?: boolean;
  readonly onAddTextOrShape: (
    kind: 'title' | 'caption' | 'shape',
    label: string,
    shapeId?: string,
    titlePatch?: Partial<TitleSpec>,
    animationId?: string
  ) => void;
  readonly onInsertCloudAsset: (file: File, asset: ExcatCanonicalAsset) => Promise<void> | void;
}

export function ExcatTextDockTab({ isTextTab, locale, t, wideGrid, isTouchLayout, onAddTextOrShape, onInsertCloudAsset }: ExcatTextDockTabProps) {
  return (
    <div className="space-y-2.5">
      {isTextTab && (
        <>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => onAddTextOrShape('title', 'EXCat Title')} className={`${isTouchLayout ? 'h-10' : 'h-8'} rounded-md bg-[#00D4DA] text-[#071316] font-bold cursor-pointer`}>
              {t.dock.addTitleBtn}
            </button>
            <button type="button" onClick={() => onAddTextOrShape('caption', 'Subtitle')} className={`${isTouchLayout ? 'h-10' : 'h-8'} rounded-md border border-white/15 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer`}>
              {t.dock.addCaptionBtn}
            </button>
          </div>
          <div className="text-[11px] font-semibold text-[#A1A1AA]">{locale === 'en' ? 'Popular Text & Lower-Thirds' : 'Gaya Teks & Lower-Third Populer'}</div>
          <div className={`grid ${wideGrid ? 'grid-cols-2 sm:grid-cols-4 gap-2' : 'grid-cols-2 gap-1.5'}`}>
            {CAPCUT_TITLE_PRESETS.map((preset) => {
              const thumb = renderTitlePresetDataUrl(preset);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onAddTextOrShape('title', preset.sampleText, undefined, preset.patch, preset.defaultAnimationId)}
                  className="p-1.5 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/45 text-left cursor-pointer space-y-1"
                >
                  <div className="h-10 rounded bg-[#12131A] overflow-hidden flex items-center justify-center">
                    {thumb ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={thumb} alt={preset.sampleText} className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-[10px] text-[#00D4DA]">{preset.sampleText}</span>
                    )}
                  </div>
                  <div className="font-semibold text-[10px] text-[#00D4DA] truncate">{locale === 'en' ? preset.nameEn : preset.nameId}</div>
                </button>
              );
            })}
          </div>
        </>
      )}

      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[#A1A1AA]">{locale === 'en' ? 'Functional Overlay Tools' : 'Alat Overlay Fungsional'}</div>
        <div className="grid grid-cols-3 gap-1.5">
          {FUNCTIONAL_OVERLAY_SHAPES.map((s) => {
            const thumb = renderShapePresetDataUrl(s);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onAddTextOrShape('shape', s.name, s.id)}
                className="p-1.5 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/45 text-center space-y-1 cursor-pointer"
              >
                <div className="h-9 rounded bg-[#111218] overflow-hidden flex items-center justify-center">
                  {thumb ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={thumb} alt={s.name} className="w-full h-full object-contain" />
                  ) : (
                    <span className="text-[9px] text-white/70">{s.name}</span>
                  )}
                </div>
                <div className="text-[9px] font-medium text-white truncate">{s.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      <ExcatCloudAssetBrowser domain="sticker" locale={locale} wideGrid={wideGrid} isTouchLayout={isTouchLayout} onInsertCloudAsset={onInsertCloudAsset} />
    </div>
  );
}
