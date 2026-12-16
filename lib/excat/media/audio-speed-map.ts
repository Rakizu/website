// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import type { Sequence, SpeedSpec } from '../core/types';
import type { AudioClipRenderSpec } from './audio-graph';
import { pitchShiftPcm } from './pitch-stretch';

export function sampleSpeedRateAt(speed: SpeedSpec, uRaw: number): number {
  if (speed.kind === 'constant') return Math.max(0.25, Math.min(4, speed.rate));
  const u = Math.max(0, Math.min(1, uRaw));
  const pts = speed.points;
  if (pts.length === 0) return 1;
  if (u <= pts[0].at) return Math.max(0.25, Math.min(4, pts[0].rate));
  const last = pts[pts.length - 1];
  if (u >= last.at) return Math.max(0.25, Math.min(4, last.rate));
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (u >= p0.at && u <= p1.at) {
      const span = p1.at - p0.at;
      const f = span > 0 ? (u - p0.at) / span : 0;
      return Math.max(0.25, Math.min(4, p0.rate + (p1.rate - p0.rate) * f));
    }
  }
  return Math.max(0.25, Math.min(4, last.rate));
}

/** Stretches audio along a time-varying speed curve using phase-aligned WSOLA grains. */
export function sampleSpeedCurvePcm(
  src: Float32Array,
  srcStartIdx: number,
  speed: SpeedSpec,
  durationSec: number,
  sampleRate = 48_000,
  reversed = false
): Float32Array {
  const outLen = Math.max(1, Math.round(Math.max(0.01, durationSec) * sampleRate));
  if (src.length < 256 || srcStartIdx >= src.length) return new Float32Array(outLen);
  const winSize = Math.min(1024, src.length);
  const hopOut = Math.max(128, Math.floor(winSize / 2));
  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);
  const win = new Float32Array(winSize);
  for (let i = 0; i < winSize; i += 1) win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));

  const hopOffsets: number[] = [0];
  let totalSpan = 0;
  for (let outPos = 0; outPos < outLen; outPos += hopOut) {
    const uMid = Math.min(1, (outPos + hopOut * 0.5) / outLen);
    totalSpan += sampleSpeedRateAt(speed, uMid) * Math.min(hopOut, outLen - outPos);
    hopOffsets.push(totalSpan);
  }

  let hopIdx = 0;
  for (let outPos = 0; outPos < outLen; outPos += hopOut) {
    const cum = hopOffsets[hopIdx] ?? 0;
    const rawIdx = reversed ? srcStartIdx + Math.max(0, totalSpan - cum - winSize) : srcStartIdx + cum;
    const nominalIn = Math.max(0, Math.min(src.length - winSize, Math.round(rawIdx)));
    let bestIn = nominalIn;
    if (outPos > 0 && norm[outPos] > 1e-3) {
      let bestScore = -Infinity;
      const minIn = Math.max(0, nominalIn - 64);
      const maxIn = Math.min(src.length - winSize, nominalIn + 64);
      for (let cand = minIn; cand <= maxIn; cand += 4) {
        let corr = 0;
        for (let k = 0; k < Math.min(128, outLen - outPos); k += 4) {
          corr += (out[outPos + k] / norm[outPos + k]) * src[cand + k];
        }
        if (corr > bestScore) { bestScore = corr; bestIn = cand; }
      }
    }
    const writeSpan = Math.min(winSize, outLen - outPos);
    for (let k = 0; k < writeSpan; k += 1) {
      const w = win[k];
      out[outPos + k] += src[bestIn + k] * w;
      norm[outPos + k] += w;
    }
    hopIdx += 1;
  }

  for (let i = 0; i < outLen; i += 1) {
    if (norm[i] > 1e-6) out[i] = Math.max(-1, Math.min(1, out[i] / norm[i]));
  }
  return out;
}

export function buildEqualPowerFadeCurve(kind: 'in' | 'out', baseGain: number, points = 16): Float32Array {
  const n = Math.max(2, points);
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const u = i / (n - 1);
    const amp = kind === 'in' ? Math.sin(u * Math.PI * 0.5) : Math.cos(u * Math.PI * 0.5);
    curve[i] = Math.max(0, baseGain * amp);
  }
  return curve;
}

export function applyRealtimeClipFades(
  gainParam: AudioParam,
  baseGain: number,
  tStart: number,
  alreadyInSec: number,
  clipDurSec: number,
  fadeInSec: number,
  fadeOutSec: number,
  shuttleAbs: number
): void {
  const safeDur = Math.max(0.01, clipDurSec);
  const scale = fadeInSec + fadeOutSec > safeDur ? safeDur / Math.max(1e-4, fadeInSec + fadeOutSec) : 1;
  const fIn = fadeInSec * scale;
  const fOut = fadeOutSec * scale;
  if (fIn > 0.005 && alreadyInSec < fIn) {
    const remIn = Math.max(0.005, (fIn - alreadyInSec) / shuttleAbs);
    const startFrac = Math.max(0, alreadyInSec / fIn);
    const full = buildEqualPowerFadeCurve('in', baseGain, 16);
    const startIdx = Math.min(full.length - 2, Math.floor(startFrac * (full.length - 1)));
    gainParam.setValueCurveAtTime(full.slice(startIdx), tStart, remIn);
  }
  if (fOut > 0.005 && alreadyInSec < safeDur) {
    const outStartClip = safeDur - fOut;
    const tOut = tStart + Math.max(0, outStartClip - alreadyInSec) / shuttleAbs;
    const remOut = Math.max(0.005, (safeDur - Math.max(outStartClip, alreadyInSec)) / shuttleAbs);
    const full = buildEqualPowerFadeCurve('out', baseGain, 16);
    const frac = alreadyInSec > outStartClip ? Math.min(0.9, (alreadyInSec - outStartClip) / fOut) : 0;
    const startIdx = Math.min(full.length - 2, Math.floor(frac * (full.length - 1)));
    gainParam.setValueCurveAtTime(full.slice(startIdx), tOut, remOut);
  }
}

export function prepareRealtimeClipPcm(
  pcm: Float32Array,
  spec: AudioClipRenderSpec,
  pitchSemitones: number,
  sampleRate = 48_000
): { readonly key: string; readonly pcm: Float32Array; readonly curveBaked: boolean } {
  const hasCurve = spec.speed?.kind === 'curve';
  const semi = Math.abs(pitchSemitones) > 0.05 ? Math.round(pitchSemitones * 10) / 10 : 0;
  if (!hasCurve && semi === 0) return { key: 'raw', pcm, curveBaked: false };
  const curveSig = hasCurve ? spec.speed!.kind === 'curve' ? spec.speed.points.map((p) => `${p.at}:${p.rate}`).join(',') : '' : '';
  const key = `p=${semi}|c=${spec.clipId}:${spec.sourceInSec.toFixed(3)}:${spec.durationSec.toFixed(3)}:${curveSig}`;
  let out = hasCurve
    ? sampleSpeedCurvePcm(pcm, Math.max(0, Math.floor(spec.sourceInSec * sampleRate)), spec.speed!, spec.durationSec, sampleRate, Boolean(spec.reversed))
    : pcm;
  if (semi !== 0) out = pitchShiftPcm(out, semi, sampleRate);
  return { key, pcm: out, curveBaked: hasCurve };
}

export function applySeamCrossfadeSpecs(seq: Sequence, specs: readonly AudioClipRenderSpec[]): AudioClipRenderSpec[] {
  const transitions = Object.values(seq.clips).filter((c) => !c.disabled && c.kind === 'transition' && c.length > 0);
  if (transitions.length === 0 || specs.length === 0) return [...specs];
  const fadeInMap = new Map<string, number>();
  const fadeOutMap = new Map<string, number>();
  for (const tr of transitions) {
    const trStart = ticksToSeconds(tr.start);
    const trEnd = trStart + ticksToSeconds(tr.length);
    for (const s of specs) {
      const sEnd = s.startSec + s.durationSec;
      if (s.startSec <= trStart + 1e-3 && sEnd > trStart + 1e-3 && sEnd <= trEnd + 0.05) {
        fadeOutMap.set(s.clipId, Math.max(fadeOutMap.get(s.clipId) ?? 0, Math.min(s.durationSec, Math.max(0, sEnd - trStart))));
      }
      if (s.startSec >= trStart - 0.05 && s.startSec < trEnd - 1e-3 && sEnd >= trEnd - 1e-3) {
        fadeInMap.set(s.clipId, Math.max(fadeInMap.get(s.clipId) ?? 0, Math.min(s.durationSec, Math.max(0, trEnd - s.startSec))));
      }
    }
  }
  return specs.map((s) => {
    const inSec = Math.max(s.fadeInSec, fadeInMap.get(s.clipId) ?? 0);
    const outSec = Math.max(s.fadeOutSec, fadeOutMap.get(s.clipId) ?? 0);
    return inSec === s.fadeInSec && outSec === s.fadeOutSec ? s : { ...s, fadeInSec: inSec, fadeOutSec: outSec };
  });
}
