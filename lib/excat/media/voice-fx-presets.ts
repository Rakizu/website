// SPDX-License-Identifier: MIT

export type VoiceEffectKind =
  | 'none' | 'chipmunk' | 'deep' | 'robot' | 'telephone' | 'echo'
  | 'broadcast' | 'radio' | 'lofi' | 'megaphone' | 'cathedral' | 'vinyl';

export const VOICE_FX_PRESETS_EXT: readonly { readonly id: VoiceEffectKind; readonly labelId: string; readonly labelEn: string }[] = [
  { id: 'broadcast', labelId: 'Studio Siaran', labelEn: 'Broadcast' },
  { id: 'radio', labelId: 'Radio AM', labelEn: 'AM Radio' },
  { id: 'lofi', labelId: 'Lo-Fi Hangat', labelEn: 'Warm Lo-Fi' },
  { id: 'megaphone', labelId: 'Megafon', labelEn: 'Megaphone' },
  { id: 'cathedral', labelId: 'Katedral', labelEn: 'Cathedral' },
  { id: 'vinyl', labelId: 'Piringan Vinyl', labelEn: 'Vinyl Room' },
];

export interface SpeechTimeRange {
  readonly startSec: number;
  readonly endSec: number;
}

export interface VoiceAudioProfile {
  readonly highpassHz?: number;
  readonly lowpassHz?: number;
  readonly peakHz?: number;
  readonly peakGainDb?: number;
  readonly peakQ?: number;
  readonly delaySec?: number;
  readonly delayMix?: number;
  readonly reverbSec?: number;
  readonly reverbMix?: number;
  readonly ringModHz?: number;
  readonly drive?: number;
  readonly compressor?: boolean;
}

export const VOICE_AUDIO_PROFILES: Readonly<Record<VoiceEffectKind, VoiceAudioProfile>> = {
  none: {},
  chipmunk: { highpassHz: 110, compressor: true },
  deep: { lowpassHz: 4200, peakHz: 140, peakGainDb: 3.5, peakQ: 1.0, compressor: true },
  robot: { highpassHz: 180, lowpassHz: 3800, ringModHz: 48, drive: 1.8 },
  telephone: { highpassHz: 420, lowpassHz: 2800, peakHz: 1200, peakGainDb: 5.5, peakQ: 1.6, drive: 1.4 },
  echo: { highpassHz: 90, delaySec: 0.14, delayMix: 0.32, reverbSec: 1.1, reverbMix: 0.28 },
  broadcast: { highpassHz: 75, lowpassHz: 12000, peakHz: 190, peakGainDb: 3.4, peakQ: 0.9, compressor: true },
  radio: { highpassHz: 340, lowpassHz: 3000, peakHz: 1350, peakGainDb: 4.5, peakQ: 1.5, drive: 1.5 },
  lofi: { highpassHz: 220, lowpassHz: 2100, peakHz: 780, peakGainDb: 2.5, peakQ: 1.1, drive: 1.25 },
  megaphone: { highpassHz: 520, lowpassHz: 3400, peakHz: 1650, peakGainDb: 6.5, peakQ: 1.4, drive: 2.2, compressor: true },
  cathedral: { highpassHz: 75, delaySec: 0.24, delayMix: 0.42, reverbSec: 2.2, reverbMix: 0.48 },
  vinyl: { highpassHz: 260, lowpassHz: 2600, peakHz: 860, peakGainDb: 2.2, peakQ: 1.2, drive: 1.3 },
};

export function parseVoiceEffectKind(raw: string): VoiceEffectKind {
  const valid: readonly VoiceEffectKind[] = [
    'none', 'chipmunk', 'deep', 'robot', 'telephone', 'echo',
    'broadcast', 'radio', 'lofi', 'megaphone', 'cathedral', 'vinyl',
  ];
  return valid.includes(raw as VoiceEffectKind) ? (raw as VoiceEffectKind) : 'none';
}

export function computeAutoDuckGain(timeSec: number, speechRanges: readonly SpeechTimeRange[], duckedGain = 0.28): number {
  for (const r of speechRanges) {
    if (timeSec >= r.startSec - 0.12 && timeSec <= r.endSec + 0.18) return duckedGain;
  }
  return 1;
}

function applyBiquadIir(buf: Float32Array, sampleRate: number, kind: 'hp' | 'lp' | 'peak', freqHz: number, q: number, gainDb = 0): void {
  const w0 = (2 * Math.PI * Math.min(sampleRate * 0.45, Math.max(20, freqHz))) / Math.max(1000, sampleRate);
  const cosW = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * Math.max(0.25, q));
  const A = Math.pow(10, gainDb / 40);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  if (kind === 'hp') { b0 = (1 + cosW) / 2; b1 = -(1 + cosW); b2 = b0; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
  else if (kind === 'lp') { b0 = (1 - cosW) / 2; b1 = 1 - cosW; b2 = b0; a0 = 1 + alpha; a1 = -2 * cosW; a2 = 1 - alpha; }
  else { b0 = 1 + alpha * A; b1 = -2 * cosW; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cosW; a2 = 1 - alpha / A; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buf.length; i += 1) {
    const x0 = buf[i];
    const y0 = (b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0; buf[i] = y0;
  }
}

export function applyStudioVoiceChainOffline(input: Float32Array, sampleRate: number, mode: VoiceEffectKind, cleanup80Hz: boolean): Float32Array {
  const buf = new Float32Array(input);
  const prof = VOICE_AUDIO_PROFILES[mode] ?? VOICE_AUDIO_PROFILES.none;
  const hpHz = Math.max(cleanup80Hz ? 80 : 0, prof.highpassHz ?? 0);
  if (hpHz > 0) applyBiquadIir(buf, sampleRate, 'hp', hpHz, 0.707);
  if (prof.lowpassHz) applyBiquadIir(buf, sampleRate, 'lp', prof.lowpassHz, 0.707);
  if (prof.peakHz && prof.peakGainDb) applyBiquadIir(buf, sampleRate, 'peak', prof.peakHz, prof.peakQ ?? 1.0, prof.peakGainDb);
  if (prof.delaySec && prof.delayMix) {
    const d1Len = Math.max(1, Math.round(prof.delaySec * sampleRate));
    const d2Len = Math.max(1, Math.round(d1Len * 1.47));
    const copy = new Float32Array(buf);
    for (let i = 0; i < buf.length; i += 1) {
      buf[i] += ((i >= d1Len ? copy[i - d1Len] * 0.65 : 0) + (i >= d2Len ? copy[i - d2Len] * 0.35 : 0)) * prof.delayMix;
    }
  }
  for (let i = 0; i < buf.length; i += 1) {
    let x = buf[i];
    if (prof.ringModHz) x *= Math.sin((2 * Math.PI * prof.ringModHz * i) / sampleRate);
    if (prof.drive && prof.drive > 1) x = Math.tanh(x * prof.drive) / Math.tanh(prof.drive);
    buf[i] = prof.compressor ? Math.tanh(x * 1.2) : x;
  }
  return buf;
}

export function processVoiceEffectSample(stretched: Float32Array, i: number, sampleRate: number, gain: number, voiceEffect: VoiceEffectKind): number {
  let s = stretched[i] * gain;
  const prof = VOICE_AUDIO_PROFILES[voiceEffect];
  if (prof.ringModHz) s *= Math.sin((2 * Math.PI * prof.ringModHz * i) / sampleRate);
  if (prof.drive && prof.drive > 1) s = Math.tanh(s * prof.drive) / Math.tanh(prof.drive);
  if (voiceEffect === 'vinyl' && i % 97 === 0) s += 0.015 * (((i * 2654435761) & 15) / 15 - 0.5);
  return s;
}
