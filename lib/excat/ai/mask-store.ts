// SPDX-License-Identifier: MIT

import { hashStringHex, type ExcatStorageAdapter } from '../host/storage';

export const MASK_SAMPLES_PER_SECOND = 10;

export interface FractionalStroke {
  readonly mode: 'add' | 'erase';
  readonly points: readonly { readonly u: number; readonly v: number }[];
  readonly radius: number;
}

export interface StoredMaskFrame {
  readonly width: number;
  readonly height: number;
  readonly alpha: Uint8Array;
}

export function sampleIndexForTime(sourceTimeSec: number): number {
  return Math.max(0, Math.round(Math.max(0, sourceTimeSec) * MASK_SAMPLES_PER_SECOND));
}

function encodeMaskBinary(mask: StoredMaskFrame): Uint8Array {
  const out = new Uint8Array(4 + mask.alpha.length);
  const view = new DataView(out.buffer);
  view.setUint16(0, mask.width, true);
  view.setUint16(2, mask.height, true);
  out.set(mask.alpha, 4);
  return out;
}

function decodeMaskBinary(bytes: Uint8Array): StoredMaskFrame | null {
  if (bytes.byteLength < 5) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(0, true);
  const height = view.getUint16(2, true);
  if (width === 0 || height === 0 || bytes.byteLength !== 4 + width * height) return null;
  return { width, height, alpha: bytes.slice(4) };
}

export class ExcatMaskStore {
  constructor(private readonly storage: ExcatStorageAdapter) {}

  private maskPath(projectId: string, fingerprint: string, sampleIdx: number): string {
    return `projects/${projectId}/cache/masks/${hashStringHex(fingerprint)}_${sampleIdx}.bin`;
  }

  async saveMask(
    projectId: string,
    fingerprint: string,
    sourceTimeSec: number,
    mask: StoredMaskFrame
  ): Promise<string> {
    const idx = sampleIndexForTime(sourceTimeSec);
    const path = this.maskPath(projectId, fingerprint, idx);
    await this.storage.writeBytes(path, encodeMaskBinary(mask));
    return path;
  }

  async loadMask(
    projectId: string,
    fingerprint: string,
    sourceTimeSec: number
  ): Promise<StoredMaskFrame | null> {
    const center = sampleIndexForTime(sourceTimeSec);
    for (const offset of [0, -1, 1, -2, 2]) {
      const idx = center + offset;
      if (idx < 0) continue;
      const bytes = await this.storage.readBytes(this.maskPath(projectId, fingerprint, idx));
      if (!bytes) continue;
      const decoded = decodeMaskBinary(bytes);
      if (decoded) return decoded;
    }
    return null;
  }
}

export function applyFractionalStrokesToMask(
  mask: StoredMaskFrame,
  strokes: readonly FractionalStroke[]
): StoredMaskFrame {
  const nextAlpha = new Uint8Array(mask.alpha);
  const wDen = Math.max(1, mask.width - 1);
  const hDen = Math.max(1, mask.height - 1);

  for (const stroke of strokes) {
    const r = Math.max(0.005, stroke.radius);
    const rSq = r * r;
    const val = stroke.mode === 'add' ? 255 : 0;

    for (const pt of stroke.points) {
      const xMin = Math.max(0, Math.floor((pt.u - r) * wDen));
      const xMax = Math.min(mask.width - 1, Math.ceil((pt.u + r) * wDen));
      const yMin = Math.max(0, Math.floor((pt.v - r) * hDen));
      const yMax = Math.min(mask.height - 1, Math.ceil((pt.v + r) * hDen));

      for (let y = yMin; y <= yMax; y += 1) {
        const dv = y / hDen - pt.v;
        for (let x = xMin; x <= xMax; x += 1) {
          const du = x / wDen - pt.u;
          if (du * du + dv * dv <= rSq) {
            nextAlpha[y * mask.width + x] = val;
          }
        }
      }
    }
  }
  return { width: mask.width, height: mask.height, alpha: nextAlpha };
}
