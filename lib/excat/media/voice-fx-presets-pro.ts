// SPDX-License-Identifier: MIT

import type { VoiceAudioProfile } from './voice-fx-presets';

export interface VoiceProPresetDef {
  readonly id: string;
  readonly labelId: string;
  readonly labelEn: string;
  readonly tier: 'free' | 'pro';
  readonly group: 'basic' | 'character' | 'synthesis' | 'song' | 'studio';
  readonly profile: VoiceAudioProfile & {
    readonly pitchSemitones?: number;
    readonly formantShiftPct?: number;
    readonly wetDryMixPct?: number;
    readonly decaySec?: number;
    readonly targetLufs?: number;
    readonly noiseLevelPct?: number;
  };
}

export const VOICE_FX_PRO_CATALOG: readonly VoiceProPresetDef[] = [
  { id: 'mic_hog', labelId: 'Mic Hog', labelEn: 'Mic Hog', tier: 'free', group: 'basic', profile: { highpassHz: 110, lowpassHz: 6200, peakHz: 1450, peakGainDb: 5.5, peakQ: 1.2, drive: 2.1, compressor: true } },
  { id: 'high', labelId: 'Tinggi (+4 st)', labelEn: 'High Pitch', tier: 'free', group: 'basic', profile: { pitchSemitones: 4, highpassHz: 120, compressor: true } },
  { id: 'low', labelId: 'Rendah (-4 st)', labelEn: 'Low Pitch', tier: 'free', group: 'basic', profile: { pitchSemitones: -4, lowpassHz: 4600, peakHz: 150, peakGainDb: 3.5, compressor: true } },
  { id: 'tremble', labelId: 'Bergetar', labelEn: 'Tremble', tier: 'free', group: 'basic', profile: { ringModHz: 11, highpassHz: 100 } },
  { id: 'distorted', labelId: 'Distorsi', labelEn: 'Distorted', tier: 'free', group: 'basic', profile: { drive: 3.4, highpassHz: 180, lowpassHz: 4200, compressor: true } },
  { id: 'elf', labelId: 'Peri (+6 st)', labelEn: 'Elf', tier: 'free', group: 'character', profile: { pitchSemitones: 6, formantShiftPct: 35, peakHz: 2400, peakGainDb: 4, peakQ: 1.3 } },
  { id: 'trickster', labelId: 'Jahil', labelEn: 'Trickster', tier: 'free', group: 'character', profile: { pitchSemitones: 3, formantShiftPct: 22, peakHz: 1750, peakGainDb: 3.5, delaySec: 0.04, delayMix: 0.18 } },
  { id: 'giant', labelId: 'Raksasa (-7 st)', labelEn: 'Giant', tier: 'free', group: 'character', profile: { pitchSemitones: -7, formantShiftPct: -45, peakHz: 110, peakGainDb: 6, peakQ: 0.9, reverbSec: 1.6, reverbMix: 0.35 } },
  { id: 'monster', labelId: 'Monster (-9 st)', labelEn: 'Monster', tier: 'free', group: 'character', profile: { pitchSemitones: -9, formantShiftPct: -60, drive: 2.4, ringModHz: 24, reverbSec: 1.2, reverbMix: 0.25 } },
  { id: 'bestie', labelId: 'Bestie', labelEn: 'Bestie', tier: 'free', group: 'character', profile: { pitchSemitones: 2, peakHz: 3100, peakGainDb: 3.2, peakQ: 1.1, compressor: true } },
  { id: 'jessie', labelId: 'Jessie', labelEn: 'Jessie', tier: 'free', group: 'character', profile: { pitchSemitones: 1.5, formantShiftPct: 18, peakHz: 2100, peakGainDb: 3.0, compressor: true } },
  { id: 'santa', labelId: 'Santa Hangat', labelEn: 'Santa', tier: 'free', group: 'character', profile: { pitchSemitones: -3, formantShiftPct: -25, peakHz: 165, peakGainDb: 4.5, reverbSec: 0.8, reverbMix: 0.18 } },
  { id: 'squirrel', labelId: 'Tupai Kecil (+8 st)', labelEn: 'Squirrel', tier: 'free', group: 'character', profile: { pitchSemitones: 8, formantShiftPct: 50, highpassHz: 180 } },
  { id: 'deep_narrator', labelId: 'Narator Dalam (Pro)', labelEn: 'Deep Narrator (Pro)', tier: 'pro', group: 'character', profile: { pitchSemitones: -2, highpassHz: 75, lowpassHz: 11500, peakHz: 145, peakGainDb: 4.2, peakQ: 0.9, compressor: true, targetLufs: -14 } },
  { id: 'anime_voice', labelId: 'Anime (Pro)', labelEn: 'Anime Voice (Pro)', tier: 'pro', group: 'character', profile: { pitchSemitones: 4.5, formantShiftPct: 38, peakHz: 2900, peakGainDb: 4.0, peakQ: 1.4, compressor: true } },
  { id: 'energetic_host', labelId: 'Host Energik (Pro)', labelEn: 'Energetic Host (Pro)', tier: 'pro', group: 'character', profile: { highpassHz: 95, peakHz: 3400, peakGainDb: 4.5, peakQ: 1.0, compressor: true, targetLufs: -13 } },
  { id: 'documentary', labelId: 'Dokumenter (Pro)', labelEn: 'Documentary Voice (Pro)', tier: 'pro', group: 'character', profile: { highpassHz: 70, lowpassHz: 12000, peakHz: 175, peakGainDb: 3.5, peakQ: 0.85, compressor: true, targetLufs: -14 } },
  { id: 'auto_tune', labelId: 'Auto-Tune', labelEn: 'Auto-Tune', tier: 'free', group: 'synthesis', profile: { highpassHz: 90, peakHz: 2600, peakGainDb: 3.8, peakQ: 1.8, delaySec: 0.08, delayMix: 0.14, compressor: true } },
  { id: 'electronic', labelId: 'Elektronik', labelEn: 'Electronic', tier: 'free', group: 'synthesis', profile: { ringModHz: 64, highpassHz: 150, lowpassHz: 5200, drive: 1.7 } },
  { id: 'harmony', labelId: 'Harmoni', labelEn: 'Harmony', tier: 'free', group: 'synthesis', profile: { delaySec: 0.024, delayMix: 0.45, reverbSec: 0.9, reverbMix: 0.25 } },
  { id: 'chorus', labelId: 'Paduan Suara', labelEn: 'Chorus', tier: 'free', group: 'synthesis', profile: { delaySec: 0.018, delayMix: 0.48, peakHz: 1800, peakGainDb: 2.0, compressor: true } },
  { id: 'reverb', labelId: 'Reverb Standar', labelEn: 'Reverb', tier: 'free', group: 'synthesis', profile: { highpassHz: 85, reverbSec: 1.8, reverbMix: 0.35, decaySec: 1.8, wetDryMixPct: 35 } },
  { id: 'hall', labelId: 'Aula Konser', labelEn: 'Concert Hall', tier: 'free', group: 'synthesis', profile: { highpassHz: 80, delaySec: 0.09, delayMix: 0.25, reverbSec: 2.6, reverbMix: 0.44, decaySec: 2.6, wetDryMixPct: 44 } },
  { id: 'room', labelId: 'Ruang Studio', labelEn: 'Studio Room', tier: 'free', group: 'synthesis', profile: { highpassHz: 80, reverbSec: 0.65, reverbMix: 0.22, decaySec: 0.65, wetDryMixPct: 22 } },
  { id: 'rnb', labelId: 'R&B Vocal', labelEn: 'R&B Vocal', tier: 'free', group: 'song', profile: { delaySec: 0.11, delayMix: 0.2, reverbSec: 1.4, reverbMix: 0.28, compressor: true } },
  { id: 'hiphop', labelId: 'Hip-Hop Vocal', labelEn: 'Hip-Hop Vocal', tier: 'free', group: 'song', profile: { highpassHz: 90, peakHz: 2200, peakGainDb: 3.8, drive: 1.25, compressor: true } },
  { id: 'folk', labelId: 'Folk Hangat', labelEn: 'Warm Folk', tier: 'free', group: 'song', profile: { highpassHz: 80, lowpassHz: 9500, peakHz: 420, peakGainDb: 2.4, reverbSec: 0.85, reverbMix: 0.18 } },
  { id: 'jazz', labelId: 'Jazz Lounge', labelEn: 'Jazz Lounge', tier: 'free', group: 'song', profile: { highpassHz: 85, lowpassHz: 7800, reverbSec: 1.5, reverbMix: 0.32 } },
  { id: 'edm', labelId: 'EDM Drop Vocal', labelEn: 'EDM Drop Vocal', tier: 'free', group: 'song', profile: { highpassHz: 120, delaySec: 0.16, delayMix: 0.3, reverbSec: 2.0, reverbMix: 0.38, compressor: true } },
  { id: 'pop', labelId: 'Pop Studio', labelEn: 'Pop Studio', tier: 'free', group: 'song', profile: { highpassHz: 95, peakHz: 4200, peakGainDb: 3.6, reverbSec: 1.1, reverbMix: 0.24, compressor: true } },
  { id: 'trap', labelId: 'Trap Vocal (Pro)', labelEn: 'Trap Vocal (Pro)', tier: 'pro', group: 'song', profile: { highpassHz: 130, peakHz: 3200, peakGainDb: 4.5, delaySec: 0.18, delayMix: 0.32, reverbSec: 1.7, reverbMix: 0.36, compressor: true } },
  { id: 'lofi_vocal', labelId: 'Lo-Fi Vocal (Pro)', labelEn: 'Lo-Fi Vocal (Pro)', tier: 'pro', group: 'song', profile: { highpassHz: 280, lowpassHz: 2400, peakHz: 950, peakGainDb: 3.0, drive: 1.35, noiseLevelPct: 10 } },
  { id: 'synthwave', labelId: 'Synthwave (Pro)', labelEn: 'Synthwave (Pro)', tier: 'pro', group: 'song', profile: { highpassHz: 110, delaySec: 0.22, delayMix: 0.36, reverbSec: 2.4, reverbMix: 0.42, ringModHz: 18 } },
  { id: 'rock', labelId: 'Rock Punch (Pro)', labelEn: 'Rock Punch (Pro)', tier: 'pro', group: 'song', profile: { highpassHz: 120, peakHz: 2400, peakGainDb: 5.0, drive: 1.9, compressor: true } },
  { id: 'enhance_voice', labelId: 'Enhance Voice (Pro)', labelEn: 'Enhance Voice (Pro)', tier: 'pro', group: 'studio', profile: { highpassHz: 85, lowpassHz: 13500, peakHz: 2800, peakGainDb: 3.4, peakQ: 1.1, compressor: true, targetLufs: -14 } },
  { id: 'reduce_noise_pro', labelId: 'Reduce Noise Pro', labelEn: 'Reduce Noise (Pro)', tier: 'pro', group: 'studio', profile: { highpassHz: 105, lowpassHz: 8500, compressor: true } },
  { id: 'studio_reverb', labelId: 'Studio Reverb (Pro)', labelEn: 'Studio Reverb (Pro)', tier: 'pro', group: 'studio', profile: { highpassHz: 90, reverbSec: 1.25, reverbMix: 0.26, decaySec: 1.25, wetDryMixPct: 26, compressor: true } },
  { id: 'podcast_warmth', labelId: 'Podcast Warmth (Pro)', labelEn: 'Podcast Warmth (Pro)', tier: 'pro', group: 'studio', profile: { highpassHz: 75, lowpassHz: 12000, peakHz: 180, peakGainDb: 3.8, peakQ: 0.85, compressor: true, targetLufs: -14 } },
  { id: 'auto_loudness', labelId: 'Auto Loudness -14 LUFS (Pro)', labelEn: 'Auto Loudness -14 LUFS (Pro)', tier: 'pro', group: 'studio', profile: { highpassHz: 75, compressor: true, targetLufs: -14 } },
];

export function findProVoiceProfile(mode: string): VoiceProPresetDef | undefined {
  return VOICE_FX_PRO_CATALOG.find((v) => v.id === mode);
}
