// SPDX-License-Identifier: MIT

import { isolateVocalPcm } from '../ai/voice-isolation';
import { ticksToSeconds } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { timeStretchPcm } from './pitch-stretch';
import {
  computeAutoDuckGain,
  parseVoiceEffectKind,
  processVoiceEffectSample,
  type SpeechTimeRange,
  type VoiceEffectKind,
} from './voice-fx-presets';

export type { VoiceEffectKind };

export interface AudioClipRenderSpec {
  readonly clipId: string;
  readonly mediaId: string;
  readonly startSec: number;
  readonly durationSec: number;
  readonly sourceInSec: number;
  readonly volume: number;
  readonly fadeInSec: number;
  readonly fadeOutSec: number;
  readonly rate: number;
  readonly voiceCleanup: boolean;
  readonly autoDuck: boolean;
  readonly voiceIsolation?: { readonly vocalGain: number; readonly backgroundGain: number } | null;
  readonly voiceEffect: VoiceEffectKind;
}

export function collectAudioClipSpecs(doc: ExcatDocument, sequenceId?: string): AudioClipRenderSpec[] {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return [];

  const specs: AudioClipRenderSpec[] = [];
  for (const clip of Object.values(seq.clips)) {
    const lane = seq.lanes[clip.laneId];
    if (!lane || lane.muted || clip.disabled || clip.audioMuted || clip.kind !== 'media' || !clip.mediaId || clip.volume <= 0) continue;
    const asset = doc.media[clip.mediaId];
    if (!asset || !asset.hasAudio) continue;

    const rate = clip.speed.kind === 'constant'
      ? clip.speed.rate
      : clip.speed.points.reduce((sum, p) => sum + p.rate, 0) / Math.max(1, clip.speed.points.length);

    const cleanupFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-cleanup');
    const isolateFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-isolate');
    const duckFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:auto-duck');
    const voiceFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-fx');

    specs.push({
      clipId: clip.id,
      mediaId: clip.mediaId,
      startSec: ticksToSeconds(clip.start),
      durationSec: ticksToSeconds(clip.length),
      sourceInSec: ticksToSeconds(clip.sourceIn),
      volume: clip.volume,
      fadeInSec: ticksToSeconds(clip.fadeIn),
      fadeOutSec: ticksToSeconds(clip.fadeOut),
      rate,
      voiceCleanup: Boolean(cleanupFx),
      autoDuck: Boolean(duckFx),
      voiceIsolation: isolateFx
        ? { vocalGain: Number(isolateFx.params.vocalGain ?? 1), backgroundGain: Number(isolateFx.params.backgroundGain ?? 0.08) }
        : null,
      voiceEffect: parseVoiceEffectKind(String(voiceFx?.params.mode ?? 'none')),
    });
  }
  return specs.sort((a, b) => a.startSec - b.startSec);
}

function applyHighPass80Hz(buf: Float32Array, sampleRate: number): void {
  const dt = 1 / Math.max(1, sampleRate);
  const rc = 1 / (2 * Math.PI * 80);
  const alpha = rc / (rc + dt);
  let prevIn = 0, prevOut = 0;
  for (let i = 0; i < buf.length; i += 1) {
    const next = alpha * (prevOut + buf[i] - prevIn);
    prevIn = buf[i];
    prevOut = next;
    buf[i] = next;
  }
}

export function mixAudioBuffersOffline(
  specs: readonly AudioClipRenderSpec[],
  pcmByMediaId: Readonly<Record<string, Float32Array>>,
  totalDurationSec: number,
  sampleRate = 48_000
): { readonly left: Float32Array; readonly right: Float32Array; readonly peakLinear: number; readonly peakDb: number } {
  const totalSamples = Math.max(1, Math.round(Math.max(0.01, totalDurationSec) * sampleRate));
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const speechRanges: SpeechTimeRange[] = specs
    .filter((s) => !s.autoDuck)
    .map((s) => ({ startSec: s.startSec, endSec: s.startSec + s.durationSec }));

  for (const spec of specs) {
    const src = pcmByMediaId[spec.mediaId];
    if (!src || src.length === 0) continue;

    const srcStartIdx = Math.max(0, Math.floor(spec.sourceInSec * sampleRate));
    const consumedSamples = Math.max(1, Math.round(spec.durationSec * spec.rate * sampleRate));
    const slice = src.slice(srcStartIdx, Math.min(src.length, srcStartIdx + consumedSamples));
    if (slice.length === 0) continue;

    const pitchMul = spec.voiceEffect === 'chipmunk' ? 1.4 : spec.voiceEffect === 'deep' ? 0.76 : 1;
    const effRate = spec.rate * pitchMul;
    let stretched = Math.abs(effRate - 1) > 1e-4 ? timeStretchPcm(slice, effRate, sampleRate) : slice;
    if (spec.voiceIsolation) stretched = isolateVocalPcm(stretched, sampleRate, spec.voiceIsolation);
    if (spec.voiceCleanup) applyHighPass80Hz(stretched, sampleRate);

    const outStartIdx = Math.max(0, Math.floor(spec.startSec * sampleRate));
    const outSamples = Math.min(stretched.length, Math.round(spec.durationSec * sampleRate), totalSamples - outStartIdx);
    const fadeInSamples = Math.round(spec.fadeInSec * sampleRate);
    const fadeOutSamples = Math.round(spec.fadeOutSec * sampleRate);

    for (let i = 0; i < outSamples; i += 1) {
      let gain = spec.volume;
      if (fadeInSamples > 0 && i < fadeInSamples) gain *= i / fadeInSamples;
      if (fadeOutSamples > 0 && outSamples - 1 - i < fadeOutSamples) gain *= (outSamples - 1 - i) / fadeOutSamples;
      if (spec.autoDuck && speechRanges.length > 0) gain *= computeAutoDuckGain(spec.startSec + i / sampleRate, speechRanges);
      const s = processVoiceEffectSample(stretched, i, sampleRate, gain, spec.voiceEffect);
      left[outStartIdx + i] += s;
      right[outStartIdx + i] += s;
    }
  }

  let peakLinear = 0;
  for (let i = 0; i < totalSamples; i += 1) {
    left[i] = Math.tanh(left[i]);
    right[i] = Math.tanh(right[i]);
    const pk = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (pk > peakLinear) peakLinear = pk;
  }
  return { left, right, peakLinear, peakDb: 20 * Math.log10(Math.max(1e-6, peakLinear)) };
}
