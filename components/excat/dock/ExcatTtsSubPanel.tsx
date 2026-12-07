// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { buildLocalTtsWavFile, LOCAL_TTS_VOICES } from '@/lib/excat/ai/local-tts';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatTtsSubPanelProps {
  readonly locale: ExcatLocale;
  readonly onInsertAudioFile: (file: File) => void;
}

export function ExcatTtsSubPanel({ locale, onInsertAudioFile }: ExcatTtsSubPanelProps) {
  const [text, setText] = useState('');
  const [voiceId, setVoiceId] = useState(LOCAL_TTS_VOICES[0].id);

  const generateSpeech = () => {
    if (!text.trim()) return;
    onInsertAudioFile(buildLocalTtsWavFile(text, voiceId));
    setText('');
  };

  return (
    <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-1.5">
      <div className="text-[11px] font-bold text-[#00D4DA] flex items-center gap-1.5">
        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{locale === 'en' ? 'Local Text-to-Speech' : 'Text-to-Speech Lokal'}</span>
      </div>
      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={locale === 'en' ? 'Type narration script...' : 'Ketik teks narasi...'}
        className="w-full p-1.5 rounded border border-white/12 bg-[#0E0E11] text-[11px] text-white"
      />
      <div className="flex gap-1.5">
        <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)} className="flex-1 h-7 px-1.5 rounded border border-white/12 bg-[#0E0E11] text-[11px] text-white">
          {LOCAL_TTS_VOICES.map((v) => <option key={v.id} value={v.id}>{locale === 'en' ? v.labelEn : v.labelId}</option>)}
        </select>
        <button type="button" onClick={generateSpeech} disabled={!text.trim()} className="h-7 px-2.5 rounded bg-[#00D4DA] text-[#071316] font-bold disabled:opacity-40 cursor-pointer">
          {locale === 'en' ? 'Generate' : 'Buat'}
        </button>
      </div>
    </div>
  );
}
