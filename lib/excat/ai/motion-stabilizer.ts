// SPDX-License-Identifier: MIT

export interface FrameShiftSample {
  readonly timeSec: number;
  readonly dx: number;
  readonly dy: number;
  readonly dAngleDeg?: number;
}

export interface StabilizedTransform {
  readonly timeSec: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly rotationDeg: number;
  readonly autoZoom: number;
}

export function estimateBlockShift(
  prevLuma: Uint8Array,
  nextLuma: Uint8Array,
  width: number,
  height: number,
  maxShift = 8
): { readonly dx: number; readonly dy: number } {
  const safeMax = Math.max(1, Math.round(maxShift));
  const x0 = Math.max(safeMax, Math.floor(width * 0.2));
  const x1 = Math.min(width - safeMax, Math.ceil(width * 0.8));
  const y0 = Math.max(safeMax, Math.floor(height * 0.2));
  const y1 = Math.min(height - safeMax, Math.ceil(height * 0.8));
  if (x1 <= x0 || y1 <= y0) return { dx: 0, dy: 0 };

  let bestDx = 0;
  let bestDy = 0;
  let bestSad = Infinity;

  for (let dy = -safeMax; dy <= safeMax; dy += 1) {
    for (let dx = -safeMax; dx <= safeMax; dx += 1) {
      let sad = 0;
      for (let y = y0; y < y1; y += 2) {
        const ny = y + dy;
        for (let x = x0; x < x1; x += 2) {
          sad += Math.abs(prevLuma[y * width + x] - nextLuma[ny * width + (x + dx)]);
        }
      }
      if (sad < bestSad) {
        bestSad = sad;
        bestDx = dx;
        bestDy = dy;
      }
    }
  }
  return { dx: bestDx, dy: bestDy };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothCameraTrajectory(
  rawShifts: readonly FrameShiftSample[],
  smoothingRadius = 6,
  maxCorrection = 0.08
): StabilizedTransform[] {
  if (rawShifts.length === 0) return [];
  const rad = Math.max(1, Math.round(smoothingRadius));
  const sigma = Math.max(1, rad * 0.5);

  const cumX: number[] = [];
  const cumY: number[] = [];
  const cumAng: number[] = [];
  let px = 0;
  let py = 0;
  let pang = 0;
  for (const s of rawShifts) {
    px += s.dx;
    py += s.dy;
    pang += s.dAngleDeg ?? 0;
    cumX.push(px);
    cumY.push(py);
    cumAng.push(pang);
  }

  let peakOffset = 0;
  const diffs = rawShifts.map((sample, i) => {
    let wSum = 0;
    let sx = 0;
    let sy = 0;
    let sa = 0;
    for (let k = Math.max(0, i - rad); k <= Math.min(rawShifts.length - 1, i + rad); k += 1) {
      const dist = k - i;
      const w = Math.exp(-(dist * dist) / (2 * sigma * sigma));
      wSum += w;
      sx += cumX[k] * w;
      sy += cumY[k] * w;
      sa += cumAng[k] * w;
    }
    const offX = clamp(sx / wSum - cumX[i], -maxCorrection, maxCorrection);
    const offY = clamp(sy / wSum - cumY[i], -maxCorrection, maxCorrection);
    const rotDeg = clamp(sa / wSum - cumAng[i], -6, 6);
    peakOffset = Math.max(peakOffset, Math.abs(offX), Math.abs(offY));
    return { timeSec: sample.timeSec, offsetX: offX, offsetY: offY, rotationDeg: rotDeg };
  });

  const autoZoom = 1 + peakOffset * 2;
  return diffs.map((d) => ({ ...d, autoZoom }));
}
