// SPDX-License-Identifier: MIT

import { encodeLut17Base64, LUT17_SIZE } from './lut-bridge';

export function parseCubeTextToLut17Base64(text: string): string | null {
  let size = 0;
  const values: number[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('TITLE') || line.startsWith('DOMAIN_')) continue;
    if (line.startsWith('LUT_3D_SIZE')) {
      size = Number.parseInt(line.split(/\s+/)[1] ?? '0', 10);
      continue;
    }
    const parts = line.split(/\s+/).map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
      values.push(parts[0], parts[1], parts[2]);
    }
  }
  if (size < 2 || size > 65 || values.length < size * size * size * 3) return null;

  const out = new Uint8Array(LUT17_SIZE * LUT17_SIZE * LUT17_SIZE * 3);
  let ptr = 0;
  for (let b = 0; b < LUT17_SIZE; b += 1) {
    const sb = Math.min(size - 1, Math.round((b / (LUT17_SIZE - 1)) * (size - 1)));
    for (let g = 0; g < LUT17_SIZE; g += 1) {
      const sg = Math.min(size - 1, Math.round((g / (LUT17_SIZE - 1)) * (size - 1)));
      for (let r = 0; r < LUT17_SIZE; r += 1) {
        const sr = Math.min(size - 1, Math.round((r / (LUT17_SIZE - 1)) * (size - 1)));
        const srcIdx = ((sb * size + sg) * size + sr) * 3;
        out[ptr++] = Math.max(0, Math.min(255, Math.round(values[srcIdx] * 255)));
        out[ptr++] = Math.max(0, Math.min(255, Math.round(values[srcIdx + 1] * 255)));
        out[ptr++] = Math.max(0, Math.min(255, Math.round(values[srcIdx + 2] * 255)));
      }
    }
  }
  return encodeLut17Base64(out);
}
