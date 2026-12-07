// SPDX-License-Identifier: MIT

import type { ExcatCommand } from '../core/command-types';
import { asTick, secondsToTicks, type Tick } from '../core/ticks';

export interface DetectedBeat {
  readonly timeSec: number;
  readonly tick: Tick;
  readonly strength: number;
}

export function detectAudioBeats(
  pcm: Float32Array,
  sampleRate = 48_000,
  opts?: { readonly minGapSec?: number; readonly sensitivity?: number }
): DetectedBeat[] {
  if (pcm.length < 512 || sampleRate <= 0) return [];
  const hop = Math.max(128, Math.round(sampleRate / 90));
  const win = Math.min(pcm.length, hop * 2);
  const minGapSec = Math.max(0.1, opts?.minGapSec ?? 0.25);
  const thresholdMul = Math.max(1.1, 2.2 - (opts?.sensitivity ?? 0.6) * 0.9);

  const energies: number[] = [];
  for (let start = 0; start + win <= pcm.length; start += hop) {
    let sumSq = 0;
    for (let i = 0; i < win; i += 1) {
      const v = pcm[start + i];
      sumSq += v * v;
    }
    energies.push(Math.sqrt(sumSq / win));
  }
  if (energies.length < 3) return [];

  const beats: DetectedBeat[] = [];
  const halfWin = 12;
  let lastBeatTime = -Infinity;

  for (let i = 1; i < energies.length - 1; i += 1) {
    const cur = energies[i];
    if (cur <= 0.02 || cur < energies[i - 1] || cur < energies[i + 1]) continue;

    let sum = 0;
    let count = 0;
    for (let k = Math.max(0, i - halfWin); k <= Math.min(energies.length - 1, i + halfWin); k += 1) {
      sum += energies[k];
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
