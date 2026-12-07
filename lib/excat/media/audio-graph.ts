// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { timeStretchPcm } from './pitch-stretch';

export type VoiceEffectKind = 'none' | 'telephone' | 'robot' | 'chipmunk';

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
  readonly voiceEffect: VoiceEffectKind;
}

export function collectAudioClipSpecs(doc: ExcatDocument, sequenceId?: string): AudioClipRenderSpec[] {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return [];

  const specs: AudioClipRenderSpec[] = [];
  for (const clip of Object.values(seq.clips)) {
    const lane = seq.lanes[clip.laneId];
    if (!lane || lane.muted || clip.kind !== 'media' || !clip.mediaId || clip.volume <= 0) continue;
    const asset = doc.media[clip.mediaId];
    if (!asset || !asset.hasAudio) continue;

    const rate = clip.speed.kind === 'constant'
      ? clip.speed.rate
      : clip.speed.points.reduce((sum, p) => sum + p.rate, 0) / Math.max(1, clip.speed.points.length);

    const cleanupFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-cleanup');
    const voiceFx = clip.effects.find((e) => e.enabled && e.effectId === 'audio:voice-fx');
    const rawKind = String(voiceFx?.params.mode ?? 'none');
    const voiceEffect: VoiceEffectKind =
      rawKind === 'telephone' || rawKind === 'robot' || rawKind === 'chipmunk' ? rawKind : 'none';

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
      voiceEffect,
    });
  }
  return specs.sort((a, b) => a.startSec - b.startSec);
}

function applyHighPass80Hz(buf: Float32Array, sampleRate: number): void {
  const dt = 1 / Math.max(1, sampleRate);
  const rc = 1 / (2 * Math.PI * 80);
  const alpha = rc / (rc + dt);
  let prevIn = 0;
  let prevOut = 0;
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

  for (const spec of specs) {
    const src = pcmByMediaId[spec.mediaId];
    if (!src || src.length === 0) continue;

    const srcStartIdx = Math.max(0, Math.floor(spec.sourceInSec * sampleRate));
    const consumedSamples = Math.max(1, Math.round(spec.durationSec * spec.rate * sampleRate));
    const slice = src.slice(srcStartIdx, Math.min(src.length, srcStartIdx + consumedSamples));
    if (slice.length === 0) continue;

    const stretched = Math.abs(spec.rate - 1) > 1e-4 ? timeStretchPcm(slice, spec.rate, sampleRate) : slice;
    if (spec.voiceCleanup) applyHighPass80Hz(stretched, sampleRate);

    const outStartIdx = Math.max(0, Math.floor(spec.startSec * sampleRate));
    const outSamples = Math.min(stretched.length, Math.round(spec.durationSec * sampleRate), totalSamples - outStartIdx);
    const fadeInSamples = Math.round(spec.fadeInSec * sampleRate);
    const fadeOutSamples = Math.round(spec.fadeOutSec * sampleRate);

    for (let i = 0; i < outSamples; i += 1) {
      let gain = spec.volume;
      if (fadeInSamples > 0 && i < fadeInSamples) gain *= i / fadeInSamples;
      if (fadeOutSamples > 0 && outSamples - 1 - i < fadeOutSamples) {
        gain *= (outSamples - 1 - i) / fadeOutSamples;
      }
      let s = stretched[i] * gain;
      if (spec.voiceEffect === 'robot') s *= Math.sin(2 * Math.PI * 55 * (i / sampleRate));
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
  const peakDb = 20 * Math.log10(Math.max(1e-6, peakLinear));
  return { left, right, peakLinear, peakDb };
}
