// SPDX-License-Identifier: MIT

import type { ExcatCommand } from '../core/command-types';
import { asTick, secondsToTicks, type Tick } from '../core/ticks';

export interface DetectedBeat {
  readonly timeSec: number;
  readonly tick: Tick;
  readonly strength: number;
}

function computeHannFrameSpectrum(pcm: Float32Array, start: number, n: number, bins: number): Float32Array {
  const mag = new Float32Array(bins);
  for (let k = 0; k < bins; k += 1) {
    let re = 0, im = 0;
    const w = (2 * Math.PI * (k + 1)) / n;
    for (let i = 0; i < n; i += 2) {
      const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1)));
      const s = (pcm[start + i] ?? 0) * hann;
      re += s * Math.cos(w * i);
      im -= s * Math.sin(w * i);
    }
    mag[k] = Math.hypot(re, im);
  }
  return mag;
}

/** Auto Beat Detection via Half-Wave Rectified Hann-Windowed Spectral Flux with silence guard. */
export function detectAudioBeats(
  pcm: Float32Array,
  sampleRate = 48_000,
  opts?: { readonly minGapSec?: number; readonly sensitivity?: number }
): DetectedBeat[] {
  if (pcm.length < 512 || sampleRate <= 0) return [];
  const hop = Math.max(128, Math.round(sampleRate / 90));
  const win = Math.min(pcm.length, 512);
  const minGapSec = Math.max(0.1, opts?.minGapSec ?? 0.25);
  const thresholdMul = Math.max(1.2, 2.1 - (opts?.sensitivity ?? 0.6) * 0.7);

  const flux: number[] = [];
  let prevSpec: Float32Array<ArrayBufferLike> = new Float32Array(12);
  for (let start = 0; start + win <= pcm.length; start += hop) {
    let rmsSq = 0;
    for (let j = 0; j < win; j += 4) rmsSq += pcm[start + j] * pcm[start + j];
    const isSilent = Math.sqrt(rmsSq / Math.max(1, win / 4)) < 0.008;
    const spec = isSilent ? new Float32Array(12) : computeHannFrameSpectrum(pcm, start, win, 12);
    let sf = 0;
    for (let k = 0; k < 12; k += 1) {
      const diff = spec[k] - prevSpec[k];
      if (diff > 0) sf += diff;
    }
    flux.push(sf);
    prevSpec = spec;
  }
  if (flux.length < 3) return [];

  const beats: DetectedBeat[] = [];
  const halfWin = 12;
  let lastBeatTime = -Infinity;

  for (let i = 1; i < flux.length - 1; i += 1) {
    const cur = flux[i];
    if (cur <= 0.15 || cur < flux[i - 1] || cur < flux[i + 1]) continue;

    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, i - halfWin); k <= Math.min(flux.length - 1, i + halfWin); k += 1) {
      sum += flux[k];
      count += 1;
    }
    const localAvg = sum / Math.max(1, count);
    if (cur < localAvg * thresholdMul) continue;

    const timeSec = (i * hop + win * 0.5) / sampleRate;
    if (timeSec - lastBeatTime < minGapSec) continue;

    lastBeatTime = timeSec;
    beats.push({
      timeSec,
      tick: asTick(secondsToTicks(timeSec)),
      strength: Math.min(1, cur / Math.max(0.05, localAvg * thresholdMul)),
    });
  }
  return beats;
}

export function beatsToMarkerCommands(beats: readonly DetectedBeat[]): ExcatCommand[] {
  return beats.map((beat, idx) => ({
    op: 'markerSet',
    at: beat.tick,
    label: `Beat ${idx + 1}`,
    kind: 'beat',
  }));
}
