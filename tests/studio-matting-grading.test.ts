import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAutoTrimap,
  refineAlphaWithGuidedFilter,
} from '@/lib/studio/ai/trimap-matting';
import { decontaminateForegroundHalo } from '@/lib/studio/ai/color-decontamination';
import { applyMaskStrokes } from '@/lib/studio/ai/mask-brush';
import {
  applySkinProtectedVibrance,
  buildFilmicToneLut,
} from '@/lib/studio/passes/filmic-lut';
import { applyLuminanceUnsharpMask } from '@/lib/studio/passes/unsharp-mask';

test('auto-trimap and fast guided filter preserve FG/BG locks and align edge matte', () => {
  const w = 24;
  const h = 24;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const rawAlpha = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const inFg = x < 12;
      rgba[i * 4] = inFg ? 25 : 245;
      rgba[i * 4 + 1] = inFg ? 35 : 245;
      rgba[i * 4 + 2] = inFg ? 55 : 245;
      rgba[i * 4 + 3] = 255;
      rawAlpha[i] = x < 11 ? 255 : x > 13 ? 0 : 120;
    }
  }

  const trimap = buildAutoTrimap(rawAlpha, w, h, 3);
  assert.equal(trimap[12 * w + 2], 255);
  assert.equal(trimap[12 * w + 20], 0);
  assert.equal(trimap[12 * w + 12], 128);

  const refined = refineAlphaWithGuidedFilter(rgba, rawAlpha, w, h, { tighten: 5 });
  assert.equal(refined[12 * w + 2], 255);
  assert.equal(refined[12 * w + 20], 0);
  for (let i = 0; i < refined.length; i += 1) {
    assert.ok(refined[i] >= 0 && refined[i] <= 255);
  }
});

test('foreground color decontamination removes white background halo on edge pixels', () => {
  const w = 20;
  const h = 20;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const alpha = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      if (x < 9) {
        // Pure dark navy subject
        rgba[i * 4] = 20;
        rgba[i * 4 + 1] = 35;
        rgba[i * 4 + 2] = 75;
        alpha[i] = 255;
      } else if (x === 9) {
        // Contaminated white halo edge pixel (observed ~ light grey)
        rgba[i * 4] = 185;
        rgba[i * 4 + 1] = 190;
        rgba[i * 4 + 2] = 205;
        alpha[i] = 95;
      } else {
        rgba[i * 4] = 250;
        rgba[i * 4 + 1] = 250;
        rgba[i * 4 + 2] = 250;
        alpha[i] = 0;
      }
      rgba[i * 4 + 3] = 255;
    }
  }

  const clean = decontaminateForegroundHalo(rgba, alpha, w, h, 1.0);
  const edgeIdx = (10 * w + 9) * 4;
  // White halo (185,190,205) should drop sharply toward true dark foreground (20,35,75).
  assert.ok(clean[edgeIdx] < 105, `expected decontaminated R < 105, got ${clean[edgeIdx]}`);
  assert.ok(clean[edgeIdx + 2] < 140, `expected decontaminated B < 140, got ${clean[edgeIdx + 2]}`);
  assert.equal(clean[edgeIdx + 3], 95);
});

test('mask brush strokes erase and restore alpha non-destructively', () => {
  const w = 20;
  const h = 20;
  const base = new Uint8ClampedArray(w * h).fill(255);
  const updated = applyMaskStrokes(base, w, h, [
    { id: 's1', mode: 'erase', radiusNorm: 0.2, points: [{ x: 0.5, y: 0.5 }] },
  ]);
  assert.equal(updated[10 * w + 10], 0);
  assert.equal(updated[0], 255);

  const restored = applyMaskStrokes(updated, w, h, [
    { id: 's2', mode: 'restore', radiusNorm: 0.2, points: [{ x: 0.5, y: 0.5 }] },
  ]);
  assert.equal(restored[10 * w + 10], 255);
});

test('filmic tone LUT is smooth, monotonic, and protects highlight roll-off', () => {
  const lut = buildFilmicToneLut({
    exposure: 18,
    contrast: 15,
    shadows: 20,
    highlights: -25,
    matteBlacks: 6,
  });
  assert.equal(lut.length, 256);
  assert.ok(lut[0] >= 6);
  for (let i = 1; i < 256; i += 1) {
    assert.ok(lut[i] >= lut[i - 1], `LUT non-monotonic at index ${i}`);
  }
});

test('skin-protected vibrance enriches greens more than human skin tones', () => {
  const [sr, sg, sb] = applySkinProtectedVibrance(210, 155, 125, 45);
  const [gr, gg, gb] = applySkinProtectedVibrance(95, 155, 110, 45);
  const skinShift = Math.abs(sr - 210) + Math.abs(sg - 155) + Math.abs(sb - 125);
  const greenShift = Math.abs(gr - 95) + Math.abs(gg - 155) + Math.abs(gb - 110);
  assert.ok(greenShift > skinShift, `expected greenShift (${greenShift}) > skinShift (${skinShift})`);
});

test('luminance unsharp mask sharpens edge contrast without shifting flat pixels', () => {
  const w = 8;
  const h = 8;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const v = x < 4 ? 80 : 180;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  applyLuminanceUnsharpMask(data, w, h, 35, 4);
  assert.equal(data[(3 * w + 1) * 4], 80);
  assert.ok(data[(3 * w + 3) * 4] < 80);
  assert.ok(data[(3 * w + 4) * 4] > 180);
});
