// SPDX-License-Identifier: MIT

import { isolateVocalPcm } from '../ai/voice-isolation';
import type { AudioClipRenderSpec } from './audio-graph';
import { dbToLinearGain } from './audio-loudness';
import { sampleSpeedCurvePcm } from './audio-speed-map';
import { pitchShiftPcm, timeStretchPcm } from './pitch-stretch';
import { applyStudioVoiceChainOffline, computeAutoDuckGain, resolveVoiceProfile, type SpeechTimeRange } from './voice-fx-presets';

function isClipUnmodified(spec: AudioClipRenderSpec, pitchSemitones: number): boolean {
  return Math.abs(spec.rate - 1) <= 1e-4
    && spec.speed?.kind !== 'curve'
    && !spec.reversed
    && !spec.voiceIsolation
    && !spec.voiceCleanup
    && (!spec.voiceEffectRaw || spec.voiceEffectRaw === 'none')
    && !pitchSemitones;
}

function buildProcessedClipPcm(spec: AudioClipRenderSpec, src: Float32Array, sampleRate: number): Float32Array {
  const srcStartIdx = Math.max(0, Math.floor(spec.sourceInSec * sampleRate));
  const prof = resolveVoiceProfile(spec.voiceEffectRaw);
  let stretched: Float32Array;
  if (spec.speed && spec.speed.kind === 'curve') {
    stretched = sampleSpeedCurvePcm(src, srcStartIdx, spec.speed, spec.durationSec, sampleRate, Boolean(spec.reversed));
  } else {
    const consumedSamples = Math.max(1, Math.round(spec.durationSec * spec.rate * sampleRate));
    const slice = src.slice(srcStartIdx, Math.min(src.length, srcStartIdx + consumedSamples));
    if (slice.length === 0) return new Float32Array(0);
    stretched = Math.abs(spec.rate - 1) > 1e-4 ? timeStretchPcm(slice, spec.rate, sampleRate) : slice;
  }
  if (prof.pitchSemitones) stretched = pitchShiftPcm(stretched, prof.pitchSemitones, sampleRate);
  if (spec.voiceIsolation) stretched = isolateVocalPcm(stretched, sampleRate, spec.voiceIsolation);
  return applyStudioVoiceChainOffline(stretched, sampleRate, spec.voiceEffectRaw, spec.voiceCleanup);
}

/** Mixes a bounded timeline window [rangeStartSec, rangeStartSec + rangeDurSec) to stereo without allocating full-timeline buffers. */
export function mixAudioRange(
  specs: readonly AudioClipRenderSpec[],
  pcmByMediaId: Readonly<Record<string, Float32Array>>,
  rangeStartSec: number,
  rangeDurSec: number,
  totalDurationSec: number,
  sampleRate = 48_000,
  clipCache?: Map<string, Float32Array>
): { readonly left: Float32Array; readonly right: Float32Array; readonly peakLinear: number; readonly peakDb: number } {
  const totalSamples = Math.max(1, Math.round(Math.max(0.01, totalDurationSec) * sampleRate));
  const startSample = Math.max(0, Math.min(totalSamples, Math.round(Math.max(0, rangeStartSec) * sampleRate)));
  const endSample = Math.max(startSample, Math.min(totalSamples, Math.round((Math.max(0, rangeStartSec) + Math.max(0.01, rangeDurSec)) * sampleRate)));
  const blockSamples = Math.max(1, endSample - startSample);
  const left = new Float32Array(blockSamples);
  const right = new Float32Array(blockSamples);
  const speechRanges: SpeechTimeRange[] = specs
    .filter((s) => !s.autoDuck)
    .map((s) => ({ startSec: s.startSec, endSec: s.startSec + s.durationSec }));

  for (const spec of specs) {
    const src = pcmByMediaId[spec.mediaId];
    if (!src || src.length === 0) continue;
    const outStartIdx = Math.max(0, Math.floor(spec.startSec * sampleRate));
    const drySamples = Math.round(spec.durationSec * sampleRate);
    const tailMargin = spec.voiceEffectRaw !== 'none' ? sampleRate * 8 : 0;
    if (outStartIdx >= endSample || outStartIdx + drySamples + tailMargin <= startSample) {
      if (clipCache && outStartIdx + drySamples + tailMargin <= startSample) clipCache.delete(spec.clipId);
      continue;
    }

    const prof = resolveVoiceProfile(spec.voiceEffectRaw);
    const directRead = isClipUnmodified(spec, prof.pitchSemitones ?? 0);
    const srcStartIdx = Math.max(0, Math.floor(spec.sourceInSec * sampleRate));
    let stretched: Float32Array | null = null;
    if (!directRead) {
      stretched = clipCache?.get(spec.clipId) ?? null;
      if (!stretched) {
        stretched = buildProcessedClipPcm(spec, src, sampleRate);
        if (clipCache) clipCache.set(spec.clipId, stretched);
      }
      if (stretched.length === 0) continue;
    }

    const maxClipLen = directRead
      ? Math.min(drySamples, Math.max(0, src.length - srcStartIdx))
      : stretched!.length;
    const gStart = Math.max(startSample, outStartIdx);
    const gEnd = Math.min(endSample, outStartIdx + maxClipLen);
    if (gEnd <= gStart) continue;

    const fadeInSamples = Math.round(spec.fadeInSec * sampleRate);
    const fadeOutSamples = Math.round(spec.fadeOutSec * sampleRate);
    const lufsMul = dbToLinearGain(spec.cachedLufsGainDb);
    const panAngle = ((spec.pan + 1) * 0.25) * Math.PI;
    const panL = Math.cos(panAngle) * 1.4142;
    const panR = Math.sin(panAngle) * 1.4142;

    for (let g = gStart; g < gEnd; g += 1) {
      const i = g - outStartIdx;
      let gain = spec.volume * lufsMul;
      if (fadeInSamples > 0 && i < fadeInSamples) gain *= Math.sin((i / fadeInSamples) * (Math.PI * 0.5));
      if (fadeOutSamples > 0 && i < drySamples && drySamples - 1 - i < fadeOutSamples) {
        gain *= Math.sin(((drySamples - 1 - i) / fadeOutSamples) * (Math.PI * 0.5));
      }
      if (spec.autoDuck && speechRanges.length > 0) gain *= computeAutoDuckGain(spec.startSec + i / sampleRate, speechRanges);
      const rawSample = directRead ? src[srcStartIdx + i] : stretched![i];
      const s = rawSample * gain;
      const loc = g - startSample;
      left[loc] += s * panL;
      right[loc] += s * panR;
    }
  }

  let peakLinear = 0;
  for (let i = 0; i < blockSamples; i += 1) {
    left[i] = Math.tanh(left[i]);
    right[i] = Math.tanh(right[i]);
    peakLinear = Math.max(peakLinear, Math.abs(left[i]), Math.abs(right[i]));
  }
  return { left, right, peakLinear, peakDb: 20 * Math.log10(Math.max(1e-6, peakLinear)) };
}
