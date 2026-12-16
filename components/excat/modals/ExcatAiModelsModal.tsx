// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Download, ShieldCheck, Trash2, X } from 'lucide-react';
import { CONCAT_PERMISSIVE_MODELS, fetchAndVerifyModelToOpfs, isConcatModelCachedInOpfs, isModelAllowed, type ConcatModelEntry } from '@/lib/excat/ai/concat-model-catalog';
import { getExcatMessages, type ExcatLocale } from '@/lib/excat/i18n/index';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_BTN_DANGER, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';

interface ExcatAiModelsModalProps {
  readonly open: boolean;
  readonly locale: ExcatLocale;
  readonly onClose: () => void;
  readonly onClearAiCache: () => void;
}

export function ExcatAiModelsModal({ open, locale, onClose, onClearAiCache }: ExcatAiModelsModalProps) {
  const msg = getExcatMessages(locale);
  const [cachedIds, setCachedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    if (!open) return;
    void Promise.all(CONCAT_PERMISSIVE_MODELS.map(async (m) => [m.id, m.bundledLocal || await isConcatModelCachedInOpfs(m.file)] as const))
      .then((pairs) => setCachedIds(Object.fromEntries(pairs)));
  }, [open]);

  if (!open) return null;

  const downloadModel = async (m: ConcatModelEntry) => {
    setBusyId(m.id);
    setPct(0);
    setError(null);
    try {
      await fetchAndVerifyModelToOpfs(m, setPct);
      setCachedIds((prev) => ({ ...prev, [m.id]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="AI Models" className="fixed inset-0 z-[240] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl border border-white/12 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-white">
            <Cpu className="w-4 h-4 text-[#00D4DA]" aria-hidden="true" />
            <span>{locale === 'en' ? 'Open Permissive Local AI Models (ONNX / WebGPU)' : 'Model AI Lokal Berlisensi Terbuka (ONNX / WebGPU)'}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className={`w-7 h-7 rounded hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}>
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="p-2.5 rounded-lg bg-[#00D4DA]/10 border border-[#00D4DA]/35 flex items-start gap-2 text-[11px] text-[#00D4DA]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{locale === 'en' ? 'Strictly MIT / Apache-2.0 / BSD-3-Clause models with SHA-256 verification and OPFS caching.' : 'Hanya model MIT / Apache-2.0 / BSD-3-Clause dengan verifikasi SHA-256 dan cache OPFS lokal.'}</span>
          </div>
          {error && <div className="p-2 rounded bg-red-500/15 border border-red-400/35 text-red-300 text-[11px]">{error}</div>}

          <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
            {CONCAT_PERMISSIVE_MODELS.map((m) => {
              const ready = Boolean(cachedIds[m.id]);
              const isBusy = busyId === m.id;
              const gate = isModelAllowed(m);
              return (
                <div key={m.id} className="p-2 rounded-lg bg-[#202026] border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{m.label}</div>
                    <div className="text-[10px] text-[#A1A1AA]">
                      {(m.bytes / 1_048_576).toFixed(1)} MB · {m.license} · {m.runtime}
                      {!gate.allowed && !ready && <span className="ml-1.5 text-amber-300">· {msg.modals.heavyModelBlocked}</span>}
                    </div>
                  </div>
                  {ready ? (
                    <span className="px-2 py-0.5 rounded bg-[#34D399]/15 text-[#34D399] font-mono text-[10px] inline-flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      <span>{m.bundledLocal ? 'Bundled' : 'Cached'}</span>
                    </span>
                  ) : (
                    <button type="button" disabled={Boolean(busyId) || !gate.allowed} title={!gate.allowed ? msg.modals.heavyModelBlocked : undefined} onClick={() => { void downloadModel(m); }} className={`h-7 px-2 rounded font-semibold inline-flex items-center gap-1 shrink-0 ${EXCAT_BTN_ACCENT_SOFT}`}>
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>{isBusy ? `${pct}%` : gate.allowed ? 'Fetch' : '50MB+'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" onClick={() => { onClearAiCache(); setCleared(true); }} className={`w-full h-8 rounded-lg font-semibold inline-flex items-center justify-center gap-1.5 ${EXCAT_BTN_DANGER}`}>
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{cleared ? (locale === 'en' ? 'Cache Cleared' : 'Cache Dibersihkan') : (locale === 'en' ? 'Clear Cached AI Masks & Proxies' : 'Bersihkan Cache Mask & Proxy AI')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
