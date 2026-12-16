// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { asLen, secondsToTicks, ticksToSeconds } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatLocale, ExcatMessages } from '@/lib/excat/i18n/index';
import { VOICE_CHANGER_PRESETS } from '@/lib/excat/media/sfx-library';
import { VOICE_FX_PRO_CATALOG } from '@/lib/excat/media/voice-fx-presets-pro';
import { EXCAT_BTN_ACCENT_SOFT, EXCAT_FOCUS_RING } from '../ui/button-styles';

interface InspectorAudioTabProps {
  readonly clip: ClipItem;
  readonly dispatcher: ExcatDispatcher;
  readonly locale: ExcatLocale;
  readonly t: ExcatMessages;
  readonly onIsolateVoice?: () => void;
}

export function InspectorAudioTab({ clip, dispatcher, locale, t, onIsolateVoice }: InspectorAudioTabProps) {
  const fadeInSec = ticksToSeconds(clip.fadeIn);
  const fadeOutSec = ticksToSeconds(clip.fadeOut);
  const cleanupFx = clip.effects.find((fx) => fx.effectId === 'audio:voice-cleanup' && fx.enabled);
  const duckFx = clip.effects.find((fx) => fx.effectId === 'audio:auto-duck' && fx.enabled);
  const voiceFx = clip.effects.find((fx) => fx.effectId === 'audio:voice-fx');
  const voiceMode = String(voiceFx?.params.mode ?? 'none');

  const toggleEffect = (effectId: string) => {
    const existing = clip.effects.find((fx) => fx.effectId === effectId);
    if (existing) dispatcher.dispatch({ op: 'effectRemove', clipId: clip.id, fxId: existing.id });
    else dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId, params: {} });
  };

  const setVoiceMode = (mode: string) => {
    if (voiceFx) dispatcher.dispatch({ op: 'effectUpdate', clipId: clip.id, fxId: voiceFx.id, params: { mode } });
    else dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId: 'audio:voice-fx', params: { mode } });
  };

  return (
    <div className="space-y-2.5">
      <div className="p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-2">
        <div className="flex justify-between text-[11px]">
          <span>{t.inspector.volumeLabel}</span>
          <span className="font-mono text-[#00D4DA]">{Math.round(clip.volume * 100)}%</span>
        </div>
        <input type="range" min={0} max={2} step={0.05} value={clip.volume} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, volume: Number(e.target.value) }, { coalesceKey: `vol_${clip.id}` })} className="w-full accent-[#00D4DA]" />

        <div className="flex justify-between text-[11px]">
          <span>Fade In (s)</span>
          <span className="font-mono text-[#00D4DA]">{fadeInSec.toFixed(2)}s</span>
        </div>
        <input type="range" min={0} max={4} step={0.05} value={fadeInSec} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, fadeIn: asLen(secondsToTicks(Number(e.target.value))) }, { coalesceKey: `fi_${clip.id}` })} className="w-full accent-[#00D4DA]" />

        <div className="flex justify-between text-[11px]">
          <span>Panning (L / R)</span>
          <span className="font-mono text-[#00D4DA]">{Math.round((clip.pan ?? 0) * 100)}%</span>
        </div>
        <input type="range" min={-1} max={1} step={0.05} value={clip.pan ?? 0} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, pan: Number(e.target.value) }, { coalesceKey: `pan_${clip.id}` })} className="w-full accent-[#00D4DA]" />

        <div className="flex justify-between text-[11px]">
          <span>Fade Out (s)</span>
          <span className="font-mono text-[#00D4DA]">{fadeOutSec.toFixed(2)}s</span>
        </div>
        <input type="range" min={0} max={4} step={0.05} value={fadeOutSec} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, fadeOut: asLen(secondsToTicks(Number(e.target.value))) }, { coalesceKey: `fo_${clip.id}` })} className="w-full accent-[#00D4DA]" />
      </div>

      <div className="p-2.5 rounded-lg bg-[#202026] border border-white/8 space-y-2">
        <label className="flex items-center justify-between text-[11px] font-medium cursor-pointer">
          <span>{locale === 'en' ? 'Voice Cleanup (80Hz HPF)' : 'Bersihkan Suara (80Hz HPF)'}</span>
          <input type="checkbox" checked={Boolean(cleanupFx)} onChange={() => toggleEffect('audio:voice-cleanup')} className="accent-[#00D4DA]" />
        </label>
        <label className="flex items-center justify-between text-[11px] font-medium cursor-pointer">
          <span>{locale === 'en' ? 'Auto-Duck BGM Under Speech' : 'Auto-Duck Musik di Bawah Suara'}</span>
          <input type="checkbox" checked={Boolean(duckFx)} onChange={() => toggleEffect('audio:auto-duck')} className="accent-[#00D4DA]" />
        </label>

        <label className="flex items-center justify-between text-[11px] font-medium cursor-pointer">
          <span>{locale === 'en' ? 'Normalize -14 LUFS' : 'Normalisasi -14 LUFS'}</span>
          <input type="checkbox" checked={clip.cachedLufsGainDb !== undefined && clip.cachedLufsGainDb !== null} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, cachedLufsGainDb: e.target.checked ? -2.0 : null })} className="accent-[#00D4DA]" />
        </label>
        <label className="flex items-center justify-between text-[11px] font-medium cursor-pointer">
          <span>{locale === 'en' ? 'Loop SFX / Ambience' : 'Ulang Otomatis (Loop)'}</span>
          <input type="checkbox" checked={Boolean(clip.loop)} onChange={(e) => dispatcher.dispatch({ op: 'clipSetAudio', clipId: clip.id, loop: e.target.checked })} className="accent-[#00D4DA]" />
        </label>

        <label className="block space-y-1 text-[11px]">
          <span className="text-[#A1A1AA]">{locale === 'en' ? 'Voice Effects' : 'Efek Suara Vokal'}</span>
          <select value={voiceMode} onChange={(e) => setVoiceMode(e.target.value)} className={`w-full h-7 px-2 rounded border border-white/12 bg-[#0E0E11] text-white cursor-pointer ${EXCAT_FOCUS_RING}`}>
            <optgroup label={locale === 'en' ? 'Core Voices' : 'Suara Inti'}>
              {VOICE_CHANGER_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>{locale === 'en' ? p.labelEn : p.labelId}</option>
              ))}
            </optgroup>
            <optgroup label={locale === 'en' ? 'Character, Song & Studio' : 'Karakter, Lagu & Studio'}>
              {VOICE_FX_PRO_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>{locale === 'en' ? p.labelEn : p.labelId}</option>
              ))}
            </optgroup>
          </select>
        </label>

        {onIsolateVoice && (
          <button type="button" onClick={onIsolateVoice} className={`w-full h-7 rounded font-semibold ${EXCAT_BTN_ACCENT_SOFT}`}>
            {locale === 'en' ? 'Isolate Vocals' : 'Pisahkan Vokal AI'}
          </button>
        )}
      </div>
    </div>
  );
}
