// SPDX-License-Identifier: MIT

import { mirrorUv01 } from '../../core/noise-and-curves';
import { smoothstep } from './transitions-physics';

export type SdfMaskKind =
  | 'linear-angle' | 'iris-round' | 'iris-diamond' | 'cc-jaws'
  | 'camera-shutter' | 'clock' | 'heart' | 'star'
  | 'split-quad' | 'barn-doors-v' | 'doors-open' | 'doors-close' | 'blinds-h' | 'blinds-v';

/** Signed distance / mask evaluator returning [0..1] alpha revealing Clip B; strict 0 at e<=0, 1 at e>=1. */
export function evalSdfMaskAlpha(
  kind: SdfMaskKind,
  u: number,
  v: number,
  easedP: number,
  aspect = 16 / 9,
  feather = 0.06,
  angleDeg = 0,
  paramN = 6
): { readonly alpha: number; readonly dist: number; readonly thresh: number } {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-5) return { alpha: 0, dist: 1, thresh: 0 };
  if (e >= 1 - 1e-5) return { alpha: 1, dist: 0, thresh: 1 };

  const f = Math.max(0.005, Math.min(0.4, feather));
  const ax = (u - 0.5) * aspect;
  const ay = v - 0.5;
  let dist = 0;
  let maxDist = 1;

  if (kind === 'iris-round') {
    dist = Math.hypot(ax, ay);
    maxDist = Math.hypot(0.5 * aspect, 0.5);
  } else if (kind === 'iris-diamond') {
    dist = Math.abs(ax) + Math.abs(ay);
    maxDist = 0.5 * aspect + 0.5;
  } else if (kind === 'barn-doors-v' || kind === 'doors-open' || kind === 'doors-close') {
    const raw = Math.abs(kind === 'barn-doors-v' ? v - 0.5 : u - 0.5);
    dist = kind === 'doors-close' ? 0.5 - raw : raw;
    maxDist = 0.5;
  } else if (kind === 'split-quad') {
    dist = Math.min(Math.abs(u - 0.5), Math.abs(v - 0.5));
    maxDist = 0.5;
  } else if (kind === 'cc-jaws') {
    const teeth = Math.max(2, Math.round(paramN));
    const tri = 1 - 2 * Math.abs((u * teeth) - Math.floor(u * teeth) - 0.5);
    dist = Math.abs(v - 0.5) + 0.12 * tri;
    maxDist = 0.62;
  } else if (kind === 'camera-shutter') {
    const blades = Math.max(4, Math.round(paramN));
    const spin = 0.45 * e;
    let m = 0;
    for (let k = 0; k < blades; k += 1) {
      const a = (2 * Math.PI * k) / blades + spin;
      m = Math.max(m, ax * Math.cos(a) + ay * Math.sin(a));
    }
    dist = m;
    maxDist = Math.hypot(0.5 * aspect, 0.5);
  } else if (kind === 'star' || kind === 'heart') {
    const r = Math.hypot(ax, ay);
    const th = Math.atan2(ay, ax);
    const mod = kind === 'star' ? 1 - 0.28 * Math.cos(5 * th) : 1 - 0.25 * Math.sin(th);
    dist = r * Math.max(0.5, mod);
    maxDist = Math.hypot(0.5 * aspect, 0.5) * 1.1;
  } else if (kind === 'clock') {
    dist = ((Math.atan2(ax, -ay) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI);
    maxDist = 1;
  } else if (kind === 'blinds-h' || kind === 'blinds-v') {
    const strips = Math.max(3, Math.round(paramN));
    const coord = kind === 'blinds-h' ? v : u;
    dist = (coord * strips) - Math.floor(coord * strips);
    maxDist = 1;
  } else {
    const rad = (angleDeg * Math.PI) / 180;
    const nx = Math.cos(rad), ny = Math.sin(rad);
    const proj = (u - 0.5) * nx + (v - 0.5) * ny;
    const span = 0.5 * (Math.abs(nx) + Math.abs(ny));
    dist = proj + span;
    maxDist = 2 * span;
  }

  const thresh = e * (maxDist + 2 * f) - f;
  const alpha = 1 - smoothstep(thresh - f, thresh + f, dist);
  return { alpha, dist: dist / Math.max(1e-4, maxDist), thresh: e };
}

/** AE CC Light Wipe: Gaussian emission peaking exactly on the active wipe boundary. */
export function evalLightWipeEdgeGlow(normDist: number, easedP: number, p: number, glowWidth = 0.06, intensity = 0.9): number {
  const env = Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
  if (env <= 1e-4) return 0;
  const d = normDist - easedP;
  const w = Math.max(0.01, glowWidth);
  return Math.max(0, intensity) * env * Math.exp(-(d * d) / (2 * w * w));
}

/** AE Card Wipe 3D: M x N staggered 3D perspective tile flip with non-inverted back face B. */
export function evalCardWipe3DUv(
  u: number, v: number, p: number, cols = 5, rows = 4, stagger = 0.45
): { readonly face: 'A' | 'B' | 'bg'; readonly u: number; readonly v: number } {
  const cp = Math.max(0, Math.min(1, p));
  if (cp <= 1e-4) return { face: 'A', u, v };
  if (cp >= 1 - 1e-4) return { face: 'B', u, v };
  const cMax = Math.max(1, Math.round(cols)), rMax = Math.max(1, Math.round(rows));
  const ci = Math.min(cMax - 1, Math.max(0, Math.floor(u * cMax)));
  const ri = Math.min(rMax - 1, Math.max(0, Math.floor(v * rMax)));
  const diag = (ci + ri) / Math.max(1, cMax + rMax - 2);
  const localP = Math.max(0, Math.min(1, cp * (1 + stagger) - stagger * diag));
  const theta = Math.PI * (localP * localP * (3 - 2 * localP));
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  if (Math.abs(cosT) < 0.02) return { face: 'bg', u, v };

  const lx = (u * cMax - ci) * 2 - 1;
  const ly = (v * rMax - ri) * 2 - 1;
  const fCam = 2.2;
  const denom = cosT + (lx * sinT) / fCam;
  if (Math.abs(denom) < 0.05) return { face: 'bg', u, v };
  const cardX = lx / denom;
  const cardY = ly * (1 - (cardX * sinT) / fCam);
  if (Math.abs(cardX) > 1.0 || Math.abs(cardY) > 1.0) return { face: 'bg', u, v };

  const face: 'A' | 'B' = cosT >= 0 ? 'A' : 'B';
  const mappedLx = face === 'B' ? -cardX : cardX;
  return {
    face,
    u: mirrorUv01((ci + (mappedLx + 1) * 0.5) / cMax),
    v: mirrorUv01((ri + (cardY + 1) * 0.5) / rMax),
  };
}

/** AE CC Twister: row-lagged helical Y-axis twist 3D flip. */
export function evalTwister3DUv(u: number, v: number, easedP: number): { readonly face: 'A' | 'B' | 'bg'; readonly u: number; readonly v: number } {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-4) return { face: 'A', u, v };
  if (e >= 1 - 1e-4) return { face: 'B', u, v };
  const rowE = Math.max(0, Math.min(1, e * 1.6 - v * 0.6));
  const theta = Math.PI * rowE;
  const cosT = Math.cos(theta), sinT = Math.sin(theta);
  if (Math.abs(cosT) < 0.02) return { face: 'bg', u, v };
  const lx = u * 2 - 1;
  const denom = cosT + (lx * sinT) / 2.4;
  if (Math.abs(denom) < 0.05) return { face: 'bg', u, v };
  const cardX = lx / denom;
  if (Math.abs(cardX) > 1.0) return { face: 'bg', u, v };
  const face: 'A' | 'B' = cosT >= 0 ? 'A' : 'B';
  return { face, u: mirrorUv01(((face === 'B' ? -cardX : cardX) + 1) * 0.5), v };
}

/** Deterministic Voronoi / Shatter gravity shard drop revealing Clip B behind A. */
export function evalVoronoiShatter(u: number, v: number, easedP: number, cols = 5, rows = 4): { readonly showB: boolean; readonly uA: number; readonly vA: number } {
  const e = Math.max(0, Math.min(1, easedP));
  if (e <= 1e-4) return { showB: false, uA: u, vA: v };
  if (e >= 1 - 1e-4) return { showB: true, uA: u, vA: v };
  const ci = Math.floor(u * Math.max(2, cols));
  const ri = Math.floor(v * Math.max(2, rows));
  const h = (((Math.imul(ci + 11, 2654435761) ^ Math.imul(ri + 23, 2246822519)) >>> 16) & 255) / 255;
  const localDrop = Math.max(0, e * 1.4 - h * 0.4);
  if (localDrop > 0.65) return { showB: true, uA: u, vA: v };
  const shiftY = v - localDrop * localDrop * 1.1;
  if (shiftY < 0 || shiftY > 1) return { showB: true, uA: u, vA: v };
  return { showB: false, uA: mirrorUv01(u + (h - 0.5) * localDrop * 0.25), vA: shiftY };
}
