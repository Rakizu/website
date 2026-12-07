// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { applyStylizeEffectsToRgba, getEffectDescriptor, resolveEffectParams } from '@/lib/excat/effects/index';
import { parseCubeTextToLut17Base64 } from '@/lib/excat/effects/cube-parser';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';

test('Part 4: stylize:sharpen increases edge contrast cleanly without out-of-bounds clamping errors', () => {
  const w = 5;
  const h = 5;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    const val = i % 2 === 0 ? 90 : 150;
    rgba[i * 4] = val;
    rgba[i * 4 + 1] = val;
    rgba[i * 4 + 2] = val;
    rgba[i * 4 + 3] = 255;
  }
  const desc = getEffectDescriptor('stylize:sharpen')!;
  const beforeCenter = rgba[12 * 4];
  applyStylizeEffectsToRgba(rgba, w, h, [{
    instanceId: 'fx_1',
    effectId: 'stylize:sharpen',
    category: 'stylize',
    params: resolveEffectParams(desc, { amount: 0.8 }),
  }]);
  assert.ok(rgba[12 * 4] !== beforeCenter);
});

test('Part 4: Non-range effect parameters (color, select, toggle) resolve cleanly', () => {
  const chroma = getEffectDescriptor('key:chroma')!;
  const resChroma = resolveEffectParams(chroma, { keyColor: '#0000FF', similarity: 0.45 });
  assert.equal(resChroma.keyColor, '#0000FF');

  const cine = getEffectDescriptor('color:cinematic')!;
  const resCine = resolveEffectParams(cine, { look: 'teal-orange', strength: 0.9 });
  assert.equal(resCine.look, 'teal-orange');

  const mask = getEffectDescriptor('mask:circle')!;
  const resMask = resolveEffectParams(mask, { invert: true, radius: 0.4 });
  assert.equal(resMask.invert, true);
});

test('Part 4: Self-contained MIT .cube parser and CompositorBridge fallback initialize cleanly', async () => {
  let cubeText = 'LUT_3D_SIZE 2\n';
  for (let b = 0; b < 2; b += 1) {
    for (let g = 0; g < 2; g += 1) {
      for (let r = 0; r < 2; r += 1) cubeText += `${r} ${g} ${b}\n`;
    }
  }
  const b64 = parseCubeTextToLut17Base64(cubeText);
  assert.ok(b64 && b64.length > 100);

  const bridge = new ExcatCompositorBridge();
  const backend = await bridge.ensureInitialized();
  assert.equal(backend, 'canvas2d');
  bridge.dispose();
});
