// SPDX-License-Identifier: MIT
'use client';

import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import type { ExcatDocument, MediaAsset } from '@/lib/excat/core/types';
import { createTemplateFromDocument, instantiateTemplate, type ExcatTemplateSpec } from '@/lib/excat/host/template-bundle';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import { triggerBlobDownload } from '@/hooks/excat/session-helpers';

interface ExcatTemplateTabProps {
  readonly doc: ExcatDocument;
  readonly locale: ExcatLocale;
  readonly onApplyTemplateDoc: (name: string, nextDoc: ExcatDocument) => void;
  readonly onNotify: (msg: string) => void;
}

export function ExcatTemplateTab({ doc, locale, onApplyTemplateDoc, onNotify }: ExcatTemplateTabProps) {
  const [tplName, setTplName] = useState('EXCat Template');
  const [loadedTpl, setLoadedTpl] = useState<ExcatTemplateSpec | null>(null);
  const [bindings, setBindings] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaList = Object.values(doc.media);

  const exportTemplate = () => {
    const slotIds = mediaList.map((m) => m.id);
    const tpl = createTemplateFromDocument(tplName.trim() || 'EXCat Template', doc, slotIds);
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, `${tpl.name.toLowerCase().replace(/\s+/g, '-')}.excat-template.json`);
  };

  const loadTemplateFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as ExcatTemplateSpec;
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.placeholderMediaIds)) {
        onNotify(locale === 'en' ? 'Invalid template file' : 'Format template tidak valid');
        return;
      }
      setLoadedTpl(parsed);
      const initBind: Record<string, string> = {};
      parsed.placeholderMediaIds.forEach((slotId, idx) => {
        if (mediaList[idx]) initBind[slotId] = mediaList[idx].id;
      });
      setBindings(initBind);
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
    if (!res.ok) {
      onNotify(res.errors[0] ?? 'Missing slot binding');
      return;
    }
    onApplyTemplateDoc(loadedTpl.name, res.doc);
  };

  return (
    <div className="space-y-2.5 text-xs">
      <div className="p-2.5 rounded-lg bg-[#202026] border border-white/10 space-y-2">
        <div className="font-bold text-[#00D4DA]">{locale === 'en' ? 'Save Current as Template' : 'Simpan Proyek sebagai Template'}</div>
        <input type="text" value={tplName} onChange={(e) => setTplName(e.target.value)} className="w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white" />
        <button type="button" onClick={exportTemplate} className="w-full h-7 rounded bg-[#00D4DA] text-[#071316] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Download className="w-3.5 h-3.5" aria-hidden="true" /><span>{locale === 'en' ? 'Export .excat-template' : 'Ekspor .excat-template'}</span>
        </button>
      </div>

      <button type="button" onClick={() => fileRef.current?.click()} className="w-full h-8 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
        <Upload className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" /><span>{locale === 'en' ? 'Open .excat-template File' : 'Buka File .excat-template'}</span>
      </button>
      <input ref={fileRef} type="file" accept=".json,.excat-template" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void loadTemplateFile(f); e.target.value = ''; }} />

      {loadedTpl && (
        <div className="p-2.5 rounded-lg bg-[#202026] border border-[#00D4DA]/40 space-y-2">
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
    </div>
  );
}
