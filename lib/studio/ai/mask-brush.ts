export interface MaskBrushStroke {
  id: string;
  mode: 'erase' | 'restore';
  radiusNorm: number;
  points: Array<{ x: number; y: number }>;
}

function paintDisc(
  alpha: Uint8ClampedArray,
  width: number,
  height: number,
  cx: number,
  cy: number,
  radiusPx: number,
  targetVal: number
): void {
  const x0 = Math.max(0, Math.floor(cx - radiusPx));
  const x1 = Math.min(width - 1, Math.ceil(cx + radiusPx));
  const y0 = Math.max(0, Math.floor(cy - radiusPx));
  const y1 = Math.min(height - 1, Math.ceil(cy + radiusPx));
  const rSq = radiusPx * radiusPx;
  const innerSq = rSq * 0.55;

  for (let y = y0; y <= y1; y += 1) {
    const dy = y - cy;
    const dySq = dy * dy;
    const row = y * width;
    for (let x = x0; x <= x1; x += 1) {
      const dx = x - cx;
      const distSq = dx * dx + dySq;
      if (distSq > rSq) continue;

      const idx = row + x;
      if (distSq <= innerSq) {
        alpha[idx] = targetVal;
      } else {
        const feather = 1 - (distSq - innerSq) / Math.max(1, rSq - innerSq);
        alpha[idx] = Math.round(alpha[idx] * (1 - feather) + targetVal * feather);
      }
    }
  }
}

export function applyMaskStrokes(
  baseAlpha: Uint8ClampedArray,
  width: number,
  height: number,
  strokes: MaskBrushStroke[]
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(baseAlpha);
  if (!strokes.length) return out;

  const shortSide = Math.max(1, Math.min(width, height));
  for (const stroke of strokes) {
    if (!stroke.points.length) continue;
    const radiusPx = Math.max(4, stroke.radiusNorm * shortSide);
    const targetVal = stroke.mode === 'erase' ? 0 : 255;
    const stepPx = Math.max(2, radiusPx * 0.35);

    for (let i = 0; i < stroke.points.length; i += 1) {
      const p0 = stroke.points[i];
      const x0 = p0.x * width;
      const y0 = p0.y * height;

      if (i === 0) {
        paintDisc(out, width, height, x0, y0, radiusPx, targetVal);
        continue;
      }

      const prev = stroke.points[i - 1];
      const px0 = prev.x * width;
      const py0 = prev.y * height;
      const dist = Math.hypot(x0 - px0, y0 - py0);
      const steps = Math.max(1, Math.ceil(dist / stepPx));

      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        paintDisc(
          out,
          width,
          height,
          px0 + (x0 - px0) * t,
          py0 + (y0 - py0) * t,
          radiusPx,
          targetVal
        );
      }
    }
  }

  return out;
}
