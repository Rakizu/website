// SPDX-License-Identifier: MIT

import { AUDIO_DSP_CONSTANTS, computeSidechainDuckEnvelope } from './audio-reactive';

export const STATIC_DUCK_WORKLET_URL = '/excat-audio/worklets/sidechain-duck-processor.js';
const loadedContexts = new WeakSet<BaseAudioContext>();

/** Loads CSP-safe static AudioWorkletProcessor or falls back cleanly to GainNode curve automation. */
export async function ensureSidechainDuckWorklet(ctx: AudioContext): Promise<boolean> {
  if (!ctx.audioWorklet || typeof ctx.audioWorklet.addModule !== 'function') return false;
  if (loadedContexts.has(ctx)) return true;
  try {
    await ctx.audioWorklet.addModule(STATIC_DUCK_WORKLET_URL);
    loadedContexts.add(ctx);
    return true;
  } catch {
    return false;
  }
}

export function applyFallbackDuckingCurve(
  gainNode: GainNode,
  sidechainPcm: Float32Array,
  startAudioTime: number,
  durationSec: number,
  sampleRate = 48_000
): void {
  if (sidechainPcm.length === 0 || durationSec <= 0.02) return;
  const env = computeSidechainDuckEnvelope(
    sidechainPcm,
    sampleRate,
    AUDIO_DSP_CONSTANTS.duckThresholdDb,
    AUDIO_DSP_CONSTANTS.duckRatio,
    AUDIO_DSP_CONSTANTS.duckAttackMs,
    AUDIO_DSP_CONSTANTS.duckReleaseMs
  );
  const points = Math.max(8, Math.min(256, Math.round(durationSec * 20)));
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i += 1) {
    const idx = Math.min(env.length - 1, Math.floor((i / (points - 1)) * (env.length - 1)));
    curve[i] = env[idx];
  }
  try {
    gainNode.gain.setValueCurveAtTime(curve, startAudioTime, durationSec);
  } catch { /* ignore overlapping curve scheduling */ }
}
