// SPDX-License-Identifier: MIT

import { isolateVocalPcm } from '../ai/voice-isolation';
import { ticksToSeconds } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { dbToLinearGain } from './audio-loudness';
import { timeStretchPcm } from './pitch-stretch';
import {
  applyStudioVoiceChainOffline,
  computeAutoDuckGain,
  parseVoiceEffectKind,
  resolveVoiceProfile,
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
  readonly pan: number;
  readonly loop: boolean;
  readonly cachedLufsGainDb: number;
  readonly fadeInSec: number;
  readonly fadeOutSec: number;
  readonly rate: number;
  readonly voiceCleanup: boolean;
  readonly autoDuck: boolean;
  readonly voiceIsolation?: { readonly vocalGain: number; readonly backgroundGain: number } | null;
  readonly voiceEffect: VoiceEffectKind;
  readonly voiceEffectRaw: string;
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
    const voiceRaw = String(voiceFx?.params.mode ?? 'none');

    specs.push({
      clipId: clip.id,
      mediaId: clip.mediaId,
      startSec: ticksToSeconds(clip.start),
      durationSec: ticksToSeconds(clip.length),
      sourceInSec: ticksToSeconds(clip.sourceIn),
      volume: clip.volume,
      pan: Math.max(-1, Math.min(1, clip.pan ?? 0)),
      loop: Boolean(clip.loop),
      cachedLufsGainDb: clip.cachedLufsGainDb ?? 0,
      fadeInSec: ticksToSeconds(clip.fadeIn),
      fadeOutSec: ticksToSeconds(clip.fadeOut),
      rate,
      voiceCleanup: Boolean(cleanupFx),
      autoDuck: Boolean(duckFx),
      voiceIsolation: isolateFx
        ? { vocalGain: Number(isolateFx.params.vocalGain ?? 1), backgroundGain: Number(isolateFx.params.backgroundGain ?? 0.08) }
        : null,
      voiceEffect: parseVoiceEffectKind(voiceRaw),
      voiceEffectRaw: voiceRaw,
    });
  }
  return specs.sort((a, b) => a.startSec - b.startSec);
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

    const prof = resolveVoiceProfile(spec.voiceEffectRaw);
    const semiMul = prof.pitchSemitones ? Math.pow(2, prof.pitchSemitones / 12) : 1;
    const effRate = spec.rate * semiMul;
    let stretched = Math.abs(effRate - 1) > 1e-4 ? timeStretchPcm(slice, effRate, sampleRate) : slice;
    if (spec.voiceIsolation) stretched = isolateVocalPcm(stretched, sampleRate, spec.voiceIsolation);
    stretched = applyStudioVoiceChainOffline(stretched, sampleRate, spec.voiceEffectRaw, spec.voiceCleanup);

    const outStartIdx = Math.max(0, Math.floor(spec.startSec * sampleRate));
    const drySamples = Math.round(spec.durationSec * sampleRate);
    const outSamples = Math.min(stretched.length, totalSamples - outStartIdx);
    const fadeInSamples = Math.round(spec.fadeInSec * sampleRate);
    const fadeOutSamples = Math.round(spec.fadeOutSec * sampleRate);
    const lufsMul = dbToLinearGain(spec.cachedLufsGainDb);
    const panAngle = ((spec.pan + 1) * 0.25) * Math.PI;
    const panL = Math.cos(panAngle) * 1.4142;
    const panR = Math.sin(panAngle) * 1.4142;

    for (let i = 0; i < outSamples; i += 1) {
      let gain = spec.volume * lufsMul;
      if (fadeInSamples > 0 && i < fadeInSamples) gain *= i / fadeInSamples;
      if (fadeOutSamples > 0 && i < drySamples && drySamples - 1 - i < fadeOutSamples) gain *= (drySamples - 1 - i) / fadeOutSamples;
      if (spec.autoDuck && speechRanges.length > 0) gain *= computeAutoDuckGain(spec.startSec + i / sampleRate, speechRanges);
      const s = stretched[i] * gain;
      left[outStartIdx + i] += s * panL;
      right[outStartIdx + i] += s * panR;
    }
  }

  let peakLinear = 0;
  for (let i = 0; i < totalSamples; i += 1) {
    left[i] = Math.tanh(left[i]);
    right[i] = Math.tanh(right[i]);
    peakLinear = Math.max(peakLinear, Math.abs(left[i]), Math.abs(right[i]));
  }
  return { left, right, peakLinear, peakDb: 20 * Math.log10(Math.max(1e-6, peakLinear)) };
}
