// SPDX-License-Identifier: MIT

import type { AudioClipRenderSpec } from './audio-graph';

const rawAudioBufferCache = new WeakMap<Float32Array, AudioBuffer>();

export function registerPrebuiltAudioBuffer(pcm: Float32Array, buffer: AudioBuffer): void {
  if (pcm.length === 0 || buffer.length === 0) return;
  rawAudioBufferCache.set(pcm, buffer);
}

export function getPrebuiltAudioBuffer(pcm: Float32Array): AudioBuffer | null {
  return rawAudioBufferCache.get(pcm) ?? null;
}

export function buildAudioBufferFromMonoPcm(ctx: AudioContext, pcm: Float32Array, sampleRate = 48_000): AudioBuffer {
  const safeLen = Math.max(1, pcm.length);
  const buf = ctx.createBuffer(1, safeLen, sampleRate);
  if (pcm.length > 0) {
    const view =
      pcm.buffer instanceof ArrayBuffer && pcm.byteOffset === 0 && pcm.byteLength === pcm.buffer.byteLength
        ? (pcm as Float32Array<ArrayBuffer>)
        : new Float32Array(pcm);
    buf.copyToChannel(view, 0);
  }
  return buf;
}

/**
 * Returns the pre-decoded AudioBuffer without reallocating/copying PCM on Play click,
 * falling back to one cached copy-free AudioBuffer build if decoded synthetically.
 */
export function getOrBuildRawAudioBuffer(ctx: AudioContext, pcm: Float32Array): AudioBuffer {
  const prebuilt = rawAudioBufferCache.get(pcm);
  if (prebuilt) return prebuilt;
  const built = buildAudioBufferFromMonoPcm(ctx, pcm, 48_000);
  rawAudioBufferCache.set(pcm, built);
  return built;
}

export function computeRealtimeAudioPrepKey(
  spec: AudioClipRenderSpec,
  pitchSemitones: number
): { readonly key: string; readonly hasCurve: boolean; readonly semi: number } {
  const hasCurve = spec.speed?.kind === 'curve';
  const semi = Math.abs(pitchSemitones) > 0.05 ? Math.round(pitchSemitones * 10) / 10 : 0;
  if (!hasCurve && semi === 0) return { key: 'raw', hasCurve: false, semi: 0 };
  const curveSig =
    hasCurve && spec.speed?.kind === 'curve'
      ? spec.speed.points.map((p) => `${p.at}:${p.rate}`).join(',')
      : '';
  const key = `p=${semi}|c=${spec.clipId}:${spec.sourceInSec.toFixed(3)}:${spec.durationSec.toFixed(3)}:${curveSig}`;
  return { key, hasCurve, semi };
}
