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
