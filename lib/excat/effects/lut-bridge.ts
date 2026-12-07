// SPDX-License-Identifier: MIT

export const LUT17_SIZE = 17;
export const LUT17_BYTE_LENGTH = LUT17_SIZE * LUT17_SIZE * LUT17_SIZE * 3;

export function encodeLut17Base64(lut17: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(lut17.buffer, lut17.byteOffset, lut17.byteLength).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < lut17.length; i += 1) bin += String.fromCharCode(lut17[i]);
  return btoa(bin);
}

export function decodeLut17Base64(base64: string): Uint8Array | null {
  try {
    let bytes: Uint8Array;
    if (typeof Buffer !== 'undefined') {
      bytes = new Uint8Array(Buffer.from(base64, 'base64'));
    } else {
      const raw = atob(base64);
      bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
    }
    return bytes.length === LUT17_BYTE_LENGTH ? bytes : null;
  } catch {
    return null;
  }
}

export function buildIdentityLut17(): Uint8Array {
  const out = new Uint8Array(LUT17_BYTE_LENGTH);
  const maxIdx = LUT17_SIZE - 1;
  let ptr = 0;
  for (let b = 0; b < LUT17_SIZE; b += 1) {
    for (let g = 0; g < LUT17_SIZE; g += 1) {
      for (let r = 0; r < LUT17_SIZE; r += 1) {
        out[ptr++] = Math.round((r / maxIdx) * 255);
        out[ptr++] = Math.round((g / maxIdx) * 255);
        out[ptr++] = Math.round((b / maxIdx) * 255);
      }
    }
  }
  return out;
}

export function applyLut17ToRgba(rgba: Uint8ClampedArray, lut17: Uint8Array, strength: number): void {
  if (lut17.length !== LUT17_BYTE_LENGTH) return;
  const blend = Math.max(0, Math.min(1, strength));
  if (blend <= 0) return;

  const size = LUT17_SIZE;
  const maxIdx = size - 1;
  const scale = maxIdx / 255;

  for (let i = 0; i < rgba.length; i += 4) {
    const r0 = rgba[i];
    const g0 = rgba[i + 1];
    const b0 = rgba[i + 2];

    const rf = r0 * scale;
    const gf = g0 * scale;
    const bf = b0 * scale;
    const ri = Math.min(maxIdx - 1, rf | 0);
    const gi = Math.min(maxIdx - 1, gf | 0);
    const bi = Math.min(maxIdx - 1, bf | 0);
    const dr = rf - ri;
    const dg = gf - gi;
    const db = bf - bi;

    const idx = (r: number, g: number, b: number) => ((b * size + g) * size + r) * 3;
    const i000 = idx(ri, gi, bi);
    const i100 = idx(ri + 1, gi, bi);
    const i010 = idx(ri, gi + 1, bi);
    const i110 = idx(ri + 1, gi + 1, bi);
    const i001 = idx(ri, gi, bi + 1);
    const i101 = idx(ri + 1, gi, bi + 1);
    const i011 = idx(ri, gi + 1, bi + 1);
    const i111 = idx(ri + 1, gi + 1, bi + 1);

    for (let c = 0; c < 3; c += 1) {
      const c00 = lut17[i000 + c] * (1 - dr) + lut17[i100 + c] * dr;
      const c10 = lut17[i010 + c] * (1 - dr) + lut17[i110 + c] * dr;
      const c01 = lut17[i001 + c] * (1 - dr) + lut17[i101 + c] * dr;
      const c11 = lut17[i011 + c] * (1 - dr) + lut17[i111 + c] * dr;
      const mapped = (c00 * (1 - dg) + c10 * dg) * (1 - db) + (c01 * (1 - dg) + c11 * dg) * db;
      const base = rgba[i + c];
      rgba[i + c] = Math.round(base + (mapped - base) * blend);
    }
  }
}

export function buildLut17Atlas2D(lut17: Uint8Array): { readonly width: number; readonly height: number; readonly data: Uint8Array } {
  const width = LUT17_SIZE * LUT17_SIZE;
  const height = LUT17_SIZE;
  const data = new Uint8Array(width * height * 4);
  for (let b = 0; b < LUT17_SIZE; b += 1) {
    for (let g = 0; g < LUT17_SIZE; g += 1) {
      for (let r = 0; r < LUT17_SIZE; r += 1) {
        const src = ((b * LUT17_SIZE + g) * LUT17_SIZE + r) * 3;
        const x = b * LUT17_SIZE + r;
        const dst = (g * width + x) * 4;
        data[dst] = lut17[src] ?? 0;
        data[dst + 1] = lut17[src + 1] ?? 0;
        data[dst + 2] = lut17[src + 2] ?? 0;
        data[dst + 3] = 255;
      }
    }
  }
  return { width, height, data };
}
