// SPDX-License-Identifier: MIT
'use client';

import React, { useRef } from 'react';
import { Upload } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem } from '@/lib/excat/core/types';
import { parseCubeTextToLut17Base64 } from '@/lib/excat/effects/cube-parser';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { InspectorEffectParams } from './InspectorEffectParams';

interface InspectorAdjustmentTabProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly clipProgress: number;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
}

export function InspectorAdjustmentTab({ clip, dispatcher, clipProgress, locale, t }: InspectorAdjustmentTabProps) {
  const cubeInputRef = useRef<HTMLInputElement>(null);

  const ensureColorFx = (effectId: string) => {
    if (!clip.effects.some((e) => e.effectId === effectId)) {
      dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId, params: {} });
    }
  };

  const handleCubeUpload = async (file: File) => {
    const b64 = parseCubeTextToLut17Base64(await file.text());
    if (!b64) return;
    dispatcher.dispatch({
      op: 'effectAdd',
      clipId: clip.id,
      effectId: 'lut:cube17',
      params: { name: file.name.replace(/\.cube$/i, ''), lutBase64: b64, strength: 0.9 },
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => ensureColorFx('color:adjust')} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[11px] font-semibold cursor-pointer">
          + Color Adjust
        </button>
        <button type="button" onClick={() => ensureColorFx('color:vignette')} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[11px] font-semibold cursor-pointer">
          + Vignette
        </button>
        <button type="button" onClick={() => ensureColorFx('stylize:sharpen')} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[11px] font-semibold cursor-pointer">
          + Sharpen
        </button>
        <button type="button" onClick={() => cubeInputRef.current?.click()} className="h-7 rounded border border-[#00D4DA]/40 bg-[#202026] hover:bg-[#2B2B33] text-[#00D4DA] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Upload className="w-3 h-3" aria-hidden="true" />
          <span>{locale === 'en' ? 'Import .CUBE' : 'Impor .CUBE'}</span>
        </button>
      </div>

      <input ref={cubeInputRef} type="file" accept=".cube" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleCubeUpload(f); e.target.value = ''; }} />

      <InspectorEffectParams clip={clip} dispatcher={dispatcher} clipProgress={clipProgress} t={t} filterCategory={['color', 'lut', 'stylize', 'body', 'particle']} />
    </div>
  );
}
