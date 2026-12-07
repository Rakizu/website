// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { Cpu, ShieldCheck, Trash2, X } from 'lucide-react';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatAiModelsModalProps {
  readonly open: boolean;
  readonly locale: ExcatLocale;
  readonly onClose: () => void;
  readonly onClearAiCache: () => void;
}

const MODELS = [
  { id: 'whisper', name: 'Whisper Tiny/Base (Auto-Caption)', size: '~75 MB', mode: 'WebGPU / WASM' },
  { id: 'cutout', name: 'EXCat Subject Segmentation (Video Cutout)', size: 'Built-in + ONNX Ready', mode: '10fps Fractional Cache' },
  { id: 'tts', name: 'Local Neural/DSP Speech (Voiceover TTS)', size: 'Offline Ready', mode: '100% On-Device PCM' },
] as const;

export function ExcatAiModelsModal({ open, locale, onClose, onClearAiCache }: ExcatAiModelsModalProps) {
  const [cleared, setCleared] = useState(false);
  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label="AI Models" className="fixed inset-0 z-[240] bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl border border-white/12 bg-[#161619] text-[#F4F4F5] shadow-2xl overflow-hidden text-xs">
        <div className="px-4 py-3 bg-[#1B1B20] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-white">
            <Cpu className="w-4 h-4 text-[#00D4DA]" aria-hidden="true" />
            <span>{locale === 'en' ? 'Local On-Device AI Models' : 'Model AI Lokal di Perangkat'}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="w-7 h-7 rounded hover:bg-[#2B2B33] text-[#A1A1AA] hover:text-white inline-flex items-center justify-center cursor-pointer">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="p-2.5 rounded-lg bg-[#00D4DA]/10 border border-[#00D4DA]/35 flex items-start gap-2 text-[11px] text-[#00D4DA]">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{locale === 'en' ? 'Zero cloud uploads. Captions, video cutout, voice isolation, and TTS run 100% locally in your browser.' : 'Tanpa kirim ke server luar. Subtitle, cutout video, isolasi vokal, dan TTS berjalan 100% lokal di browser Anda.'}</span>
          </div>

          <div className="space-y-2">
            {MODELS.map((m) => (
              <div key={m.id} className="p-2.5 rounded-lg bg-[#202026] border border-white/10 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-white">{m.name}</div>
                  <div className="text-[10px] text-[#A1A1AA]">{m.size} · {m.mode}</div>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#34D399]/15 text-[#34D399] font-mono text-[10px]">Ready</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => { onClearAiCache(); setCleared(true); }}
            className="w-full h-8 rounded-lg border border-red-400/35 bg-[#202026] hover:bg-red-500/15 text-red-300 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{cleared ? (locale === 'en' ? 'Cache Cleared' : 'Cache Dibersihkan') : (locale === 'en' ? 'Clear Cached AI Masks & Proxies' : 'Bersihkan Cache Mask & Proxy AI')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
