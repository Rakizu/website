// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem } from '@/lib/excat/core/types';
import { exportShareablePresetJson, importShareablePresetJson } from '@/lib/excat/host/effect-preset-json';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface PresetJsonControlsProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
}

export function PresetJsonControls({ clip, dispatcher, locale }: PresetJsonControlsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);

  const handleExport = () => {
    try {
      const json = exportShareablePresetJson({
        version: 1,
        name: `preset-${clip.id}`,
        nodes: (clip.effects.length > 0 ? clip.effects : [{ id: 'base', effectId: 'color:adjust', enabled: true, params: {} }]).map((fx) => ({
          id: fx.id,
          type: fx.effectId,
          enabled: fx.enabled,
          blendMode: clip.blend,
          params: fx.params,
        })),
      });
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${clip.id}-preset.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatus(locale === 'en' ? 'Preset JSON exported.' : 'Preset JSON diekspor.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Export error');
    }
  };

  const handleImport = async (file: File) => {
    const res = importShareablePresetJson(await file.text());
    if (!res.ok) {
      setStatus(res.error);
      return;
    }
    for (const node of res.bundle.nodes) {
      const cleanParams: Record<string, number | string | boolean> = {};
      for (const [k, v] of Object.entries(node.params)) {
        if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') cleanParams[k] = v;
      }
      dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId: node.type, params: cleanParams });
    }
    setStatus(locale === 'en' ? `Imported "${res.bundle.name}".` : `Preset "${res.bundle.name}" diterapkan.`);
  };

  return (
    <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-1.5 text-[11px]">
      <div className="flex items-center justify-between text-[#A1A1AA]">
        <span>{locale === 'en' ? 'Shareable Preset JSON' : 'Preset JSON Tervalidasi'}</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={handleExport} className="h-7 rounded border border-white/12 bg-[#0E0E11] hover:bg-[#2B2B33] text-white font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Download className="w-3 h-3 text-[#00D4DA]" aria-hidden="true" /><span>Export JSON</span>
        </button>
        <button type="button" onClick={() => inputRef.current?.click()} className="h-7 rounded border border-[#00D4DA]/40 bg-[#0E0E11] hover:bg-[#2B2B33] text-[#00D4DA] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Upload className="w-3 h-3" aria-hidden="true" /><span>Import JSON</span>
        </button>
      </div>
      <input ref={inputRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImport(f); e.target.value = ''; }} />
      {status && <p className="text-[10px] text-[#00D4DA] break-words">{status}</p>}
    </div>
  );
}
