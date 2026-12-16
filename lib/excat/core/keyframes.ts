// SPDX-License-Identifier: MIT

import { asLen, asTick, rescale, type Tick, type TickLen } from './ticks';
import type { ClipItem, Ease, Keyframe, SpeedSpec } from './types';

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function cubicBezier(p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t;
}

function cubicBezierDeriv(p1: number, p2: number, t: number): number {
  const mt = 1 - t;
  return 3 * mt * mt * p1 + 6 * mt * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/** Hybrid Newton-Raphson (tol 1e-6) with bisection fallback for exact Graph Editor Bezier curves. */
function solveBezier(x1: number, y1: number, x2: number, y2: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  let u = x;
  for (let i = 0; i < 6; i += 1) {
    const err = cubicBezier(x1, x2, u) - x;
    const deriv = cubicBezierDeriv(x1, x2, u);
    if (Math.abs(err) < 1e-6) return cubicBezier(y1, y2, u);
    if (Math.abs(deriv) < 1e-6) break;
    u = clamp01(u - err / deriv);
  }
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i += 1) {
    const mid = (lo + hi) * 0.5;
    if (cubicBezier(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return cubicBezier(y1, y2, (lo + hi) * 0.5);
}

export function evalEase(ease: Ease, u: number): number {
  const t = clamp01(u);
  if (ease === 'hold') return 0;
  if (ease === 'linear') return t;
  if (ease === 'ease-in') return t * t;
  if (ease === 'ease-out') return 1 - (1 - t) * (1 - t);
  if (ease === 'ease-in-out') return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  if (ease === 'ease-in-out-sine') return -(Math.cos(Math.PI * t) - 1) / 2;
  if (ease === 'ease-in-out-quad') return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  if (ease === 'ease-out-quart') return 1 - Math.pow(1 - t, 4);
  if (ease === 'ease-in-out-expo') {
    if (t === 0 || t === 1) return t;
    return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
  }
  if (ease === 'ease-in-out-back') {
    const c2 = 1.70158 * 1.525;
    return t < 0.5
      ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  }
  const [x1, y1, x2, y2] = ease.bezier;
  return solveBezier(clamp01(x1), y1, clamp01(x2), y2, t);
}

export function evaluateKeyframes(keys: readonly Keyframe[], at: number, fallback: number): number {
  if (keys.length === 0) return fallback;
  const u = clamp01(at);
  if (u <= keys[0].at) return keys[0].value;
  const last = keys[keys.length - 1];
  if (u >= last.at) return last.value;

  for (let i = 0; i < keys.length - 1; i += 1) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (u >= k0.at && u <= k1.at) {
      if (k0.ease === 'hold') return k0.value;
      const span = k1.at - k0.at;
      const localU = span > 0 ? (u - k0.at) / span : 0;
      return k0.value + (k1.value - k0.value) * evalEase(k0.ease, localU);
    }
  }
  return last.value;
}

export function sampleSpeedAt(speed: SpeedSpec, u: number): number {
  if (speed.kind === 'constant') return speed.rate;
  const pts = speed.points;
  if (pts.length === 0) return 1;
  if (u <= pts[0].at) return pts[0].rate;
  const last = pts[pts.length - 1];
  if (u >= last.at) return last.rate;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (u >= p0.at && u <= p1.at) {
      const span = p1.at - p0.at;
      const f = span > 0 ? (u - p0.at) / span : 0;
      return p0.rate + (p1.rate - p0.rate) * f;
    }
  }
  return last.rate;
}

function forwardOffsetTicks(speed: SpeedSpec, length: TickLen, tInClip: TickLen): TickLen {
  const clamped = Math.max(0, Math.min(length, tInClip));
  if (clamped === 0 || length === 0) return asLen(0);

  if (speed.kind === 'constant') {
    const scale = 1000;
    const rateScaled = Math.max(1, Math.round(speed.rate * scale));
    return asLen(rescale(clamped, rateScaled, scale));
  }

  const steps = 256;
  const uEnd = clamped / length;
  const du = uEnd / steps;
  let area = 0;
  let prevRate = sampleSpeedAt(speed, 0);
  for (let i = 1; i <= steps; i += 1) {
    const curRate = sampleSpeedAt(speed, i * du);
    area += (prevRate + curRate) * 0.5 * du;
    prevRate = curRate;
  }
  const integralScale = 1_000_000;
  const areaScaled = Math.max(0, Math.round(area * integralScale));
  return asLen(rescale(length, areaScaled, integralScale));
}

export function sourceSpan(clip: Pick<ClipItem, 'length' | 'speed' | 'freezeFrame'>): TickLen {
  if (clip.freezeFrame) return asLen(0);
  return forwardOffsetTicks(clip.speed, clip.length, clip.length);
}

export function mapTimelineToSource(
  clip: Pick<ClipItem, 'length' | 'sourceIn' | 'speed' | 'reversed' | 'freezeFrame'>,
  tInClip: TickLen
): Tick {
  if (clip.freezeFrame) return clip.sourceIn;
  const forward = forwardOffsetTicks(clip.speed, clip.length, tInClip);
  if (!clip.reversed) {
    return asTick(clip.sourceIn + forward);
  }
  const span = forwardOffsetTicks(clip.speed, clip.length, clip.length);
  return asTick(clip.sourceIn + Math.max(0, span - forward));
}
