// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { applyColorEffectsToRgba, applyStylizeEffectsToRgba, evaluateClipMotion, getEffectDescriptor, listEffects, resolveEffectParams } from '@/lib/excat/effects/index';
import { mapReversedFrameIndex, reverseCacheIndexPath } from '@/lib/excat/host/reverse-cache';
import { planFrame } from '@/lib/excat/render/frame-planner';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };
const VIDEO: MediaAsset = {
  id: 'med_fx1',
  name: 'scene.mp4',
  kind: 'video',
  fingerprint: 'scene:123',
  width: 1920,
  height: 1080,
  rate: { num: 30, den: 1 },
  duration: asLen(secondsToTicks(10)),
  hasAudio: false,
};

test('Part 5: Effect catalog holds 105+ executable presets across color, stylize, transitions & animations', () => {
  const all = listEffects();
  assert.ok(all.length >= 105, `Expected >= 105 effects, got ${all.length}`);

  const rgba = new Uint8ClampedArray([120, 140, 160, 255, 80, 90, 100, 255, 200, 180, 160, 255, 50, 60, 70, 255]);
  const teal = getEffectDescriptor('filter:teal-orange')!;
  applyColorEffectsToRgba(rgba, 2, 2, [{ instanceId: 'f1', effectId: teal.id, category: teal.category, params: resolveEffectParams(teal, { strength: 1 }) }]);
  assert.ok(rgba[0] > 120);

  const invert = getEffectDescriptor('fx:invert')!;
  applyStylizeEffectsToRgba(rgba, 2, 2, [{ instanceId: 'f2', effectId: invert.id, category: invert.category, params: resolveEffectParams(invert, { intensity: 1 }) }]);
  assert.ok(rgba[3] === 255);

  const spin = getEffectDescriptor('transition:spin-cw')!;
  const motion = evaluateClipMotion(0.1, 2, [{ instanceId: 'f3', effectId: spin.id, category: spin.category, params: resolveEffectParams(spin, { durationSec: 1 }) }]);
  assert.ok(motion.rotationDelta > 10);
});

test('Part 5: Transition/effect timeline overlay clips attach resolved effects onto active video layer', () => {
  const doc0 = createEmptyDocument(FRAME);
  const vLane = Object.values(doc0.sequences[doc0.activeSequenceId].lanes).find((l) => l.kind === 'video')!.id;
  const res = runBatch(doc0, [
    { op: 'mediaAdd', asset: VIDEO },
    { op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: VIDEO.id, start: asTick(0), length: asLen(secondsToTicks(5)) },
    { op: 'laneAdd', kind: 'effect', name: 'FX Track' },
  ]);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const fxLane = res.changes.lanesChanged[0];
  const overlay = runBatch(res.doc, [
    { op: 'clipAdd', laneId: fxLane, kind: 'effect', mediaId: null, start: asTick(secondsToTicks(1)), length: asLen(secondsToTicks(2)) },
  ]);
  assert.equal(overlay.ok, true);
  if (!overlay.ok) return;
  const fxClipId = overlay.changes.clipsAdded[0];
  const withFx = runBatch(overlay.doc, [
    { op: 'effectAdd', clipId: fxClipId, effectId: 'filter:kodak-gold', params: { strength: 0.9 } },
  ]);
  assert.equal(withFx.ok, true);
  if (!withFx.ok) return;

  const plan = planFrame(withFx.doc, asTick(secondsToTicks(1.5)));
  assert.equal(plan.layers.length, 1);
  assert.equal(plan.layers[0].colorEffects.some((e) => e.effectId === 'filter:kodak-gold'), true);
});

test('Part 5: Reverse cache paths and frame index mapping map backward smoothly', () => {
  const p = reverseCacheIndexPath('proj_1', 'vid:123');
  assert.ok(p.includes('/cache/reverse/'));
  assert.equal(mapReversedFrameIndex(0, 10, 30, 300), 299);
  assert.equal(mapReversedFrameIndex(10, 10, 30, 300), 0);
});
