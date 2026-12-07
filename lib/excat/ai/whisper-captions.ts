// SPDX-License-Identifier: MIT

import { asTick, secondsToTicks } from '../core/ticks';
import type { SubtitleCue } from '../host/srt-codec';

export interface TimedWord {
  readonly word: string;
  readonly startSec: number;
  readonly endSec: number;
}

export function layoutWordsIntoCaptionCues(
  words: readonly TimedWord[],
  opts?: { readonly maxCharsPerLine?: number; readonly maxDurationSec?: number }
): SubtitleCue[] {
  const maxChars = Math.max(12, opts?.maxCharsPerLine ?? 36);
  const maxDur = Math.max(0.8, opts?.maxDurationSec ?? 3.5);
  const cues: SubtitleCue[] = [];

  let groupWords: TimedWord[] = [];
  let charCount = 0;

  const flush = () => {
    if (groupWords.length === 0) return;
    const text = groupWords.map((w) => w.word.trim()).filter(Boolean).join(' ');
    const startSec = Math.max(0, groupWords[0].startSec);
    const endSec = Math.max(startSec + 0.25, groupWords[groupWords.length - 1].endSec);
    if (text) {
      cues.push({
        index: cues.length + 1,
        start: asTick(secondsToTicks(startSec)),
        end: asTick(secondsToTicks(endSec)),
        text,
      });
    }
    groupWords = [];
    charCount = 0;
  };

  for (const raw of words) {
    const token = raw.word.trim();
    if (!token) continue;
    const nextChars = charCount === 0 ? token.length : charCount + 1 + token.length;
    const curSpan = groupWords.length > 0 ? raw.endSec - groupWords[0].startSec : 0;
    if (groupWords.length > 0 && (nextChars > maxChars || curSpan > maxDur)) {
      flush();
    }
    groupWords.push({ ...raw, word: token });
    charCount = groupWords.length === 1 ? token.length : charCount + 1 + token.length;
  }
  flush();
  return cues;
}

type AsrOutput = {
  chunks?: readonly { text?: string; timestamp?: readonly [number | null, number | null] }[];
  text?: string;
};

async function detectPreferredWhisperDevice(): Promise<'webgpu' | 'wasm'> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return 'wasm';
  try {
    const adapter = await (navigator as unknown as { gpu: { requestAdapter(): Promise<unknown | null> } }).gpu.requestAdapter();
    return adapter ? 'webgpu' : 'wasm';
  } catch {
    return 'wasm';
  }
}

export async function transcribePcmWithWhisper(
  pcm16k: Float32Array,
  opts?: {
    readonly language?: string;
    readonly modelId?: string;
    readonly onProgress?: (pct: number, stage: string) => void;
  }
): Promise<TimedWord[]> {
  if (pcm16k.length === 0) return [];
  opts?.onProgress?.(10, 'Memuat model Whisper lokal...');
  const { pipeline } = await import('@huggingface/transformers');
  const device = await detectPreferredWhisperDevice();
  const modelId = opts?.modelId ?? 'onnx-community/whisper-tiny';

  const transcriber = (await pipeline('automatic-speech-recognition', modelId, {
    device,
    dtype: device === 'webgpu' ? 'fp16' : 'q8',
  })) as unknown as (audio: Float32Array, cfg: Record<string, unknown>) => Promise<AsrOutput>;

  opts?.onProgress?.(55, 'Mengenali ucapan...');
  const out = await transcriber(pcm16k, {
    return_timestamps: 'word',
    language: opts?.language ?? 'indonesian',
  });
  opts?.onProgress?.(100, 'Transkripsi selesai');

  if (!Array.isArray(out.chunks) || out.chunks.length === 0) {
    const fallbackText = typeof out.text === 'string' ? out.text.trim() : '';
    return fallbackText ? [{ word: fallbackText, startSec: 0, endSec: Math.max(1, pcm16k.length / 16_000) }] : [];
  }

  return out.chunks
    .map((chunk) => {
      const start = chunk.timestamp?.[0] ?? 0;
      const end = chunk.timestamp?.[1] ?? start + 0.5;
      return { word: String(chunk.text ?? '').trim(), startSec: start, endSec: Math.max(start + 0.1, end) };
    })
    .filter((w) => w.word.length > 0);
}
