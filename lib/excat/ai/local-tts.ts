// SPDX-License-Identifier: MIT

import { encodeStereoWav16 } from '../export/export-apart';
import { isConcatModelCachedInOpfs } from './concat-model-catalog';

export interface LocalTtsVoice {
  readonly id: string;
  readonly labelId: string;
  readonly labelEn: string;
  readonly baseHz: number;
  readonly pitch: number;
  readonly rate: number;
  readonly lang: string;
}

export const LOCAL_TTS_VOICES: readonly LocalTtsVoice[] = [
  { id: 'kokoro_indo_female', labelId: 'Rania (Wanita Hangat)', labelEn: 'Rania (Warm Female)', baseHz: 215, pitch: 1.08, rate: 1.0, lang: 'id-ID' },
  { id: 'kokoro_indo_male', labelId: 'Bima (Pria Tegas)', labelEn: 'Bima (Clear Male)', baseHz: 128, pitch: 0.9, rate: 0.98, lang: 'id-ID' },
  { id: 'kokoro_narrator', labelId: 'Narator Edukasi', labelEn: 'Educational Narrator', baseHz: 156, pitch: 0.98, rate: 0.94, lang: 'en-US' },
  { id: 'kokoro_cheerful', labelId: 'Cerita Ceria', labelEn: 'Cheerful Story', baseHz: 245, pitch: 1.18, rate: 1.06, lang: 'id-ID' },
];

export async function isKokoroNeuralReady(): Promise<boolean> {
  return isConcatModelCachedInOpfs('kokoro-82m-v1.0-model.onnx');
}

export function speakWithSystemVoice(text: string, voiceId: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text.trim()) return false;
  const preset = LOCAL_TTS_VOICES.find((v) => v.id === voiceId) ?? LOCAL_TTS_VOICES[0];
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text.trim());
  utt.lang = preset.lang;
  utt.pitch = preset.pitch;
  utt.rate = preset.rate;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find((v) => v.lang.toLowerCase().startsWith(preset.lang.slice(0, 2)));
  if (match) utt.voice = match;
  window.speechSynthesis.speak(utt);
  return true;
}

/** Formant-shaped offline PCM speech fallback when Kokoro-82M weights are not yet cached. */
export function synthesizeLocalTtsPcm(text: string, voiceId: string, sampleRate = 48_000): Float32Array {
  const voice = LOCAL_TTS_VOICES.find((v) => v.id === voiceId) ?? LOCAL_TTS_VOICES[0];
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  const totalSec = Math.max(0.6, Math.min(20, tokens.length * 0.34));
  const len = Math.round(totalSec * sampleRate);
  const out = new Float32Array(len);
  let lp = 0;

  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const syl = (t / 0.34) % 1;
    const env = Math.sin(Math.PI * Math.min(1, syl / 0.85)) * (syl < 0.85 ? 1 : 0.08);
    const wordIdx = Math.min(tokens.length - 1, Math.floor(t / 0.34));
    const code = tokens[wordIdx]?.charCodeAt(0) ?? 65;
    const f0 = voice.baseHz + (code % 7) * 5 + Math.sin(2 * Math.PI * 3.8 * t) * 6;
    const f1 = 480 + (code % 5) * 90;
    const glottal = 0.55 * Math.sin(2 * Math.PI * f0 * t) + 0.3 * Math.sin(2 * Math.PI * f1 * t);
    lp = lp * 0.78 + glottal * 0.22;
    out[i] = Math.max(-1, Math.min(1, lp * env * 0.85));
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
