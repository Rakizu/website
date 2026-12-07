// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import { BUILTIN_STICKER_SHAPES } from '@/lib/excat/text/shape-renderer';

interface ExcatTextDockTabProps {
  readonly isTextTab: boolean;
  readonly t: ExcatMessages;
  readonly onAddTextOrShape: (kind: 'title' | 'caption' | 'shape', label: string, shapeId?: string) => void;
}

export function ExcatTextDockTab({ isTextTab, t, onAddTextOrShape }: ExcatTextDockTabProps) {
  return (
    <div className="space-y-2">
      {isTextTab && (
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={() => onAddTextOrShape('title', 'EXCat Title')} className="h-8 rounded-md bg-[#00D4DA] text-[#071316] font-bold cursor-pointer">
            {t.dock.addTitleBtn}
          </button>
          <button type="button" onClick={() => onAddTextOrShape('caption', 'Subtitle')} className="h-8 rounded-md border border-white/15 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer">
            {t.dock.addCaptionBtn}
          </button>
        </div>
      )}
      <div className="text-[11px] font-semibold text-[#A1A1AA]">{t.dock.stickersHeading}</div>
      <div className="grid grid-cols-2 gap-1.5">
        {BUILTIN_STICKER_SHAPES.map((s) => (
          <button key={s.id} type="button" onClick={() => onAddTextOrShape('shape', s.name, s.id)} className="p-2 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] text-left font-medium text-white cursor-pointer">
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}
