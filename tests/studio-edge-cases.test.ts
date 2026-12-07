import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { normalizeModelAlphaTensor } from '@/lib/studio/ai/birefnet-engine';
import { runClassicalMagicWand } from '@/lib/studio/ai/classical-magic-wand';
import { decontaminateForegroundHalo } from '@/lib/studio/ai/color-decontamination';
import { refineCrispCutoutMask } from '@/lib/studio/ai/crisp-edge-matting';

async function loadImageOnSolidBg(relPath: string, bg: { r: number; g: number; b: number }) {
  const fullPath = path.join(process.cwd(), relPath);
  const { data, info } = await sharp(fullPath)
    .resize(320, 320, { fit: 'contain', background: { ...bg, alpha: 1 } })
    .flatten({ background: bg })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { rgba: new Uint8ClampedArray(data), width: info.width, height: info.height };
}

function measureAvgRowTransitionWidth(alpha: Uint8ClampedArray, width: number, height: number): number {
  let total = 0;
  let rows = 0;
  for (let y = 0; y < height; y += 1) {
    let softCount = 0;
    for (let x = 0; x < width; x += 1) {
      const a = alpha[y * width + x];
      if (a > 12 && a < 243) softCount += 1;
    }
    if (softCount > 0) {
      total += softCount;
      rows += 1;
    }
  }
  return rows > 0 ? total / rows : 0;
}

test('Real-Case 1 & 2: real school & yayasan logos on white strip cleanly with crisp edges', async () => {
  for (const asset of ['public/uploads/school-logo.png', 'public/uploads/yayasan-logo.png']) {
    const { rgba, width, height } = await loadImageOnSolidBg(asset, { r: 255, g: 255, b: 255 });
    const wandAlpha = runClassicalMagicWand(rgba, width, height, { tolerance: 24, contiguous: true });
    const crisp = refineCrispCutoutMask(rgba, wandAlpha, width, height, { crispness: 55, tighten: 0 });

    let topRowCleared = 0;
    for (let x = 0; x < width; x += 1) {
      if (crisp[x] === 0) topRowCleared += 1;
    }
    assert.ok(topRowCleared > width * 0.98, `${asset}: expected top white border cleared`);

    const centerIdx = Math.floor(height / 2) * width + Math.floor(width / 2);
    assert.ok(crisp[centerIdx] >= 240, `${asset}: expected center emblem opaque`);

    let semiCount = 0;
    let boundaryEdges = 0;
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const i = y * width + x;
        if (crisp[i] > 12 && crisp[i] < 243) semiCount += 1;
        if (Math.abs(crisp[i] - crisp[i + 1]) >= 120 || Math.abs(crisp[i] - crisp[i + width]) >= 120) {
          boundaryEdges += 1;
        }
      }
    }
    const edgeSoftRatio = semiCount / Math.max(1, boundaryEdges);
    assert.ok(edgeSoftRatio <= 2.5, `${asset}: expected crisp boundary ratio <= 2.5, got ${edgeSoftRatio.toFixed(2)}`);
  }
});

test('Real-Case 3: real school portrait photograph mushy mask collapses to crisp boundary', async () => {
  const { rgba, width, height } = await loadImageOnSolidBg('public/uploads/pillar-sholeh.webp', {
    r: 235,
    g: 235,
    b: 235,
  });
  const softRaw = new Uint8ClampedArray(width * height);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const rad = Math.min(width, height) * 0.3;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dist = Math.hypot(x - cx, y - cy);
      const t = Math.max(0, Math.min(1, (rad + 5 - dist) / 10));
      softRaw[y * width + x] = Math.round(t * 255);
    }
  }
  const beforeWidth = measureAvgRowTransitionWidth(softRaw, width, height);
  assert.ok(beforeWidth >= 6, `expected mushy raw mask width >= 6px, got ${beforeWidth}`);

  const refined = refineCrispCutoutMask(rgba, softRaw, width, height, { crispness: 75 });
  const yMid = Math.floor(cy);
  let leftSoftPx = 0;
  for (let x = 0; x < Math.floor(cx); x += 1) {
    const a = refined[yMid * width + x];
    if (a > 12 && a < 243) leftSoftPx += 1;
  }
  assert.ok(leftSoftPx <= 3, `expected perpendicular transition <= 3px, got ${leftSoftPx}px`);

  let semiBefore = 0;
  let semiAfter = 0;
  for (let i = 0; i < softRaw.length; i += 1) {
    if (softRaw[i] > 12 && softRaw[i] < 243) semiBefore += 1;
    if (refined[i] > 12 && refined[i] < 243) semiAfter += 1;
  }
  assert.ok(semiAfter <= semiBefore * 0.35, `expected >= 65% blur reduction, got ${semiAfter}/${semiBefore}`);
});

test('Edge Case 1: same-luminance red-vs-blue edge snaps within 1px instead of grayscale blur', () => {
  const w = 48;
  const h = 32;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const mushy = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const inFg = x < 24;
      // Same luminance (~94), orthogonal chrominance
      rgba[i * 4] = inFg ? 200 : 40;
      rgba[i * 4 + 1] = inFg ? 40 : 102;
      rgba[i * 4 + 2] = inFg ? 40 : 180;
      rgba[i * 4 + 3] = 255;
      // 12px blurry raw mask shifted off by 1px
      mushy[i] = x < 18 ? 255 : x > 30 ? 0 : Math.round(((30 - x) / 12) * 255);
    }
  }

  const refined = refineCrispCutoutMask(rgba, mushy, w, h, { crispness: 75 });
  assert.equal(refined[16 * w + 22], 255);
  assert.equal(refined[16 * w + 25], 0);
  const avgWidth = measureAvgRowTransitionWidth(refined, w, h);
  assert.ok(avgWidth <= 2, `expected same-luminance transition <= 2px, got ${avgWidth}`);
});

test('Edge Case 2 & 4: 8px mushy mask sharpens while thin 2px strand remains intact', () => {
  const w = 40;
  const h = 24;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const raw = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const isStrand = x === 20 || x === 21;
      rgba[i * 4] = isStrand ? 30 : 240;
      rgba[i * 4 + 1] = isStrand ? 25 : 240;
      rgba[i * 4 + 2] = isStrand ? 25 : 240;
      rgba[i * 4 + 3] = 255;
      raw[i] = isStrand ? 195 : x === 19 || x === 22 ? 60 : 0;
    }
  }

  const refined = refineCrispCutoutMask(rgba, raw, w, h, { crispness: 75, tighten: 0 });
  assert.ok(refined[12 * w + 20] >= 220, `expected 2px strand left alpha >= 220, got ${refined[12 * w + 20]}`);
  assert.ok(refined[12 * w + 21] >= 220, `expected 2px strand right alpha >= 220, got ${refined[12 * w + 21]}`);
  assert.equal(refined[12 * w + 5], 0);
});

test('Edge Case 3: dark foreground on white backdrop loses residual white halo', () => {
  const w = 24;
  const h = 24;
  const rgba = new Uint8ClampedArray(w * h * 4);
  const alpha = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      rgba[i * 4] = x < 10 ? 18 : x === 10 ? 195 : 252;
      rgba[i * 4 + 1] = x < 10 ? 28 : x === 10 ? 198 : 252;
      rgba[i * 4 + 2] = x < 10 ? 52 : x === 10 ? 205 : 252;
      rgba[i * 4 + 3] = 255;
      alpha[i] = x < 10 ? 255 : x === 10 ? 110 : 0;
    }
  }
  const clean = decontaminateForegroundHalo(rgba, alpha, w, h, 0.95);
  const edge = (12 * w + 10) * 4;
  assert.ok(clean[edge] < 90, `expected decontaminated R < 90, got ${clean[edge]}`);
  assert.ok(clean[edge + 2] < 120, `expected decontaminated B < 120, got ${clean[edge + 2]}`);
});

test('Edge Case 5: Classical Magic Wand protects inner white while clearing outer white', () => {
  const w = 32;
  const h = 32;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const inOuterBox = x >= 8 && x <= 23 && y >= 8 && y <= 23;
      const onRing = inOuterBox && (x <= 10 || x >= 21 || y <= 10 || y >= 21);
      rgba[i * 4] = onRing ? 15 : 255;
      rgba[i * 4 + 1] = onRing ? 35 : 255;
      rgba[i * 4 + 2] = onRing ? 95 : 255;
      rgba[i * 4 + 3] = 255;
    }
  }
  const contiguousAlpha = runClassicalMagicWand(rgba, w, h, { tolerance: 20, contiguous: true });
  assert.equal(contiguousAlpha[2 * w + 2], 0);
  assert.equal(contiguousAlpha[16 * w + 16], 255);

  const globalAlpha = runClassicalMagicWand(rgba, w, h, { tolerance: 20, contiguous: false });
  assert.equal(globalAlpha[16 * w + 16], 0);
});

test('Edge Case 6: uneven red pas-foto studio backdrop gradient clears cleanly behind subject', () => {
  const w = 40;
  const h = 40;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const shade = y / (h - 1);
    const bgR = Math.round(235 - shade * 55);
    const bgG = Math.round(35 - shade * 15);
    const bgB = Math.round(35 - shade * 15);
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const inSubject = x >= 13 && x <= 26 && y >= 12 && y <= 38;
      rgba[i * 4] = inSubject ? 215 : bgR;
      rgba[i * 4 + 1] = inSubject ? 165 : bgG;
      rgba[i * 4 + 2] = inSubject ? 140 : bgB;
      rgba[i * 4 + 3] = 255;
    }
  }
  const alpha = runClassicalMagicWand(rgba, w, h, { tolerance: 24, contiguous: true });
  let bgTotal = 0;
  let bgCleared = 0;
  let fgTotal = 0;
  let fgKept = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const inSubject = x >= 13 && x <= 26 && y >= 12 && y <= 38;
      const a = alpha[y * w + x];
      if (inSubject) {
        fgTotal += 1;
        if (a >= 245) fgKept += 1;
      } else {
        bgTotal += 1;
        if (a <= 10) bgCleared += 1;
      }
    }
  }
  assert.ok(bgCleared / bgTotal >= 0.97, `expected >= 97% gradient BG cleared, got ${(bgCleared / bgTotal).toFixed(3)}`);
  assert.ok(fgKept / fgTotal >= 0.98, `expected >= 98% subject preserved, got ${(fgKept / fgTotal).toFixed(3)}`);
});

test('Edge Case 7: BiRefNet double-sigmoid guard keeps [0,1] probabilities exact and sigmoids logits', () => {
  const probOut = normalizeModelAlphaTensor([0, 0.25, 0.5, 0.75, 1]);
  assert.deepEqual([...probOut], [0, 64, 128, 191, 255]);

  const logitOut = normalizeModelAlphaTensor([-8, 0, 8]);
  assert.equal(logitOut[0], 0);
  assert.equal(logitOut[1], 128);
  assert.equal(logitOut[2], 255);
});
