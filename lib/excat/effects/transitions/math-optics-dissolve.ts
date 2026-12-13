// SPDX-License-Identifier: MIT

import { mirrorUv01 } from '../../core/noise-and-curves';
import { smoothstep } from './transitions-physics';

export function srgbByteToLinear(c: number): number {
  const n = Math.max(0, Math.min(1, c / 255));
  return Math.pow(n, 2.2);
}

export function linearToSrgbByte(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return Math.round(Math.pow(c, 1 / 2.2) * 255);
}

/** Premiere Film Dissolve: linear-light gamma 2.2 optical crossfade. */
export function evalFilmDissolveLinear(
  rA: number, gA: number, bA: number,
  rB: number, gB: number, bB: number,
  easedP: number
): readonly [number, number, number] {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-5) return [rA, gA, bA];
  if (e >= 1 - 1e-5) return [rB, gB, bB];
  const lR = (1 - e) * srgbByteToLinear(rA) + e * srgbByteToLinear(rB);
  const lG = (1 - e) * srgbByteToLinear(gA) + e * srgbByteToLinear(gB);
  const lB = (1 - e) * srgbByteToLinear(bA) + e * srgbByteToLinear(bB);
  return [linearToSrgbByte(lR), linearToSrgbByte(lG), linearToSrgbByte(lB)];
}

/** Premiere Additive Dissolve: piecewise highlight buildup (A=1->0 in second half, B=0->1 in first half). */
export function evalAdditiveDissolve(
  rA: number, gA: number, bA: number,
  rB: number, gB: number, bB: number,
  p: number
): readonly [number, number, number] {
  const cp = Math.max(0, Math.min(1, p));
  const wA = Math.max(0, Math.min(1, 2 * (1 - cp)));
  const wB = Math.max(0, Math.min(1, 2 * cp));
  return [
    Math.min(255, Math.round(wA * rA + wB * rB)),
    Math.min(255, Math.round(wA * gA + wB * gB)),
    Math.min(255, Math.round(wA * bA + wB * bB)),
  ];
}

/** Premiere Non-Additive Dissolve: bright B highlights punch through first. */
export function evalNonAdditiveDissolve(
  rA: number, gA: number, bA: number,
  rB: number, gB: number, bB: number,
  easedP: number,
  feather = 0.14
): readonly [number, number, number] {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-5) return [rA, gA, bA];
  if (e >= 1 - 1e-5) return [rB, gB, bB];
  const lumaB = (0.2126 * rB + 0.7152 * gB + 0.114 * bB) / 255;
  const thr = (1 - e) * (1 + 2 * feather) - feather;
  const a = smoothstep(thr - feather, thr + feather, lumaB);
  return [
    Math.round(rA + (rB - rA) * a),
    Math.round(gA + (gB - gA) * a),
    Math.round(bA + (bB - bA) * a),
  ];
}

/** AE Optics Compensation: Brown-Conrady pincushion/barrel distortion peaking at seam. */
export function evalOpticsCompUv(
  u: number, v: number, p: number, aspect = 16 / 9, kMax = 1.4
): { readonly u: number; readonly v: number } {
  const cp = Math.max(0, Math.min(1, p));
  const dx = (u - 0.5) * aspect, dy = v - 0.5;
  const r2 = dx * dx + dy * dy;
  const k = kMax * Math.sin(Math.PI * cp);
  const scale = 1 + k * r2;
  return {
    u: mirrorUv01(0.5 + (dx * scale) / Math.max(0.1, aspect)),
    v: mirrorUv01(0.5 + dy * scale),
  };
}

/** Premiere VR Mobius Zoom: log-polar Droste spiral transform anchored cleanly at p=0 & p=1. */
export function evalMobiusZoomUv(
  u: number, v: number, p: number, aspect = 16 / 9, zoomRate = 1.4, twistRate = 1.5
): { readonly uA: number; readonly vA: number; readonly uB: number; readonly vB: number } {
  const cp = Math.max(0, Math.min(1, p));
  const dx = (u - 0.5) * aspect, dy = v - 0.5;
  const r = Math.max(1e-4, Math.hypot(dx, dy));
  const lnR = Math.log(r);
  const theta = Math.atan2(dy, dx);
  const warp = (progressOffset: number) => {
    const rP = Math.exp(lnR - zoomRate * progressOffset);
    const tP = theta + twistRate * progressOffset + 0.35 * Math.sin(Math.PI * cp) * lnR;
    return {
      u: mirrorUv01(0.5 + (rP * Math.cos(tP)) / Math.max(0.1, aspect)),
      v: mirrorUv01(0.5 + rP * Math.sin(tP)),
    };
  };
  const aUv = warp(cp);
  const bUv = warp(cp - 1);
  return { uA: aUv.u, vA: aUv.v, uB: bUv.u, vB: bUv.v };
}

/** Concentric damped ripple displacement centered on screen. */
export function evalRippleUv(
  u: number, v: number, p: number, aspect = 16 / 9, amp = 0.045, freq = 18
): { readonly u: number; readonly v: number } {
  const cp = Math.max(0, Math.min(1, p));
  const env = Math.sin(Math.PI * cp);
  if (env <= 1e-4) return { u, v };
  const dx = (u - 0.5) * aspect, dy = v - 0.5;
  const r = Math.hypot(dx, dy);
  if (r < 1e-4) return { u, v };
  const disp = amp * env * Math.sin(freq * r - 10 * cp) * Math.exp(-2.2 * r);
  return {
    u: mirrorUv01(u + (disp * (dx / r)) / Math.max(0.1, aspect)),
    v: mirrorUv01(v + disp * (dy / r)),
  };
}
