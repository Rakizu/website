// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Mic, Square, Wand2 } from 'lucide-react';
import { filterCanonicalAssets, loadCanonicalAssetManifest } from '@/lib/excat/host/asset-manifest-loader';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { startMicVoiceoverRecording, type MicRecordingSession } from '@/lib/excat/media/mic-recorder';
import { loadOrganicSfxFile, type SfxLoadableItem } from '@/lib/excat/media/organic-sfx-loader';
import { SFX_PRO_CATALOG } from '@/lib/excat/media/sfx/sfx-catalog-loader';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_BTN_SECONDARY } from '../ui/button-styles';
import { ExcatSfxWaveformList } from './ExcatSfxWaveformList';
import { ExcatTtsSubPanel } from './ExcatTtsSubPanel';

interface ExcatAudioTabProps {
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly selectedClipId: string | null;
  readonly isTouchLayout?: boolean;
  readonly onInsertAudioFile: (file: File) => void;
  readonly onApplyVoiceCleanup: () => void;
  readonly onRunBeatMarkers: () => void;
  readonly onRunWhisperCaptions: () => void;
}

export function ExcatAudioTab({
  locale,
  t,
  selectedClipId,
  isTouchLayout,
  onInsertAudioFile,
  onApplyVoiceCleanup,
  onRunBeatMarkers,
  onRunWhisperCaptions,
}: ExcatAudioTabProps) {
  const [cloudSfx, setCloudSfx] = useState<readonly SfxLoadableItem[]>(SFX_PRO_CATALOG);
  const [micSession, setMicSession] = useState<MicRecordingSession | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadCanonicalAssetManifest().then((m) => {
      if (!active) return;
      const seen = new Set(SFX_PRO_CATALOG.map((s) => s.id));
      const extra: SfxLoadableItem[] = filterCanonicalAssets(m, 'sfx')
        .filter((a) => !a.legacyId || !seen.has(a.legacyId))
        .map((a) => ({
          id: a.id, category: a.subcategory, nameId: a.label, nameEn: a.label,
          durationSec: a.durationSec ?? 1.0, file: a.url, license: a.license === 'CC0-1.0' ? 'CC0-1.0' : undefined,
        }));
      setCloudSfx([...SFX_PRO_CATALOG, ...extra]);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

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
    try { setMicSession(await startMicVoiceoverRecording()); }
    catch (err) { setMicError(err instanceof Error ? err.message : 'Mic error'); }
  };

  const insertSfx = async (item: SfxLoadableItem, name: string) => {
    setMicError(null);
    try { onInsertAudioFile(await loadOrganicSfxFile(item, name)); }
    catch (err) { setMicError(err instanceof Error ? err.message : 'SFX load error'); }
  };

  return (
    <div className="space-y-2.5">
      <div className="p-2 rounded-lg bg-[#202026] border border-white/10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => { void handleToggleMic(); }}
            className={`flex-1 ${isTouchLayout ? 'h-10' : 'h-8'} px-2.5 rounded-md font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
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

      <button type="button" onClick={onRunWhisperCaptions} className={`w-full ${isTouchLayout ? 'h-9' : 'h-8'} rounded-md font-bold inline-flex items-center justify-center gap-1.5 ${EXCAT_BTN_ACCENT_SOFT}`}>
        <Wand2 className="w-3.5 h-3.5" aria-hidden="true" /><span>{t.dock.whisperBtn}</span>
      </button>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={onRunBeatMarkers} className={`${isTouchLayout ? 'h-9' : 'h-7'} rounded font-semibold ${EXCAT_BTN_SECONDARY}`}>{t.dock.beatBtn}</button>
        <button type="button" disabled={!selectedClipId} onClick={onApplyVoiceCleanup} className={`${isTouchLayout ? 'h-9' : 'h-7'} rounded font-medium ${EXCAT_BTN_SECONDARY}`}>{locale === 'en' ? 'Reduce Noise' : 'Kurangi Noise'}</button>
      </div>

      <ExcatTtsSubPanel locale={locale} onInsertAudioFile={onInsertAudioFile} />
      <ExcatSfxWaveformList items={cloudSfx} locale={locale} isTouchLayout={isTouchLayout} onInsert={insertSfx} onError={setMicError} />
    </div>
  );
}
