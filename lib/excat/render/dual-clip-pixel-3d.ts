// SPDX-License-Identifier: MIT

import { mirrorUv01 } from '../core/noise-and-curves';

export type SampleFn = (buf: Uint8ClampedArray, w: number, h: number, u: number, v: number) => readonly [number, number, number];

function mixRgb(a: readonly [number, number, number], b: readonly [number, number, number], t: number): readonly [number, number, number] {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}

/** gl-transitions MIT Cube 3D perspective turn with Lambertian face shading. */
export function evalCube3DPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, e: number, sample: SampleFn
): readonly [number, number, number] {
  const persp = 0.7;
  const unzoom = 0.3;
  const reflect = 0.4;
  const uz = unzoom * 2 * (0.5 - Math.abs(0.5 - e));
  const ox = -uz * (u - 0.5) + 0.5;
  const oy = -uz * (v - 0.5) + 0.5;
  const px = ox * (1 + uz) - uz * 0.5;
  const py = oy * (1 + uz) - uz * 0.5;

  const project = (x0: number, p: number) => {
    const x = x0;
    const tx = (x - p) / Math.max(1e-4, 1 - p);
    const ty = (py - 0.5) / (1 + p * persp * (tx - 0.5)) + 0.5;
    return { x: tx, y: ty };
  };

  if (e > 0.0001 && px >= e) {
    const fB = project(1 - px, 1 - e);
    const bx = 1 - fB.x;
    if (bx >= 0 && bx <= 1 && fB.y >= 0 && fB.y <= 1) {
      const c = sample(bufB, w, h, bx, fB.y);
      const shade = Math.max(0.35, 1 - (1 - e) * 0.55);
      return [Math.round(c[0] * shade), Math.round(c[1] * shade), Math.round(c[2] * shade)];
    }
  }
  const fA = project(px, e);
  if (fA.x >= 0 && fA.x <= 1 && fA.y >= 0 && fA.y <= 1) {
    const c = sample(bufA, w, h, fA.x, fA.y);
    const shade = Math.max(0.35, 1 - e * 0.55);
    return [Math.round(c[0] * shade), Math.round(c[1] * shade), Math.round(c[2] * shade)];
  }
  const ref = sample(py > 0.5 ? bufB : bufA, w, h, mirrorUv01(px), mirrorUv01(1 - py));
  return [Math.round(ref[0] * reflect * 0.25), Math.round(ref[1] * reflect * 0.25), Math.round(ref[2] * reflect * 0.25)];
}

/** Cylindrical Page Curl peel with angled fold & contact shadow. */
export function evalPageCurlPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, e: number, sample: SampleFn
): readonly [number, number, number] {
  const rad = 0.14;
  const amount = e * 1.45 - 0.15;
  const nx = 0.8, ny = 0.6;
  const proj = u * nx + v * ny;
  const d = proj - amount;
  if (d > rad) {
    const sh = Math.max(0.45, Math.min(1, (d - rad) * 4 + 0.55));
    const cB = sample(bufB, w, h, u, v);
    return [Math.round(cB[0] * sh), Math.round(cB[1] * sh), Math.round(cB[2] * sh)];
  }
  if (d > 0) {
    const theta = Math.asin(Math.max(-1, Math.min(1, d / rad)));
    const arc = d - (Math.PI - theta) * rad;
    const cu = u - (d - arc) * nx;
    const cv = v - (d - arc) * ny;
    if (cu >= 0 && cu <= 1 && cv >= 0 && cv <= 1) {
      const cBack = sample(bufA, w, h, cu, cv);
      const spec = 0.78 + 0.22 * Math.cos(theta);
      return [Math.min(255, Math.round(cBack[0] * spec + 28 * (1 - d / rad))), Math.min(255, Math.round(cBack[1] * spec + 28 * (1 - d / rad))), Math.min(255, Math.round(cBack[2] * spec + 28 * (1 - d / rad)))];
    }
    return sample(bufB, w, h, u, v);
  }
  const shA = d > -0.06 ? 0.65 + (Math.abs(d) / 0.06) * 0.35 : 1;
  const cA = sample(bufA, w, h, u, v);
  return [Math.round(cA[0] * shA), Math.round(cA[1] * shA), Math.round(cA[2] * shA)];
}

/** CRT TV Shutoff two-stage beam collapse (vertical line -> center phosphor dot) + reopen B. */
export function evalCrtShutoffPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, p: number, sample: SampleFn
): readonly [number, number, number] {
  const half = p < 0.5;
  const q = half ? p * 2 : (1 - p) * 2;
  const sy = Math.max(0.012, 1 - Math.min(1, q / 0.75) * 0.988);
  const sx = q > 0.68 ? Math.max(0.015, 1 - ((q - 0.68) / 0.32) * 0.985) : 1;
  const su = (u - 0.5) / sx + 0.5;
  const sv = (v - 0.5) / sy + 0.5;
  const dx = u - 0.5, dy = v - 0.5;
  const beam = q > 0.35 ? Math.exp(-((dy * dy) / (2 * sy * sy * 0.35) + (dx * dx) / (2 * sx * sx * 0.4))) * Math.sin(Math.PI * Math.min(1, q)) : 0;
  if (su < 0 || su > 1 || sv < 0 || sv > 1) {
    const g = Math.min(255, Math.round(255 * beam * 0.85));
    return [g, g, Math.min(255, Math.round(g * 1.05))];
  }
  const base = sample(half ? bufA : bufB, w, h, su, sv);
  const add = Math.round(240 * beam);
  return [Math.min(255, base[0] + add), Math.min(255, base[1] + add), Math.min(255, base[2] + add)];
}

/** Bidirectional luminance-gradient optical flow warp (Morph Cut) + directional blur cut. */
export function evalMorphCutPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, e: number, sample: SampleFn
): readonly [number, number, number] {
  const dxPix = 1 / Math.max(2, w);
  const dyPix = 1 / Math.max(2, h);
  const lumaAt = (buf: Uint8ClampedArray, sx: number, sy: number) => {
    const c = sample(buf, w, h, sx, sy);
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  };
  const gxA = lumaAt(bufA, u + dxPix, v) - lumaAt(bufA, u - dxPix, v);
  const gyA = lumaAt(bufA, u, v + dyPix) - lumaAt(bufA, u, v - dyPix);
  const gxB = lumaAt(bufB, u + dxPix, v) - lumaAt(bufB, u - dxPix, v);
  const gyB = lumaAt(bufB, u, v + dyPix) - lumaAt(bufB, u, v - dyPix);
  const k = 0.28 * Math.sin(Math.PI * e);
  const fx = (gxB - gxA) + (u - 0.5) * 0.25;
  const fy = (gyB - gyA) + (v - 0.5) * 0.25;
  const cA = sample(bufA, w, h, u + fx * k, v + fy * k);
  const cB = sample(bufB, w, h, u - fx * k, v - fy * k);
  return mixRgb(cA, cB, e);
}

export function evalMosaicPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, p: number, e: number, sample: SampleFn
): readonly [number, number, number] {
  const cells = Math.max(4, Math.round(48 - 38 * Math.sin(Math.PI * p)));
  const cx = Math.floor(u * cells);
  const cy = Math.floor(v * cells);
  const mu = (cx + 0.5) / cells;
  const mv = (cy + 0.5) / cells;
  const rnd = Math.abs(Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453) % 1;
  return sample(e > rnd ? bufB : bufA, w, h, mu, mv);
}

export function evalDirBlurCutPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number, u: number, v: number, p: number, e: number, angleDeg: number, sample: SampleFn
): readonly [number, number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  const sp = 0.04 * Math.sin(Math.PI * p);
  const vx = Math.cos(rad) * sp, vy = Math.sin(rad) * sp;
  let rA = 0, gA = 0, bA = 0, rB = 0, gB = 0, bB = 0;
  for (let i = -3; i <= 3; i += 1) {
    const t = i / 3;
    const cA = sample(bufA, w, h, u + vx * t, v + vy * t);
    const cB = sample(bufB, w, h, u + vx * t, v + vy * t);
    rA += cA[0]; gA += cA[1]; bA += cA[2];
    rB += cB[0]; gB += cB[1]; bB += cB[2];
  }
  return mixRgb([rA / 7, gA / 7, bA / 7], [rB / 7, gB / 7, bB / 7], e);
}
