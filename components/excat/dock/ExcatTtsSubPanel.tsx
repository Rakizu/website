// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { CONCAT_PERMISSIVE_MODELS, isModelAllowed } from '@/lib/excat/ai/concat-model-catalog';
import { buildLocalTtsWavFile, isKokoroNeuralReady, LOCAL_TTS_VOICES, speakWithSystemVoice } from '@/lib/excat/ai/local-tts';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatTtsSubPanelProps {
  readonly locale: ExcatLocale;
  readonly onInsertAudioFile: (file: File) => void;
}

export function ExcatTtsSubPanel({ locale, onInsertAudioFile }: ExcatTtsSubPanelProps) {
  const [text, setText] = useState('');
  const [voiceId, setVoiceId] = useState(LOCAL_TTS_VOICES[0].id);
  const [kokoroReady, setKokoroReady] = useState(false);

  const kokoroEntry = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'kokoro-82m-v1');
  const kokoroAllowed = kokoroEntry ? isModelAllowed(kokoroEntry).allowed : true;
  useEffect(() => {
    if (!kokoroAllowed) return;
    void isKokoroNeuralReady().then(setKokoroReady).catch(() => undefined);
  }, [kokoroAllowed]);

  const generateSpeech = () => {
    if (!text.trim()) return;
    onInsertAudioFile(buildLocalTtsWavFile(text, voiceId));
    setText('');
  };

  return (
    <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-1.5">
      <div className="text-[11px] font-bold text-[#00D4DA] flex items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{locale === 'en' ? 'Local Text-to-Speech' : 'Text-to-Speech Lokal'}</span>
        </span>
        <span className="text-[9px] font-mono text-[#34D399]">{kokoroReady && kokoroAllowed ? 'Kokoro ONNX' : 'OS / Formant'}</span>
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
        <button
          type="button"
          onClick={() => speakWithSystemVoice(text, voiceId)}
          disabled={!text.trim()}
          aria-label={locale === 'en' ? 'Preview OS voice' : 'Pratinjau suara OS'}
          className="w-7 h-7 rounded border border-white/15 bg-[#0E0E11] hover:bg-[#2B2B33] text-white inline-flex items-center justify-center disabled:opacity-40 cursor-pointer"
        >
          <Play className="w-3 h-3" aria-hidden="true" />
        </button>
        <button type="button" onClick={generateSpeech} disabled={!text.trim()} className="h-7 px-2.5 rounded bg-[#00D4DA] text-[#071316] font-bold disabled:opacity-40 cursor-pointer">
          {locale === 'en' ? 'Insert' : 'Sisip'}
        </button>
      </div>
    </div>
  );
}
