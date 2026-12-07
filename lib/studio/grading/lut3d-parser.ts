export const LUT_GRID_SIZE = 17;
const LUT17_BYTES = LUT_GRID_SIZE * LUT_GRID_SIZE * LUT_GRID_SIZE * 3;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function trilinearSample(
  table: ArrayLike<number>,
  size: number,
  rf: number,
  gf: number,
  bf: number
): [number, number, number] {
  const maxIdx = size - 1;
  const r0 = Math.min(maxIdx, Math.max(0, rf | 0));
  const g0 = Math.min(maxIdx, Math.max(0, gf | 0));
  const b0 = Math.min(maxIdx, Math.max(0, bf | 0));
  const r1 = r0 < maxIdx ? r0 + 1 : r0;
  const g1 = g0 < maxIdx ? g0 + 1 : g0;
  const b1 = b0 < maxIdx ? b0 + 1 : b0;
  const dr = rf - r0;
  const dg = gf - g0;
  const db = bf - b0;

  // Adobe .cube stores R fastest, then G, then B.
  const idx = (r: number, g: number, b: number) => ((b * size + g) * size + r) * 3;
  const i000 = idx(r0, g0, b0);
  const i100 = idx(r1, g0, b0);
  const i010 = idx(r0, g1, b0);
  const i110 = idx(r1, g1, b0);
  const i001 = idx(r0, g0, b1);
  const i101 = idx(r1, g0, b1);
  const i011 = idx(r0, g1, b1);
  const i111 = idx(r1, g1, b1);

  const out: [number, number, number] = [0, 0, 0];
  for (let c = 0; c < 3; c += 1) {
    const c00 = table[i000 + c] * (1 - dr) + table[i100 + c] * dr;
    const c10 = table[i010 + c] * (1 - dr) + table[i110 + c] * dr;
    const c01 = table[i001 + c] * (1 - dr) + table[i101 + c] * dr;
    const c11 = table[i011 + c] * (1 - dr) + table[i111 + c] * dr;
    out[c] = (c00 * (1 - dg) + c10 * dg) * (1 - db) + (c01 * (1 - dg) + c11 * dg) * db;
  }
  return out;
}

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
      const buf = Buffer.from(base64, 'base64');
      bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    } else {
      const bin = atob(base64);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    }
    return bytes.length === LUT17_BYTES ? bytes : null;
  } catch {
    return null;
  }
}

export function parseCubeLutTo17(
  cubeText: string,
  fallbackTitle = '3D LUT Impor'
): { title: string; lut17: Uint8Array; originalSize: number } {
  let title = fallbackTitle;
  let size = 0;
  let domainMin: [number, number, number] = [0, 0, 0];
  let domainMax: [number, number, number] = [1, 1, 1];
  const rawValues: number[] = [];

  for (const rawLine of cubeText.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^TITLE\s+/i.test(line)) {
      const cleaned = line.replace(/^TITLE\s+/i, '').replace(/^["']|["']$/g, '').trim();
      if (cleaned) title = cleaned.slice(0, 40);
      continue;
    }
    if (/^LUT_1D_SIZE\s+/i.test(line)) {
      throw new Error('File .cube ini berformat 1D LUT. Gunakan file 3D LUT (.cube).');
    }
    if (/^LUT_3D_SIZE\s+/i.test(line)) {
      size = Number.parseInt(line.split(/\s+/)[1] || '0', 10);
      continue;
    }
    if (/^DOMAIN_MIN\s+/i.test(line)) {
      const p = line.split(/\s+/).slice(1, 4).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) domainMin = [p[0], p[1], p[2]];
      continue;
    }
    if (/^DOMAIN_MAX\s+/i.test(line)) {
      const p = line.split(/\s+/).slice(1, 4).map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) domainMax = [p[0], p[1], p[2]];
      continue;
    }
    const cols = line.split(/\s+/);
    if (cols.length >= 3) {
      const r = Number(cols[0]);
      const g = Number(cols[1]);
      const b = Number(cols[2]);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) rawValues.push(r, g, b);
    }
  }

  if (!Number.isInteger(size) || size < 2 || size > 65) {
    throw new Error('Header LUT_3D_SIZE tidak valid (harus 2 sampai 65).');
  }
  if (rawValues.length !== size * size * size * 3) {
    throw new Error(`Jumlah data warna .cube tidak sesuai (${rawValues.length / 3} dari ${size ** 3}).`);
  }

  const srcTable = new Float32Array(rawValues);
  // Resample to fixed 17^3 uint8 (~19KB Base64) so localStorage fits 24+ imported LUTs cleanly.
  const lut17 = new Uint8Array(LUT17_BYTES);
  const dR = Math.max(1e-5, domainMax[0] - domainMin[0]);
  const dG = Math.max(1e-5, domainMax[1] - domainMin[1]);
  const dB = Math.max(1e-5, domainMax[2] - domainMin[2]);

  for (let b = 0; b < LUT_GRID_SIZE; b += 1) {
    const bf = clamp((b / (LUT_GRID_SIZE - 1) - domainMin[2]) / dB, 0, 1) * (size - 1);
    for (let g = 0; g < LUT_GRID_SIZE; g += 1) {
      const gf = clamp((g / (LUT_GRID_SIZE - 1) - domainMin[1]) / dG, 0, 1) * (size - 1);
      for (let r = 0; r < LUT_GRID_SIZE; r += 1) {
        const rf = clamp((r / (LUT_GRID_SIZE - 1) - domainMin[0]) / dR, 0, 1) * (size - 1);
        const [or, og, ob] = trilinearSample(srcTable, size, rf, gf, bf);
        const offset = ((b * LUT_GRID_SIZE + g) * LUT_GRID_SIZE + r) * 3;
        lut17[offset] = Math.round(clamp(or, 0, 1) * 255);
        lut17[offset + 1] = Math.round(clamp(og, 0, 1) * 255);
        lut17[offset + 2] = Math.round(clamp(ob, 0, 1) * 255);
      }
    }
  }

  return { title, lut17, originalSize: size };
}

export function applyLut3dToRgba(
  data: Uint8ClampedArray,
  lut17: Uint8Array,
  strength01: number
): void {
  const mix = clamp(strength01, 0, 1);
  if (mix <= 0.005 || lut17.length !== LUT17_BYTES) return;
  const invMix = 1 - mix;
  const scale = (LUT_GRID_SIZE - 1) / 255;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const [vr, vg, vb] = trilinearSample(
      lut17,
      LUT_GRID_SIZE,
      data[i] * scale,
      data[i + 1] * scale,
      data[i + 2] * scale
    );
    data[i] = Math.round(data[i] * invMix + vr * mix);
    data[i + 1] = Math.round(data[i + 1] * invMix + vg * mix);
    data[i + 2] = Math.round(data[i + 2] * invMix + vb * mix);
  }
}
