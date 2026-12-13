// SPDX-License-Identifier: MIT

function fade6t5(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function gradHash1D(ix: number, seed: number): number {
  const h = (Math.imul(ix ^ Math.imul(seed, 374761393), 668265263) >>> 0) & 255;
  return (h & 1) === 0 ? h / 255 : -(h / 255);
}

function gradHash3D(ix: number, iy: number, iz: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h & 1023) / 511.5 - 1;
}

/** Deterministic smooth 1D Perlin gradient noise in [-1, 1]. */
export function evalPerlin1D(x: number, seed = 1): number {
  const i0 = Math.floor(x);
  const fx = x - i0;
  const u = fade6t5(fx);
  const g0 = gradHash1D(i0, seed) * fx;
  const g1 = gradHash1D(i0 + 1, seed) * (fx - 1);
  return (g0 + (g1 - g0) * u) * 1.6;
}

/** Multi-octave 1D harmonic Perlin wiggle W(t) = A * sum(p^k * Noise1D(2^k * f * t + phi)). */
export function evalCameraWiggle1D(
  timeSec: number,
  amplitude: number,
  freqHz: number,
  phaseSeed = 11,
  octaves = 3,
  persistence = 0.5
): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let freq = Math.max(0.05, Number.isFinite(freqHz) ? freqHz : 1);
  const safeT = Number.isFinite(timeSec) ? timeSec : 0;
  for (let k = 0; k < octaves; k += 1) {
    sum += amp * evalPerlin1D(freq * safeT + phaseSeed * 1.37, phaseSeed + k * 7);
    norm += amp;
    amp *= persistence;
    freq *= 2;
  }
  return (sum / Math.max(1e-5, norm)) * (Number.isFinite(amplitude) ? amplitude : 0);
}

/** Procedural 3D value-gradient fBm noise for Turbulent Displace and Saber jitter. */
export function evalFbm3D(x: number, y: number, t: number, octaves = 3, persistence = 0.5, lacunarity = 2): number {
  let total = 0;
  let amp = 1;
  let freq = 1;
  let maxAmp = 0;
  const safeOct = Math.max(1, Math.min(6, Math.round(octaves)));
  for (let o = 0; o < safeOct; o += 1) {
    const px = x * freq, py = y * freq, pz = t * freq;
    const x0 = Math.floor(px), y0 = Math.floor(py), z0 = Math.floor(pz);
    const fx = fade6t5(px - x0), fy = fade6t5(py - y0), fz = fade6t5(pz - z0);
    const c000 = gradHash3D(x0, y0, z0), c100 = gradHash3D(x0 + 1, y0, z0);
    const c010 = gradHash3D(x0, y0 + 1, z0), c110 = gradHash3D(x0 + 1, y0 + 1, z0);
    const c001 = gradHash3D(x0, y0, z0 + 1), c101 = gradHash3D(x0 + 1, y0, z0 + 1);
    const c011 = gradHash3D(x0, y0 + 1, z0 + 1), c111 = gradHash3D(x0 + 1, y0 + 1, z0 + 1);
    const nx0 = c000 + (c100 - c000) * fx + (c010 + (c110 - c010) * fx - (c000 + (c100 - c000) * fx)) * fy;
    const nx1 = c001 + (c101 - c001) * fx + (c011 + (c111 - c011) * fx - (c001 + (c101 - c001) * fx)) * fy;
    total += (nx0 + (nx1 - nx0) * fz) * amp;
    maxAmp += amp;
    amp *= persistence;
    freq *= lacunarity;
  }
  return total / Math.max(1e-5, maxAmp);
}

/** Motion Tile Mirror UV formula: 1 - |(u mod 2) - 1|. */
export function mirrorUv01(u: number): number {
  if (!Number.isFinite(u)) return 0.5;
  const m = u - 2 * Math.floor(u * 0.5);
  return 1 - Math.abs(m - 1);
}

/** Thin-lens Circle of Confusion diameter CoC(z) = k * |(z - zf) / z|. */
export function computeThinLensCoC(depthZ: number, focusZ: number, apertureK = 1): number {
  if (!Number.isFinite(depthZ) || !Number.isFinite(focusZ)) return 0;
  const z = Math.max(0.01, depthZ);
  return Math.max(0, Math.abs(apertureK) * Math.abs((z - focusZ) / z));
}

/** Virtual 3D camera parallax shift: u' = u + v_cam * (D(u) - z0) wrapped with mirrorUv01. */
export function computeDepthParallaxUv(
  u: number,
  v: number,
  depth: number,
  zeroPlane: number,
  camVx: number,
  camVy: number
): { readonly u: number; readonly v: number } {
  const d = depth - zeroPlane;
  return { u: mirrorUv01(u + camVx * d), v: mirrorUv01(v + camVy * d) };
}

/** Fritsch-Carlson Monotone Cubic Hermite Spline sampled into a 256-entry LUT. */
export function buildMonotoneCurveLut256(points: readonly { readonly x: number; readonly y: number }[]): Uint8Array {
  const lut = new Uint8Array(256);
  const pts = [...points].sort((a, b) => a.x - b.x);
  if (pts.length < 2) {
    for (let i = 0; i < 256; i += 1) lut[i] = i;
    return lut;
  }
  const n = pts.length;
  const dx: number[] = [];
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i += 1) {
    const d = Math.max(1e-4, pts[i + 1].x - pts[i].x);
    dx.push(d);
    slopes.push((pts[i + 1].y - pts[i].y) / d);
  }
  const m = new Array<number>(n).fill(0);
  m[0] = slopes[0];
  m[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    m[i] = slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) * 0.5;
  }
  for (let i = 0; i < 256; i += 1) {
    const x = i / 255;
    if (x <= pts[0].x) { lut[i] = Math.round(Math.max(0, Math.min(1, pts[0].y)) * 255); continue; }
    if (x >= pts[n - 1].x) { lut[i] = Math.round(Math.max(0, Math.min(1, pts[n - 1].y)) * 255); continue; }
    let seg = 0;
    while (seg < n - 2 && x > pts[seg + 1].x) seg += 1;
    const h = dx[seg];
    const t = (x - pts[seg].x) / h;
    const t2 = t * t, t3 = t2 * t;
    const y = (2 * t3 - 3 * t2 + 1) * pts[seg].y + (t3 - 2 * t2 + t) * h * m[seg]
      + (-2 * t3 + 3 * t2) * pts[seg + 1].y + (t3 - t2) * h * m[seg + 1];
    lut[i] = Math.round(Math.max(0, Math.min(1, y)) * 255);
  }
  return lut;
}
