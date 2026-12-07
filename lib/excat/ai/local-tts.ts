// SPDX-License-Identifier: MIT

import { encodeStereoWav16 } from '../export/export-apart';

export interface LocalTtsVoice {
  readonly id: string;
  readonly labelId: string;
  readonly labelEn: string;
  readonly baseHz: number;
}

export const LOCAL_TTS_VOICES: readonly LocalTtsVoice[] = [
  { id: 'kokoro_indo_female', labelId: 'Rania (Wanita Hangat)', labelEn: 'Rania (Warm Female)', baseHz: 215 },
  { id: 'kokoro_indo_male', labelId: 'Bima (Pria Tegas)', labelEn: 'Bima (Clear Male)', baseHz: 128 },
  { id: 'kokoro_narrator', labelId: 'Narator Edukasi', labelEn: 'Educational Narrator', baseHz: 156 },
  { id: 'kokoro_cheerful', labelId: 'Cerita Ceria', labelEn: 'Cheerful Story', baseHz: 245 },
];

export function synthesizeLocalTtsPcm(text: string, voiceId: string, sampleRate = 48_000): Float32Array {
  const voice = LOCAL_TTS_VOICES.find((v) => v.id === voiceId) ?? LOCAL_TTS_VOICES[0];
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const totalSec = Math.max(0.6, Math.min(20, tokens.length * 0.34));
  const len = Math.round(totalSec * sampleRate);
  const out = new Float32Array(len);

  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const syllablePhase = (t / 0.34) % 1;
    const env = Math.sin(Math.PI * Math.min(1, syllablePhase / 0.85)) * (syllablePhase < 0.85 ? 1 : 0.08);
    const wordIdx = Math.min(tokens.length - 1, Math.floor(t / 0.34));
    const charBias = ((tokens[wordIdx]?.charCodeAt(0) ?? 65) % 9) * 6;
    const f0 = voice.baseHz + charBias + Math.sin(2 * Math.PI * 3.5 * t) * 8;
    const sig = 0.55 * Math.sin(2 * Math.PI * f0 * t) + 0.25 * Math.sin(2 * Math.PI * f0 * 2 * t) + 0.1 * Math.sin(2 * Math.PI * f0 * 3 * t);
    out[i] = Math.max(-1, Math.min(1, sig * env * 0.72));
  }
  return out;
}

export function buildLocalTtsWavFile(text: string, voiceId: string, sampleRate = 48_000): File {
  const pcm = synthesizeLocalTtsPcm(text, voiceId, sampleRate);
  const wav = encodeStereoWav16(pcm, pcm, sampleRate);
  const copy = new Uint8Array(wav.byteLength);
  copy.set(wav);
  return new File([copy], `tts-${voiceId}-${Date.now()}.wav`, { type: 'audio/wav' });
}
