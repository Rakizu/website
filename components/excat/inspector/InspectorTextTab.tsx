// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem, TitleSpec } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { CAPCUT_CAPTION_PRESETS } from '@/lib/excat/text/caption-presets';

interface InspectorTextTabProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
}

const FONTS = ['Inter', 'Poppins', 'Playfair Display', 'JetBrains Mono', 'Georgia', 'Arial'];

export function InspectorTextTab({ clip, dispatcher, locale, t }: InspectorTextTabProps) {
  const title = clip.title;
  const [wordHighlight, setWordHighlight] = useState('#00D4DA');
  const [wordIdx, setWordIdx] = useState(0);
  if (!title) return null;

  const patchTitle = (patch: Partial<TitleSpec>, keySuffix = 'p') => {
    dispatcher.dispatch({ op: 'titleSet', clipId: clip.id, patch }, { coalesceKey: `txt_${clip.id}_${keySuffix}` });
  };

  const words = title.text.split(/(\s+)/).filter((w) => w.trim().length > 0);
  const styleSelectedWord = () => {
    const targetWord = words[Math.min(words.length - 1, Math.max(0, wordIdx))];
    if (!targetWord) return;
    const from = title.text.indexOf(targetWord);
    if (from < 0) return;
    dispatcher.dispatch({
      op: 'titleStyleWords',
      clipId: clip.id,
      from,
      to: from + targetWord.length,
      style: { color: wordHighlight, weight: 800, scale: 1.08 },
    });
  };

  return (
    <div className="p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-2.5 text-[11px]">
      <div className="font-semibold text-[#00D4DA]">{t.inspector.textSection}</div>
      <div className="flex flex-wrap gap-1">
        {CAPCUT_CAPTION_PRESETS.map((p) => (
          <button key={p.id} type="button" onClick={() => patchTitle(p.patch, 'preset')} className="px-2 py-0.5 rounded bg-[#0E0E11] hover:bg-[#2B2B33] border border-white/12 text-[10px] text-[#E4E4E7] cursor-pointer">
            {locale === 'en' ? p.nameEn : p.nameId}
          </button>
        ))}
      </div>
      <textarea rows={2} value={title.text} onChange={(e) => patchTitle({ text: e.target.value }, 'body')} className="w-full p-2 rounded border border-white/12 bg-[#0E0E11] text-white text-xs" />

      <div className="grid grid-cols-2 gap-1.5">
        <select value={title.font} onChange={(e) => patchTitle({ font: e.target.value }, 'font')} className="h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer">
          {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
        <select value={title.weight ?? 700} onChange={(e) => patchTitle({ weight: Number(e.target.value) }, 'wt')} className="h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer">
          <option value={400}>Regular</option><option value={600}>SemiBold</option><option value={700}>Bold</option><option value={800}>ExtraBold</option>
        </select>
      </div>

      <div className="flex items-center gap-2">
        <input type="color" value={title.color} onChange={(e) => patchTitle({ color: e.target.value }, 'clr')} className="w-7 h-7 rounded bg-transparent cursor-pointer" />
        <input type="range" min={0.02} max={0.18} step={0.005} value={title.size} onChange={(e) => patchTitle({ size: Number(e.target.value) }, 'sz')} className="flex-1 accent-[#00D4DA]" />
        <button type="button" onClick={() => patchTitle({ italic: !title.italic }, 'it')} className={`h-7 px-2 rounded border italic font-bold cursor-pointer ${title.italic ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-white/12 bg-[#0E0E11]'}`}>I</button>
      </div>

      <div className="grid grid-cols-3 gap-1">
        {(['left', 'center', 'right'] as const).map((al) => (
          <button key={al} type="button" onClick={() => patchTitle({ align: al }, 'al')} className={`h-6 rounded border capitalize cursor-pointer ${title.align === al ? 'border-[#00D4DA] text-[#00D4DA]' : 'border-white/12 bg-[#0E0E11]'}`}>
            {al}
          </button>
        ))}
      </div>

      <div className="space-y-1.5 pt-1 border-t border-white/10">
        <label className="flex items-center justify-between cursor-pointer">
          <span>Stroke ({title.strokeWidth ?? 3}px)</span>
          <input type="color" value={title.strokeColor ?? '#000000'} onChange={(e) => patchTitle({ strokeColor: e.target.value }, 'sc')} className="w-6 h-5 bg-transparent cursor-pointer" />
        </label>
        <input type="range" min={0} max={14} step={1} value={title.strokeWidth ?? 3} onChange={(e) => patchTitle({ strokeWidth: Number(e.target.value) }, 'sw')} className="w-full accent-[#00D4DA]" />

        <label className="flex items-center justify-between cursor-pointer">
          <span>Drop Shadow</span>
          <input type="checkbox" checked={(title.shadowBlur ?? 0) > 0} onChange={(e) => patchTitle({ shadowBlur: e.target.checked ? 10 : 0 }, 'sh')} className="accent-[#00D4DA]" />
        </label>

        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input type="checkbox" checked={Boolean(title.bgEnabled)} onChange={(e) => patchTitle({ bgEnabled: e.target.checked }, 'bg')} className="accent-[#00D4DA]" />
            <span>{locale === 'en' ? 'Background Plate' : 'Latar Teks'}</span>
          </label>
          <input type="color" value={title.bgColor ?? '#0B0E18'} onChange={(e) => patchTitle({ bgColor: e.target.value, bgEnabled: true }, 'bgc')} className="w-6 h-5 bg-transparent cursor-pointer" />
        </div>
      </div>

      {words.length > 0 && (
        <div className="pt-1.5 border-t border-white/10 flex items-center gap-1.5">
          <select value={wordIdx} onChange={(e) => setWordIdx(Number(e.target.value))} className="flex-1 h-7 px-1.5 rounded border border-white/12 bg-[#0E0E11] text-white">
            {words.map((w, i) => <option key={i} value={i}>{w}</option>)}
          </select>
          <input type="color" value={wordHighlight} onChange={(e) => setWordHighlight(e.target.value)} className="w-6 h-6 bg-transparent cursor-pointer" />
          <button type="button" onClick={styleSelectedWord} className="h-7 px-2 rounded bg-[#2B2B33] hover:bg-[#3A3A45] text-[#00D4DA] font-semibold cursor-pointer">
            {locale === 'en' ? 'Style Word' : 'Sorot Kata'}
          </button>
        </div>
      )}

      {clip.kind === 'caption' && (
        <button type="button" onClick={() => dispatcher.dispatch({ op: 'captionsApplyStyleAll', sourceClipId: clip.id })} className="w-full h-7 rounded bg-[#00D4DA]/20 border border-[#00D4DA]/50 text-[#00D4DA] font-bold cursor-pointer">
          {locale === 'en' ? 'Apply Style to All Captions' : 'Terapkan Gaya ke Semua Caption'}
        </button>
      )}
    </div>
  );
}
