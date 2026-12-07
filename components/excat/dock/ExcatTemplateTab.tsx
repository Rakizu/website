// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Download, Play, Upload } from 'lucide-react';
import type { ExcatDocument, MediaAsset } from '@/lib/excat/core/types';
import { buildStarterTemplateSpec, STARTER_RECIPE_LIST, type StarterTemplateCategory } from '@/lib/excat/host/starter-templates';
import { createTemplateFromDocument, instantiateTemplate, type ExcatTemplateSpec } from '@/lib/excat/host/template-bundle';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';

interface ExcatTemplateTabProps {
  readonly doc: ExcatDocument;
  readonly locale: ExcatLocale;
  readonly onApplyTemplateDoc: (name: string, nextDoc: ExcatDocument, bindings?: Record<string, string>) => void;
  readonly onNotify: (msg: string) => void;
}

const TPL_CATS: readonly { id: 'all' | StarterTemplateCategory; idLabel: string; enLabel: string }[] = [
  { id: 'all', idLabel: 'Semua', enLabel: 'All' },
  { id: 'reels', idLabel: 'Reels', enLabel: 'Reels' },
  { id: 'cinema', idLabel: 'Sinema', enLabel: 'Cinema' },
  { id: 'news', idLabel: 'Liputan', enLabel: 'News' },
  { id: 'promo', idLabel: 'Promo', enLabel: 'Promo' },
  { id: 'retro', idLabel: 'Retro', enLabel: 'Retro' },
];

export function ExcatTemplateTab({ doc, locale, onApplyTemplateDoc, onNotify }: ExcatTemplateTabProps) {
  const [tplName, setTplName] = useState('EXCat Template');
  const [cat, setCat] = useState<'all' | StarterTemplateCategory>('all');
  const [loadedTpl, setLoadedTpl] = useState<ExcatTemplateSpec | null>(null);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaList = Object.values(doc.media);

  const selectBuiltTemplate = (parsed: ExcatTemplateSpec) => {
    setLoadedTpl(parsed);
    const initBind: Record<string, string> = {};
    parsed.placeholderMediaIds.forEach((slotId, idx) => {
      if (mediaList[idx]) initBind[slotId] = mediaList[idx].id;
    });
    setBindings(initBind);
  };

  const loadStarter = (recipeId: string) => {
    selectBuiltTemplate(buildStarterTemplateSpec(recipeId));
  };

  const exportTemplate = () => {
    const tpl = createTemplateFromDocument(tplName.trim() || 'EXCat Template', doc, mediaList.map((m) => m.id));
    triggerBlobDownload(new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' }), `${tpl.name.toLowerCase().replace(/\s+/g, '-')}.excat-template.json`);
  };

  const loadTemplateFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as ExcatTemplateSpec;
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.placeholderMediaIds)) {
        onNotify(locale === 'en' ? 'Invalid template file' : 'Format template tidak valid');
        return;
      }
      selectBuiltTemplate(parsed);
    } catch {
      onNotify(locale === 'en' ? 'Failed reading template' : 'Gagal membaca berkas template');
    }
  };

  const applyTemplate = () => {
    if (!loadedTpl) return;
    const map: Record<string, MediaAsset> = {};
    for (const slotId of loadedTpl.placeholderMediaIds) {
      const mediaId = bindings[slotId];
      if (mediaId && doc.media[mediaId]) map[slotId] = doc.media[mediaId];
    }
    const res = instantiateTemplate(loadedTpl, map);
    if (!res.ok) { onNotify(res.errors[0] ?? 'Missing slot binding'); return; }
    onApplyTemplateDoc(loadedTpl.name, res.doc, bindings);
  };

  const visibleStarters = STARTER_RECIPE_LIST.filter((r) => cat === 'all' || r.category === cat);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="text-[11px] font-bold text-[#00D4DA]">{locale === 'en' ? `Starter Templates (${STARTER_RECIPE_LIST.length})` : `Galeri Template Siap Pakai (${STARTER_RECIPE_LIST.length})`}</div>
      <div className="flex flex-wrap gap-1">
        {TPL_CATS.map((c) => (
          <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${cat === c.id ? 'bg-[#00D4DA]/20 text-[#00D4DA]' : 'bg-[#202026] text-[#A1A1AA] hover:text-white'}`}>
            {locale === 'en' ? c.enLabel : c.idLabel}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-1.5 max-h-[210px] overflow-y-auto pr-0.5">
        {visibleStarters.map((r) => (
          <button key={r.id} type="button" onClick={() => loadStarter(r.id)} className="p-2 rounded-lg bg-[#202026] hover:bg-[#2B2B33] border border-white/10 hover:border-[#00D4DA]/45 text-left flex items-center justify-between gap-2 cursor-pointer">
            <div className="min-w-0">
              <div className="font-semibold text-[11px] text-white truncate">{locale === 'en' ? r.nameEn : r.nameId}</div>
              <div className="text-[9px] text-[#A1A1AA] truncate">{r.width}×{r.height} · {r.slots} slots · {locale === 'en' ? r.descEn : r.descId}</div>
            </div>
            <Play className="w-3.5 h-3.5 text-[#00D4DA] shrink-0" aria-hidden="true" />
          </button>
        ))}
      </div>

      {loadedTpl && (
        <div className="p-2.5 rounded-lg bg-[#202026] border border-[#00D4DA]/50 space-y-2">
          <div className="font-bold text-white">{loadedTpl.name} ({loadedTpl.placeholderMediaIds.length} slots)</div>
          {loadedTpl.placeholderMediaIds.map((slotId) => (
            <label key={slotId} className="block space-y-0.5 text-[11px]">
              <span className="text-[#A1A1AA] font-mono">{slotId}</span>
              <select value={bindings[slotId] ?? ''} onChange={(e) => setBindings((b) => ({ ...b, [slotId]: e.target.value }))} className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white">
                <option value="">{locale === 'en' ? 'Select local media...' : 'Pilih media lokal...'}</option>
                {mediaList.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
          ))}
          <button type="button" onClick={applyTemplate} className="w-full h-7 rounded bg-[#00D4DA] text-[#071316] font-bold cursor-pointer">
            {locale === 'en' ? 'Fill Slots & Load Template' : 'Isi Slot & Muat Template'}
          </button>
        </div>
      )}

      <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-1.5">
        <input type="text" value={tplName} onChange={(e) => setTplName(e.target.value)} className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white" />
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={exportTemplate} className="h-7 rounded bg-[#2B2B33] hover:bg-[#3A3A45] text-[#00D4DA] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
            <Download className="w-3 h-3" aria-hidden="true" /><span>{locale === 'en' ? 'Export' : 'Ekspor'}</span>
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="h-7 rounded border border-white/12 bg-[#0E0E11] hover:bg-[#2B2B33] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer">
            <Upload className="w-3 h-3 text-[#00D4DA]" aria-hidden="true" /><span>{locale === 'en' ? 'Import' : 'Buka'}</span>
          </button>
        </div>
        <input ref={fileRef} type="file" accept=".json,.excat-template" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadTemplateFile(f); e.target.value = ''; }} />
      </div>
    </div>
  );
}
