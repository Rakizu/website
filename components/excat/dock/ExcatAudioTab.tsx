// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { Mic, Play, Plus, Square, Wand2 } from 'lucide-react';
import { filterCanonicalAssets, loadCanonicalAssetManifest } from '@/lib/excat/host/asset-manifest-loader';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { startMicVoiceoverRecording, type MicRecordingSession } from '@/lib/excat/media/mic-recorder';
import { loadOrganicSfxFile, previewOrganicSfx, type SfxLoadableItem } from '@/lib/excat/media/organic-sfx-loader';
import { SFX_PRO_CATALOG, type ExtendedSfxCategory } from '@/lib/excat/media/sfx/sfx-catalog-loader';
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

type SfxFilterCat = 'all' | 'impact' | ExtendedSfxCategory;
const CATS: readonly { id: SfxFilterCat; idLabel: string; enLabel: string }[] = [
  { id: 'all', idLabel: 'Semua', enLabel: 'All' },
  { id: 'transition', idLabel: 'Transisi', enLabel: 'Transition' },
  { id: 'cinematic', idLabel: 'Sinema', enLabel: 'Cinema' },
  { id: 'impact', idLabel: 'Impact', enLabel: 'Impact' },
  { id: 'comedy', idLabel: 'Komedi', enLabel: 'Comedy' },
  { id: 'musical', idLabel: 'Musik', enLabel: 'Musical' },
  { id: 'action', idLabel: 'Aksi', enLabel: 'Action' },
  { id: 'horror', idLabel: 'Horor', enLabel: 'Horror' },
  { id: 'foley', idLabel: 'Foley', enLabel: 'Foley' },
  { id: 'ambience', idLabel: 'Suasana', enLabel: 'Ambience' },
  { id: 'animal', idLabel: 'Hewan', enLabel: 'Animal' },
  { id: 'scifi', idLabel: 'Sci-Fi', enLabel: 'Sci-Fi' },
  { id: 'traffic', idLabel: 'Lalu Lintas', enLabel: 'Traffic' },
  { id: 'ui', idLabel: 'UI', enLabel: 'UI' },
];

type UiSfxEntry = SfxLoadableItem & { readonly tier?: 'free' | 'pro' };

export function ExcatAudioTab({
  locale,
  t,
  selectedClipId,
  onInsertAudioFile,
  onApplyVoiceCleanup,
  onRunBeatMarkers,
  onRunWhisperCaptions,
}: ExcatAudioTabProps) {
  const [cat, setCat] = useState<SfxFilterCat>('all');
  const [cloudSfx, setCloudSfx] = useState<readonly UiSfxEntry[]>(SFX_PRO_CATALOG);
  const [micSession, setMicSession] = useState<MicRecordingSession | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void loadCanonicalAssetManifest().then((m) => {
      if (!active) return;
      const seen = new Set(SFX_PRO_CATALOG.map((s) => s.id));
      const extra: UiSfxEntry[] = filterCanonicalAssets(m, 'sfx')
        .filter((a) => !a.legacyId || !seen.has(a.legacyId))
        .map((a) => ({
          id: a.id, category: a.subcategory, nameId: a.label, nameEn: a.label,
          durationSec: a.durationSec ?? 1.0, file: a.url, license: a.license === 'CC0-1.0' ? 'CC0-1.0' : undefined, tier: a.tier,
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
    try {
      setMicSession(await startMicVoiceoverRecording());
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Mic error');
    }
  };

  const insertSfx = async (item: SfxLoadableItem, name: string) => {
    setMicError(null);
    try { onInsertAudioFile(await loadOrganicSfxFile(item, name)); }
    catch (err) { setMicError(err instanceof Error ? err.message : 'SFX load error'); }
  };

  const items = cloudSfx.filter((s) => cat === 'all' || s.category === cat);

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
        <div className="text-[11px] font-bold text-[#E4E4E7]">{locale === 'en' ? `Sound Effects (${cloudSfx.length})` : `Efek Suara (${cloudSfx.length})`}</div>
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
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-white truncate">{label}</span>
                    {item.tier === 'pro' && <span className="px-1 rounded text-[8px] font-bold bg-[#C79A45]/20 text-[#C79A45] border border-[#C79A45]/40 shrink-0">PRO</span>}
                  </div>
                  <div className="text-[9px] font-mono text-[#A1A1AA]">{item.durationSec.toFixed(2)}s · {item.license ?? 'CC0-1.0'}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => { previewOrganicSfx(item).catch((err) => setMicError(err instanceof Error ? err.message : 'Audio error')); }} aria-label={`Play ${label}`} className="w-6 h-6 rounded bg-[#0E0E11] hover:bg-[#2B2B33] text-[#E4E4E7] inline-flex items-center justify-center cursor-pointer">
                    <Play className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => { void insertSfx(item, label); }} aria-label={`Insert ${label}`} className="w-6 h-6 rounded bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] inline-flex items-center justify-center cursor-pointer">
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
