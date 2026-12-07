// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Mic, Play, Plus, Square, Wand2 } from 'lucide-react';
import { encodeStereoWav16 } from '@/lib/excat/export/export-apart';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { startMicVoiceoverRecording, type MicRecordingSession } from '@/lib/excat/media/mic-recorder';
import { playPcmPreview } from '@/lib/excat/media/realtime-audio';
import { SFX_CATALOG, synthesizeSfxById, type SfxCategory } from '@/lib/excat/media/sfx-library';
import { ExcatTtsSubPanel } from './ExcatTtsSubPanel';

interface ExcatAudioTabProps {
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly selectedClipId: string | null;
  readonly onInsertAudioFile: (file: File) => void;
  readonly onApplyVoiceCleanup: () => void;
  readonly onRunBeatMarkers: () => void;
  readonly onRunWhisperCaptions: () => void;
}

const CATS: readonly { id: 'all' | SfxCategory; idLabel: string; enLabel: string }[] = [
  { id: 'all', idLabel: 'Semua', enLabel: 'All' },
  { id: 'transition', idLabel: 'Transisi', enLabel: 'Whoosh' },
  { id: 'ui', idLabel: 'UI', enLabel: 'UI' },
  { id: 'impact', idLabel: 'Benturan', enLabel: 'Impact' },
  { id: 'musical', idLabel: 'Musik', enLabel: 'Musical' },
  { id: 'ambience', idLabel: 'Atmosfer', enLabel: 'Ambience' },
];

export function ExcatAudioTab({
  locale,
  t,
  selectedClipId,
  onInsertAudioFile,
  onApplyVoiceCleanup,
  onRunBeatMarkers,
  onRunWhisperCaptions,
}: ExcatAudioTabProps) {
  const [cat, setCat] = useState<'all' | SfxCategory>('all');
  const [micSession, setMicSession] = useState<MicRecordingSession | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    if (!micSession) return;
    const id = window.setInterval(() => setMicLevel(micSession.getInputLevel()), 80);
    return () => window.clearInterval(id);
  }, [micSession]);

  const handleToggleMic = async () => {
    setMicError(null);
    if (micSession) {
      const file = await micSession.stop();
      setMicSession(null);
      setMicLevel(0);
      if (file) onInsertAudioFile(file);
      return;
    }
    try {
      setMicSession(await startMicVoiceoverRecording());
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Mic error');
    }
  };

  const insertSfx = (id: string, name: string) => {
    const pcm = synthesizeSfxById(id, 48_000);
    const wav = encodeStereoWav16(pcm, pcm, 48_000);
    const copy = new Uint8Array(wav.byteLength);
    copy.set(wav);
    onInsertAudioFile(new File([copy], `${name.toLowerCase().replace(/\s+/g, '-')}.wav`, { type: 'audio/wav' }));
  };

  const items = SFX_CATALOG.filter((s) => cat === 'all' || s.category === cat);

  return (
    <div className="space-y-2.5">
      <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { void handleToggleMic(); }}
            className={`flex-1 h-8 px-2.5 rounded-md font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              micSession ? 'bg-red-500 text-white' : 'bg-[#00D4DA] text-[#071316]'
            }`}
          >
            {micSession ? <Square className="w-3.5 h-3.5" aria-hidden="true" /> : <Mic className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{micSession ? (locale === 'en' ? 'Stop & Insert Voiceover' : 'Stop & Masuk Timeline') : (locale === 'en' ? 'Record Mic Voiceover' : 'Rekam Suara Mic')}</span>
          </button>
        </div>
        {micSession && (
          <div className="h-1.5 rounded bg-[#0B0B0E] overflow-hidden">
            <div className="h-full bg-[#34D399] transition-all duration-75" style={{ width: `${Math.round(micLevel * 100)}%` }} />
          </div>
        )}
        {micError && <p className="text-[10px] text-red-400">{micError}</p>}
      </div>

      <button type="button" onClick={onRunWhisperCaptions} className="w-full h-8 rounded-md bg-[#202026] hover:bg-[#2B2B33] border border-[#00D4DA]/40 text-[#00D4DA] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
        <Wand2 className="w-3.5 h-3.5" aria-hidden="true" /><span>{t.dock.whisperBtn}</span>
      </button>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={onRunBeatMarkers} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-semibold cursor-pointer">{t.dock.beatBtn}</button>
        <button type="button" disabled={!selectedClipId} onClick={onApplyVoiceCleanup} className="h-7 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] font-medium disabled:opacity-40 cursor-pointer">80Hz Cleanup</button>
      </div>

      <ExcatTtsSubPanel locale={locale} onInsertAudioFile={onInsertAudioFile} />

      <div className="pt-1 border-t border-white/10 space-y-1.5">
        <div className="text-[11px] font-bold text-[#E4E4E7]">{locale === 'en' ? `Built-in Sound Effects (${SFX_CATALOG.length})` : `Efek Suara Bawaan (${SFX_CATALOG.length})`}</div>
        <div className="flex flex-wrap gap-1">
          {CATS.map((c) => (
            <button key={c.id} type="button" onClick={() => setCat(c.id)} className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${cat === c.id ? 'bg-[#00D4DA]/20 text-[#00D4DA]' : 'bg-[#202026] text-[#A1A1AA] hover:text-white'}`}>
              {locale === 'en' ? c.enLabel : c.idLabel}
            </button>
          ))}
        </div>
        <div className="space-y-1 max-h-[240px] overflow-y-auto pr-0.5">
          {items.map((item) => {
            const label = locale === 'en' ? item.nameEn : item.nameId;
            return (
              <div key={item.id} className="px-2 py-1.5 rounded bg-[#202026] border border-white/8 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-white truncate">{label}</div>
                  <div className="text-[9px] font-mono text-[#A1A1AA]">{item.durationSec.toFixed(2)}s</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => playPcmPreview(synthesizeSfxById(item.id))} aria-label={`Play ${label}`} className="w-6 h-6 rounded bg-[#0E0E11] hover:bg-[#2B2B33] text-[#E4E4E7] inline-flex items-center justify-center cursor-pointer">
                    <Play className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => insertSfx(item.id, label)} aria-label={`Insert ${label}`} className="w-6 h-6 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] inline-flex items-center justify-center cursor-pointer">
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
