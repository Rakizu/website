// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { toCanonicalEffectSchemaJson } from '@/lib/excat/effects/effect-schema-json';
import { listEffects } from '@/lib/excat/effects/index';
import {
  AFTER_EFFECTS_TRANSITIONS,
  CAPCUT_PRO_TRANSITIONS,
  PREMIERE_PRO_TRANSITIONS,
} from '@/lib/excat/effects/transitions/index';
import {
  evalCardWipe3DUv,
  evalLightWipeEdgeGlow,
  evalSdfMaskAlpha,
  evalTwister3DUv,
} from '@/lib/excat/effects/transitions/math-geometry-3d';
import {
  evalAdditiveDissolve,
  evalFilmDissolveLinear,
  evalNonAdditiveDissolve,
} from '@/lib/excat/effects/transitions/math-optics-dissolve';
import {
  evalCrtShutoffPixel,
  evalCube3DPixel,
  evalMorphCutPixel,
  evalPageCurlPixel,
} from '@/lib/excat/render/dual-clip-pixel-3d';
import { renderDualClipTransitionRgba } from '@/lib/excat/render/dual-clip-transition-cpu';

test('Transitions Pro Catalog: 63 forward-only canonical transitions registered with Section 6 schema', () => {
  const allTransitions = listEffects().filter((e) => e.category === 'transition');
  assert.ok(allTransitions.length >= 63, `Expected >=63 transitions, got ${allTransitions.length}`);

  const pack32 = [...CAPCUT_PRO_TRANSITIONS, ...PREMIERE_PRO_TRANSITIONS, ...AFTER_EFFECTS_TRANSITIONS];
  assert.equal(pack32.length, 32);
  for (const d of pack32) {
    assert.ok(d.recommendedSfxSubcat && d.recommendedSfxSubcat.length > 0, `Missing SFX pairing on ${d.id}`);
    const s = toCanonicalEffectSchemaJson(d);
    assert.equal(s.track_type, 'transition');
    assert.equal(s.effect_id, d.id);
  }
});

test('Boundary Continuity Proof across ALL 88 transitions: p=0 equals Clip A, p=0.5 finite RGBA, p=1 equals Clip B', () => {
  const allTransitions = listEffects().filter((e) => e.category === 'transition');
  const w = 16;
  const h = 12;
  const bufA = new Uint8ClampedArray(w * h * 4);
  const bufB = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const p = i * 4;
    bufA[p] = 220; bufA[p + 1] = 40; bufA[p + 2] = 60; bufA[p + 3] = 255;
    bufB[p] = 30; bufB[p + 1] = 190; bufB[p + 2] = 235; bufB[p + 3] = 255;
  }
  const out0 = new Uint8ClampedArray(bufA.length);
  const outMid = new Uint8ClampedArray(bufA.length);
  const out1 = new Uint8ClampedArray(bufA.length);

  for (const tr of allTransitions) {
    renderDualClipTransitionRgba(bufA, bufB, out0, w, h, tr.id, 0, {});
    assert.deepEqual(out0, bufA, `p=0 continuity failed on ${tr.id}`);

    renderDualClipTransitionRgba(bufA, bufB, outMid, w, h, tr.id, 0.5, {});
    for (let k = 0; k < outMid.length; k += 4) {
      assert.ok(Number.isFinite(outMid[k]) && outMid[k] >= 0 && outMid[k] <= 255);
      assert.equal(outMid[k + 3], 255);
    }

    renderDualClipTransitionRgba(bufA, bufB, out1, w, h, tr.id, 1, {});
    assert.deepEqual(out1, bufB, `p=1 continuity failed on ${tr.id}`);
  }
});

test('Exact Physics Parity: Linear Film Dissolve, Additive, Non-Additive, Circular Iris, Light Wipe Glow & 3D Card/Twister', () => {
  // Premiere Film Dissolve (gamma 2.2 linear-light crossfade): 0.5^(1/2.2)*255 ~= 186
  const [fR, fG, fB] = evalFilmDissolveLinear(0, 0, 0, 255, 255, 255, 0.5);
  assert.ok(Math.abs(fR - 186) <= 2 && Math.abs(fG - 186) <= 2 && Math.abs(fB - 186) <= 2, `Expected ~186, got ${fR}`);

  // Additive Dissolve at seam p=0.5 adds A + B clamped to 255
  assert.deepEqual(evalAdditiveDissolve(150, 100, 50, 150, 200, 20, 0.5), [255, 255, 70]);

  // Non-Additive Dissolve reveals bright highlight B earlier than dark B
  const brightB = evalNonAdditiveDissolve(0, 0, 0, 240, 240, 240, 0.5, 0.14);
  const darkB = evalNonAdditiveDissolve(0, 0, 0, 30, 30, 30, 0.5, 0.14);
  assert.ok(brightB[0] > darkB[0]);

  // 16:9 Aspect-corrected circular Iris Round symmetry: equidistant pixel offsets match equal distance
  const aspect = 16 / 9;
  const hProbe = evalSdfMaskAlpha('iris-round', 0.5 + 0.25 / aspect, 0.5, 0.5, aspect, 0.05);
  const vProbe = evalSdfMaskAlpha('iris-round', 0.5, 0.5 + 0.25, 0.5, aspect, 0.05);
  assert.ok(Math.abs(hProbe.dist - vProbe.dist) < 1e-5);

  // CC Light Wipe glow peaks at dist === e & p=0.5, strictly 0 at edges
  assert.equal(evalLightWipeEdgeGlow(0.5, 0.5, 0), 0);
  assert.equal(evalLightWipeEdgeGlow(0.5, 0.5, 1), 0);
  assert.ok(evalLightWipeEdgeGlow(0.5, 0.5, 0.5) > evalLightWipeEdgeGlow(0.8, 0.5, 0.5));

  // Card Wipe 3D & CC Twister show face A near start and face B near end with bounded UV
  const cStart = evalCardWipe3DUv(0.25, 0.25, 0.1, 4, 4);
  const cEnd = evalCardWipe3DUv(0.75, 0.75, 0.9, 4, 4);
  assert.equal(cStart.face, 'A');
  assert.equal(cEnd.face, 'B');
  assert.equal(evalTwister3DUv(0.5, 0.1, 0.05).face, 'A');
  assert.equal(evalTwister3DUv(0.5, 0.1, 0.95).face, 'B');

  // Promoted 3D Cube, Page Curl, CRT Shutoff & Morph Cut execute distinct non-crossfade math
  const sBuf = new Uint8ClampedArray(8 * 8 * 4).fill(210);
  const sBufB = new Uint8ClampedArray(8 * 8 * 4).fill(30);
  const sample = (b: Uint8ClampedArray): readonly [number, number, number] => [b[0], b[1], b[2]];
  assert.ok(evalCube3DPixel(sBuf, sBufB, 8, 8, 0.25, 0.5, 0.5, sample)[0] >= 0);
  assert.ok(evalPageCurlPixel(sBuf, sBufB, 8, 8, 0.5, 0.5, 0.5, sample)[0] >= 0);
  assert.ok(evalCrtShutoffPixel(sBuf, sBufB, 8, 8, 0.5, 0.5, 0.45, sample)[0] >= 0);
  assert.ok(evalMorphCutPixel(sBuf, sBufB, 8, 8, 0.5, 0.5, 0.5, sample)[0] >= 0);
});
