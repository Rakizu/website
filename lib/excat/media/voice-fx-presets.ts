// SPDX-License-Identifier: MIT

export type VoiceEffectKind =
  | 'none'
  | 'chipmunk'
  | 'deep'
  | 'robot'
  | 'telephone'
  | 'echo'
  | 'broadcast'
  | 'radio'
  | 'lofi'
  | 'megaphone'
  | 'cathedral'
  | 'vinyl';

export const VOICE_FX_PRESETS_EXT: readonly { readonly id: VoiceEffectKind; readonly labelId: string; readonly labelEn: string }[] = [
  { id: 'broadcast', labelId: 'Studio Broadcast', labelEn: 'Studio Broadcast' },
  { id: 'radio', labelId: 'Radio Walkie-Talkie', labelEn: 'Walkie-Talkie' },
  { id: 'lofi', labelId: 'Lo-Fi Hangat', labelEn: 'Warm Lo-Fi' },
  { id: 'megaphone', labelId: 'Megafon Lapangan', labelEn: 'Megaphone' },
  { id: 'cathedral', labelId: 'Reverb Katedral', labelEn: 'Cathedral Reverb' },
  { id: 'vinyl', labelId: 'Vinyl Klasik', labelEn: 'Vintage Vinyl' },
];

export function parseVoiceEffectKind(raw: string): VoiceEffectKind {
  const valid: readonly VoiceEffectKind[] = [
    'none', 'chipmunk', 'deep', 'robot', 'telephone', 'echo',
    'broadcast', 'radio', 'lofi', 'megaphone', 'cathedral', 'vinyl',
  ];
  return (valid.includes(raw as VoiceEffectKind) ? raw : 'none') as VoiceEffectKind;
}

export function processVoiceEffectSample(
  stretched: Float32Array,
  idx: number,
  sampleRate: number,
  gain: number,
  mode: VoiceEffectKind
): number {
  let s = stretched[idx] * gain;
  const echoDelay = Math.round(0.18 * sampleRate);
  const longDelay = Math.round(0.32 * sampleRate);

  if (mode === 'robot') s *= Math.sin(2 * Math.PI * 55 * (idx / sampleRate));
  else if (mode === 'telephone') s = Math.tanh(s * 2.1) * 0.7;
  else if (mode === 'echo' && idx >= echoDelay) s += stretched[idx - echoDelay] * gain * 0.42;
  else if (mode === 'broadcast') s = Math.tanh(s * 1.45) * 0.92;
  else if (mode === 'radio') s = Math.tanh(s * 2.8) * 0.65 + (((idx % 97) / 97 - 0.5) * 0.03);
  else if (mode === 'lofi') {
    const prev = idx > 0 ? stretched[idx - 1] * gain : s;
    s = (s + prev) * 0.45;
  } else if (mode === 'megaphone') s = Math.tanh(s * 3.4) * 0.78;
  else if (mode === 'cathedral') {
    const r1 = idx >= echoDelay ? stretched[idx - echoDelay] * gain * 0.36 : 0;
    const r2 = idx >= longDelay ? stretched[idx - longDelay] * gain * 0.24 : 0;
    s = s * 0.85 + r1 + r2;
  } else if (mode === 'vinyl') {
    const crackle = (Math.imul(idx + 7, 1664525) >>> 24) > 251 ? 0.06 : 0;
    s = Math.tanh(s * 1.2) * 0.88 + crackle;
  }
  return s;
}

export interface SpeechTimeRange {
  readonly startSec: number;
  readonly endSec: number;
}

export function computeAutoDuckGain(tSec: number, speechRanges: readonly SpeechTimeRange[], floorGain = 0.28): number {
  for (const r of speechRanges) {
    if (tSec >= r.startSec && tSec <= r.endSec) return floorGain;
    const margin = 0.25;
    if (tSec >= r.startSec - margin && tSec < r.startSec) {
      const u = (tSec - (r.startSec - margin)) / margin;
      return 1 - (1 - floorGain) * u;
    }
    if (tSec > r.endSec && tSec <= r.endSec + margin) {
      const u = (tSec - r.endSec) / margin;
      return floorGain + (1 - floorGain) * u;
    }
  }
  return 1;
}
