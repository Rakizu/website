// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyColorEffectsToRgba,
  applyStylizeEffectsToRgba,
  evaluateClipMotion,
  getEffectDescriptor,
  listEffects,
  resolveEffectParams,
} from '@/lib/excat/effects/index';
import * as EffectsMod from '@/lib/excat/effects/index';
import { renderDualClipTransitionRgba } from '@/lib/excat/render/dual-clip-transition-cpu';

const W = 48;
const H = 27;
const EPS = 1.5;

function makeFrame(seed: number, flatLuma = false): Uint8ClampedArray {
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const i = (y * W + x) * 4;
      const hash = ((Math.imul(x + seed * 31, 73856093) ^ Math.imul(y + 17, 19349663)) >>> 16) & 255;
      if (flatLuma) {
        out[i] = 120; out[i + 1] = 120; out[i + 2] = 120; out[i + 3] = 255;
      } else if (seed === 1) {
        const edge = x > W / 2 ? 40 : 0;
        out[i] = Math.min(255, Math.round((x / (W - 1)) * 180 + edge + hash * 0.15));
        out[i + 1] = Math.min(255, Math.round((y / (H - 1)) * 160 + hash * 0.12));
        out[i + 2] = Math.min(255, Math.round(60 + ((W - x) / W) * 140));
        out[i + 3] = 255;
      } else {
        out[i] = Math.min(255, Math.round(210 - (x / (W - 1)) * 150));
        out[i + 1] = Math.min(255, Math.round(40 + (x / (W - 1)) * 170));
        out[i + 2] = Math.min(255, Math.round((y / (H - 1)) * 200 + hash * 0.1));
        out[i + 3] = 255;
      }
    }
  }
  return out;
}

function meanAbsDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) {
    sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  }
  return sum / ((a.length / 4) * 3);
}

function makeBrightFrame(): Uint8ClampedArray {
  const out = makeFrame(1);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      if (x > 8 && x < 24 && y > 4 && y < 14) {
        const i = (y * W + x) * 4;
        out[i] = 248; out[i + 1] = 245; out[i + 2] = 236;
      }
    }
  }
  return out;
}

function transitionSig(id: string, bufA: Uint8ClampedArray, bufB: Uint8ClampedArray): Uint8ClampedArray {
  const pts = [0.25, 0.5, 0.75];
  const sig = new Uint8ClampedArray(W * H * 4 * pts.length);
  const tmp = new Uint8ClampedArray(W * H * 4);
  const desc = getEffectDescriptor(id);
  const params = desc ? resolveEffectParams(desc, {}) : {};
  pts.forEach((p, idx) => {
    renderDualClipTransitionRgba(bufA, bufB, tmp, W, H, id, p, params);
    sig.set(tmp, idx * tmp.length);
  });
  return sig;
}

function getVisibleList(cat: Parameters<typeof listEffects>[0]) {
  const fn = (EffectsMod as { listVisibleEffects?: typeof listEffects }).listVisibleEffects ?? listEffects;
  return fn(cat);
}

test('Truth Matrix: visible effects produce real distinct pixels & emit baseline/post report', () => {
  const frameA = makeFrame(1);
  const frameB = makeFrame(2);
  const crossfadeSig = transitionSig('transition:dissolve', frameA, frameB);
  const reportRows: string[] = [];

  const colorList = getVisibleList('color');
  const colorSigs = new Map<string, Uint8ClampedArray>();
  for (const d of colorList) {
    const buf = new Uint8ClampedArray(frameA);
    const params = resolveEffectParams(d, {});
    if (d.id === 'color:adjust') params.exposure = 0.35;
    if (d.id === 'color:vignette') params.amount = 0.6;
    applyColorEffectsToRgba(buf, W, H, [{ instanceId: 't', effectId: d.id, category: 'color', params }]);
    colorSigs.set(d.id, buf);
    const diffBase = meanAbsDiff(frameA, buf);
    reportRows.push(`| ${d.id} | color | ${diffBase >= EPS ? 'real' : 'no-op'} | - | ${diffBase.toFixed(2)} |`);
    assert.ok(diffBase >= EPS, `Color effect ${d.id} produced near-zero change (${diffBase.toFixed(2)})`);
  }

  const brightA = makeBrightFrame();
  const motionOnlyStylize = new Set(['vfx:camera-shake-pro', 'vfx:rebound-swing']);
  const stylizeList = getVisibleList('stylize');
  for (const d of stylizeList) {
    if (d.id === 'stylize:blur') continue; // Canvas2D filter blur, not RGBA loop
    if (motionOnlyStylize.has(d.id)) {
      const p0 = resolveEffectParams(d, {});
      const m = evaluateClipMotion(0.35, 2, [{ instanceId: 't', effectId: d.id, category: d.category, params: p0 }]);
      const mDelta = Math.abs(m.dx) + Math.abs(m.dy) + Math.abs(m.rotationDelta) + Math.abs(m.scaleMul - 1);
      reportRows.push(`| ${d.id} | stylize | motion | - | ${mDelta.toFixed(2)} |`);
      assert.ok(mDelta > 0.01, `Motion-only ${d.id} must modify transform`);
      continue;
    }
    let bestDiff = 0;
    for (const srcFrame of [frameA, brightA]) {
      for (const tSec of [0.05, 0.5]) {
        const buf = new Uint8ClampedArray(srcFrame);
        const params = resolveEffectParams(d, {});
        params._timeSec = tSec;
        applyStylizeEffectsToRgba(buf, W, H, [{ instanceId: 't', effectId: d.id, category: 'stylize', params }]);
        bestDiff = Math.max(bestDiff, meanAbsDiff(srcFrame, buf));
      }
    }
    reportRows.push(`| ${d.id} | stylize | ${bestDiff >= EPS ? 'real' : 'no-op'} | - | ${bestDiff.toFixed(2)} |`);
    assert.ok(bestDiff >= EPS, `Visible stylize effect ${d.id} produced near-zero change (${bestDiff.toFixed(2)})`);
  }

  const transList = getVisibleList('transition');
  const transSigs = new Map<string, Uint8ClampedArray>();
  for (const d of transList) {
    const sig = transitionSig(d.id, frameA, frameB);
    transSigs.set(d.id, sig);
  }

  const twins: string[] = [];
  const crossfadeClones: string[] = [];
  const trIds = [...transSigs.keys()];
  for (let i = 0; i < trIds.length; i += 1) {
    const id = trIds[i];
    const sig = transSigs.get(id)!;
    const cfDiff = meanAbsDiff(sig, crossfadeSig);
    let nearest = '-';
    let nearestDist = 999;
    for (let j = 0; j < trIds.length; j += 1) {
      if (i === j) continue;
      const dist = meanAbsDiff(sig, transSigs.get(trIds[j])!);
      if (dist < nearestDist) { nearestDist = dist; nearest = trIds[j]; }
    }
    const isDissolve = id === 'transition:dissolve' || id === 'transition:mix';
    let status = 'real';
    if (!isDissolve && cfDiff < EPS) { status = 'crossfade-fallback'; crossfadeClones.push(id); }
    else if (nearestDist < EPS) { status = `twin-of(${nearest})`; if (i < trIds.indexOf(nearest)) twins.push(`${id} == ${nearest} (${nearestDist.toFixed(2)})`); }
    reportRows.push(`| ${id} | transition | ${status} | ${nearest} | ${nearestDist.toFixed(2)} |`);
  }

  const colorIds = [...colorSigs.keys()];
  for (let i = 0; i < colorIds.length; i += 1) {
    for (let j = i + 1; j < colorIds.length; j += 1) {
      const dist = meanAbsDiff(colorSigs.get(colorIds[i])!, colorSigs.get(colorIds[j])!);
      if (dist < EPS) twins.push(`${colorIds[i]} == ${colorIds[j]} (${dist.toFixed(2)})`);
    }
  }

  if (process.env.EXCAT_TRUTH_REPORT === '1') {
    const outDir = '/Users/rakizu/.gemini/antigravity/brain/961a498a-8360-4996-ba1d-128cce30f457';
    const file = process.env.EXCAT_TRUTH_OUT || 'excat-feature-truth-matrix.md';
    fs.writeFileSync(path.join(outDir, file), [
      '# EXCat Feature Truth Matrix',
      `Visible twins: ${twins.length}, Crossfade clones: ${crossfadeClones.length}`,
      '',
      '| ID | Category | Status | Nearest | Dist |',
      '|---|---|---|---|---|',
      ...reportRows,
    ].join('\n'));
  }

  // Specific direction & formula checks
  assert.ok(meanAbsDiff(transSigs.get('transition:zoom-in')!, transSigs.get('transition:zoom-out')!) >= EPS, 'zoom-in == zoom-out');
  assert.ok(meanAbsDiff(transSigs.get('transition:doors-open')!, transSigs.get('transition:doors-close')!) >= EPS, 'doors-open == doors-close');
  assert.ok(meanAbsDiff(transSigs.get('transition:whip-left')!, transSigs.get('transition:slide-left')!) >= EPS, 'whip-left == slide-left');
  const lumaGrad = transitionSig('transition:luma-wipe', frameA, frameB);
  const lumaFlat = transitionSig('transition:luma-wipe', makeFrame(1, true), frameB);
  assert.ok(meanAbsDiff(lumaGrad, lumaFlat) >= EPS, 'luma-wipe ignores frame A luminance');

  const mIn = evaluateClipMotion(0.2, 2, [{ instanceId: 'a', effectId: 'anim:fade-in', category: 'animation', params: { durationSec: 0.6, intensity: 1, edge: 'in' } }]);
  assert.ok(mIn.opacityMul < 0.9, 'anim:fade-in must change opacity');

  assert.deepEqual(crossfadeClones, [], `Visible transitions indistinguishable from crossfade: ${crossfadeClones.join(', ')}`);
  assert.deepEqual(twins, [], `Visible duplicate effects found: ${twins.join('; ')}`);
});
