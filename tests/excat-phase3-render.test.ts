import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import { DEFAULT_TRANSFORM, type MediaAsset } from '@/lib/excat/core/types';
import {
  applyChromaKeyToRgba,
  applyColorEffectsToRgba,
  buildIdentityLut17,
  buildLut17Atlas2D,
  encodeLut17Base64,
  evaluateMaskStackAlpha,
  getEffectDescriptor,
  listEffects,
  LUT17_SIZE,
  mapFrameToSourceUv,
  resolveEffectParams,
} from '@/lib/excat/effects/index';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { EXCAT_COLOR_PASS_WGSL } from '@/lib/excat/render/wgsl-shaders';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('effect registry populates all categories and clamps parameter defaults', () => {
  for (const cat of ['color', 'stylize', 'key', 'transition', 'animation', 'mask', 'lut'] as const) {
    assert.ok(listEffects(cat).length >= 1, `Expected category ${cat} to have descriptors`);
  }
  const adj = getEffectDescriptor('color:adjust');
  assert.ok(adj);
  const resolved = resolveEffectParams(adj, { exposure: 99, contrast: -5 });
  assert.equal(resolved.exposure, 2);
  assert.equal(resolved.contrast, -1);
  assert.equal(resolved.saturation, 0);
});

test('color probe tests verify exposure, mono, and 17^3 3D LUT identity/warm shift & atlas', () => {
  const rgba = new Uint8ClampedArray([64, 64, 64, 255]);
  const fx = [{ instanceId: 'fx_1', effectId: 'color:adjust', category: 'color' as const, params: { exposure: 1, contrast: 0, saturation: 0, temperature: 0, highlights: 0, shadows: 0 } }];
  applyColorEffectsToRgba(rgba, 1, 1, fx);
  assert.equal(rgba[0], 128);

  const monoPix = new Uint8ClampedArray([200, 100, 40, 255]);
  applyColorEffectsToRgba(monoPix, 1, 1, [{ instanceId: 'fx_2', effectId: 'color:mono', category: 'color', params: { strength: 1, contrast: 0 } }]);
  assert.equal(monoPix[0], monoPix[1]);
  assert.equal(monoPix[1], monoPix[2]);

  const idLut = buildIdentityLut17();
  const idAtlas = buildLut17Atlas2D(idLut);
  assert.equal(idAtlas.width, LUT17_SIZE * LUT17_SIZE);
  assert.equal(idAtlas.height, LUT17_SIZE);
  assert.equal(idAtlas.data.length, 289 * 17 * 4);

  const idSample = new Uint8ClampedArray([96, 160, 224, 255]);
  applyColorEffectsToRgba(idSample, 1, 1, [
    { instanceId: 'fx_3', effectId: 'lut:cube17', category: 'lut', params: { name: 'Id', lutBase64: encodeLut17Base64(idLut), strength: 1 } },
  ]);
  assert.deepEqual([...idSample], [96, 160, 224, 255]);

  const warmLut = new Uint8Array(idLut);
  for (let i = 0; i < warmLut.length; i += 3) {
    warmLut[i] = Math.min(255, warmLut[i] + 40);
  }
  const halfBlend = new Uint8ClampedArray([120, 120, 120, 255]);
  applyColorEffectsToRgba(halfBlend, 1, 1, [
    { instanceId: 'fx_4', effectId: 'lut:cube17', category: 'lut', params: { name: 'Warm', lutBase64: encodeLut17Base64(warmLut), strength: 0.5 } },
  ]);
  assert.ok(halfBlend[0] >= 138 && halfBlend[0] <= 142);
  assert.equal(halfBlend[1], 120);
});

test('chroma key strips pure green backdrop while leaving pure red subject opaque', () => {
  const buf = new Uint8ClampedArray([
    0, 255, 0, 255,
    220, 40, 40, 255,
  ]);
  applyChromaKeyToRgba(buf, '#00FF00', 0.35, 0.1, 0.5);
  assert.equal(buf[3], 0);
  assert.equal(buf[7], 255);
});

test('fractional 0..1 mask math preserves geometry across flip/crop and evaluates circle + invert cleanly', () => {
  const uvFlip = mapFrameToSourceUv(0.6, 0.5, { ...DEFAULT_TRANSFORM, flipX: true }, { left: 0.2, top: 0, right: 0.8, bottom: 1 });
  assert.ok(Math.abs(uvFlip.u - 0.44) < 1e-6);
  assert.equal(uvFlip.inside, true);

  const circleMask = [{
    instanceId: 'fx_m1',
    effectId: 'mask:circle',
    category: 'mask' as const,
    params: { cx: 0.5, cy: 0.5, radius: 0.2, feather: 0, invert: false },
  }];
  assert.equal(evaluateMaskStackAlpha(0.5, 0.5, circleMask), 1);
  assert.equal(evaluateMaskStackAlpha(0.95, 0.95, circleMask), 0);

  const invertedMask = [{ ...circleMask[0], params: { ...circleMask[0].params, invert: true } }];
  assert.equal(evaluateMaskStackAlpha(0.5, 0.5, invertedMask), 0);
  assert.equal(evaluateMaskStackAlpha(0.95, 0.95, invertedMask), 1);
});

test('planFrame resolves lane order, skips hidden/audio lanes, evaluates keyframes, and computes transitions & WGSL', () => {
  const doc0 = createEmptyDocument(FRAME);
  const seq = doc0.sequences[doc0.activeSequenceId];
  const videoLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;
  const media: MediaAsset = {
    id: 'med_1',
    name: 'clip.mp4',
    kind: 'video',
    fingerprint: 'clip.mp4:100:1',
    width: 1920,
    height: 1080,
    rate: { num: 30, den: 1 },
    duration: asLen(secondsToTicks(10)),
    hasAudio: true,
  };

  const built = runBatch(doc0, [
    { op: 'mediaAdd', asset: media },
    { op: 'laneAdd', kind: 'video', name: 'Overlay Hidden' },
    { op: 'laneAdd', kind: 'title', name: 'Titles' },
    { op: 'clipAdd', laneId: videoLane, kind: 'media', mediaId: 'med_1', start: asTick(0), length: asLen(secondsToTicks(4)) },
    { op: 'clipAdd', laneId: 'lane_4', kind: 'media', mediaId: 'med_1', start: asTick(0), length: asLen(secondsToTicks(4)) },
    { op: 'laneToggle', laneId: 'lane_4', field: 'hidden', value: true },
    {
      op: 'clipAdd',
      laneId: 'lane_5',
      kind: 'title',
      mediaId: null,
      start: asTick(0),
      length: asLen(secondsToTicks(4)),
      title: { text: 'EXCat Studio', font: 'Inter', size: 0.06, color: '#FFFFFF', align: 'center', wordStyles: [] },
    },
  ]);
  assert.equal(built.ok, true);
  if (!built.ok) return;

  const baseClipId = built.changes.clipsAdded[0];
  const titleClipId = built.changes.clipsAdded[2];

  const animated = runBatch(built.doc, [
    { op: 'effectAdd', clipId: baseClipId, effectId: 'color:adjust', params: { exposure: 0 } },
    { op: 'effectAdd', clipId: baseClipId, effectId: 'transition:dissolve', params: { edge: 'in', durationSec: 1 } },
    { op: 'effectAdd', clipId: titleClipId, effectId: 'transition:dip-black', params: { edge: 'in', durationSec: 1 } },
    { op: 'keyframeSet', clipId: baseClipId, prop: 'transform.opacity', key: { at: 0, value: 0.5, ease: 'linear' } },
    { op: 'keyframeSet', clipId: baseClipId, prop: 'transform.opacity', key: { at: 1, value: 1, ease: 'linear' } },
    { op: 'keyframeSet', clipId: baseClipId, prop: 'fx.fx_9.exposure', key: { at: 0, value: 0, ease: 'linear' } },
    { op: 'keyframeSet', clipId: baseClipId, prop: 'fx.fx_9.exposure', key: { at: 1, value: 2, ease: 'linear' } },
  ]);
  assert.equal(animated.ok, true);
  if (!animated.ok) return;

  const planMid = planFrame(animated.doc, asTick(secondsToTicks(2)));
  assert.equal(planMid.layers.length, 2);
  assert.equal(planMid.layers[0].clipId, baseClipId);
  assert.equal(planMid.layers[1].clipId, titleClipId);
  assert.ok(Math.abs(planMid.layers[0].transform.opacity - 0.75) < 1e-6);
  assert.ok(Math.abs(Number(planMid.layers[0].colorEffects[0].params.exposure) - 1) < 1e-6);

  const planStart = planFrame(animated.doc, asTick(secondsToTicks(0.5)));
  // At 0.5s with 1s dissolve-in: transition factor = 0.5, keyframe opacity at progress 0.125 = 0.5625.
  assert.ok(Math.abs(planStart.layers[0].transform.opacity - 0.5625 * 0.5) < 1e-4);
  assert.equal(planStart.layers[1].dipColor, '#000000');
  assert.ok(Math.abs(planStart.layers[1].dipAmount - 0.5) < 1e-4);

  assert.match(EXCAT_COLOR_PASS_WGSL, /@vertex/);
  assert.match(EXCAT_COLOR_PASS_WGSL, /@fragment/);
});
