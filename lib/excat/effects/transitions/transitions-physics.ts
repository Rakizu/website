// SPDX-License-Identifier: MIT

import { mirrorUv01 } from '../../core/noise-and-curves';

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const span = Math.max(1e-5, edge1 - edge0);
  const t = Math.max(0, Math.min(1, (x - edge0) / span));
  return t * t * (3 - 2 * t);
}

/** Perceptual constant-speed Seamless Zoom scale: S_A = exp(k * (1 - E)), S_B = exp(k * (E - 1)). */
export function evalSeamlessZoomScale(easedP: number, k = 1.6, edge: 'in' | 'out' = 'in'): number {
  const e = Math.max(0, Math.min(1, Number.isFinite(easedP) ? easedP : 0.5));
  const safeK = Math.max(0.05, Math.min(4, Number.isFinite(k) ? k : 1.6));
  return edge === 'out' ? Math.exp(safeK * (1 - e)) : Math.exp(safeK * (e - 1));
}

/** Gaussian exposure flash envelope centered at cut seam p = 0.5. */
export function evalGaussianFlashEnvelope(p: number, intensityPeak = 0.85, sigma = 0.16): number {
  const d = (Number.isFinite(p) ? p : 0) - 0.5;
  const s = Math.max(0.02, sigma);
  return Math.max(0, intensityPeak) * Math.exp(-(d * d) / (2 * s * s));
}

/** Vertical shutter roll coordinate with thin dark shutter gap in [0.97, 1.0]. */
export function evalShutterRollV(v: number, easedP: number, rolls = 2): { readonly v: number; readonly blackout: boolean } {
  const shifted = v + rolls * easedP;
  const frac = shifted - Math.floor(shifted);
  return { v: frac, blackout: frac >= 0.97 };
}

/** Brown-Conrady Fisheye Spin polar distortion with Motion Tile UV mirroring. */
export function evalBrownConradyFisheye(
  u: number,
  v: number,
  p: number,
  kMax = 0.65,
  omegaRad = Math.PI
): { readonly u: number; readonly v: number } {
  const dx = u - 0.5, dy = v - 0.5;
  const r = Math.hypot(dx, dy);
  const theta = Math.atan2(dy, dx);
  const k = kMax * Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
  const rPrime = r * (1 + k * r * r);
  const tPrime = theta + omegaRad * p;
  return {
    u: mirrorUv01(0.5 + rPrime * Math.cos(tPrime)),
    v: mirrorUv01(0.5 + rPrime * Math.sin(tPrime)),
  };
}

/** Soft Luma Matte / Ink Bleed transition alpha: smoothstep(p - w, p + w, luma). */
export function evalLumaMatteAlpha(luma: number, p: number, feather = 0.12): number {
  return smoothstep(p - feather, p + feather, luma);
}

/** Central finite-difference velocity dE/dp for shutter blur intensity. */
export function evalVelocityDerivative(easeFn: (t: number) => number, p: number): number {
  const cp = Math.max(0, Math.min(1, Number.isFinite(p) ? p : 0));
  const d = 1e-3;
  const lo = Math.max(0, cp - d);
  const hi = Math.min(1, cp + d);
  const raw = (easeFn(hi) - easeFn(lo)) / Math.max(1e-5, hi - lo);
  return Number.isFinite(raw) ? Math.max(0, Math.min(8, Math.abs(raw))) : 0;
}

/** AE CC Scale Wipe: 1D directional pixel stretch along cut line s0 = easedP. */
export function evalScaleWipeUv(
  u: number,
  v: number,
  easedP: number,
  angleRad = 0,
  stretchMax = 6.0
): { readonly u: number; readonly v: number; readonly showB: boolean } {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-4) return { u, v, showB: false };
  if (e >= 1 - 1e-4) return { u, v, showB: true };
  const nx = Math.cos(angleRad), ny = Math.sin(angleRad);
  const s = (u - 0.5) * nx + (v - 0.5) * ny + 0.5;
  const s0 = 1 - e;
  if (s >= s0) return { u, v, showB: true };
  const stretch = 1 + stretchMax * Math.sin(Math.PI * e);
  const back = (1 - 1 / Math.max(1, stretch)) * Math.max(0, s0 - s);
  return {
    u: mirrorUv01(u - back * nx),
    v: mirrorUv01(v - back * ny),
    showB: false,
  };
}

/** Premiere Band Slide: alternating even/odd strip slide transition. */
export function evalBandSlideUv(
  u: number,
  v: number,
  easedP: number,
  bands = 6
): { readonly u: number; readonly v: number; readonly showB: boolean } {
  const e = Math.max(0, Math.min(1, easedP));
  const bandIdx = Math.floor(Math.max(0, Math.min(0.9999, v)) * Math.max(2, Math.round(bands)));
  const dir = bandIdx % 2 === 0 ? 1 : -1;
  const su = u + dir * e;
  const showB = su < 0 || su > 1;
  return { u: showB ? mirrorUv01(su - dir) : mirrorUv01(su), v, showB };
}

/** Deterministic hash row shear & RGB chromatic channel offset for glitch cuts. */
export function evalGlitchTearOffset(v: number, p: number, amp = 0.08): { readonly dx: number; readonly rgbShift: number } {
  const cp = Math.max(0, Math.min(1, p));
  const env = Math.sin(Math.PI * cp);
  if (env <= 1e-4) return { dx: 0, rgbShift: 0 };
  const band = Math.floor(v * 20);
  const step = Math.floor(cp * 24);
  const h = (((Math.imul(band + 17, 374761393) ^ Math.imul(step + 31, 668265263)) >>> 16) & 255) / 127.5 - 1;
  return { dx: h * amp * env, rgbShift: amp * 0.45 * env };
}
