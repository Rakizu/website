// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { asLen, FPS_PRESETS, frameToTicks } from '@/lib/excat/core/ticks';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import type { FramePlan, PlannedLayer } from '@/lib/excat/render/frame-planner';
import { buildGpuLayerUniforms } from '@/lib/excat/render/gpu-layer-params';
import type { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';

function makeLayer(over: Partial<PlannedLayer> = {}): PlannedLayer {
  return {
    clipId: 'c1', laneId: 'v1', kind: 'media', mediaId: 'm1',
    sourceTime: 0 as PlannedLayer['sourceTime'], tInClip: asLen(0), progress: 0.5,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
    crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal',
    colorEffects: [], stylizeEffects: [], bodyEffects: [], particleEffects: [], masks: [],
    wipeLeft: 0, dipColor: null, dipAmount: 0, title: null,
    ...over,
  };
}

function makeFakeCtx(): CanvasRenderingContext2D {
  return {
    save() {}, restore() {}, fillRect() {}, clearRect() {}, drawImage() {},
    beginPath() {}, rect() {}, clip() {}, translate() {}, rotate() {}, scale() {},
    fillStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', imageSmoothingQuality: 'high',
  } as unknown as CanvasRenderingContext2D;
}

function makeBridgeWithFakeGpu() {
  let gpuCalls = 0;
  const fakeGpu = {
    uploadLut17() {},
    renderLayerUniforms() { gpuCalls += 1; },
    dispose() {},
  } as unknown as ExcatWebGpuCompositor;
  const fakeSurface = { width: 320, height: 180 } as unknown as OffscreenCanvas;
  const bridge = new ExcatCompositorBridge();
  bridge.__setGpuForTest(fakeGpu, fakeSurface);
  return { bridge, getGpuCalls: () => gpuCalls };
}

test('Bridge Routing: activeTransition bypasses single-layer WebGPU path', () => {
  const { bridge, getGpuCalls } = makeBridgeWithFakeGpu();
  const lA = makeLayer({ clipId: 'a', mediaId: 'ma' });
  const lB = makeLayer({ clipId: 'b', mediaId: 'mb' });
  const plan: FramePlan = {
    sequenceId: 'main', at: frameToTicks(10, FPS_PRESETS[4]), width: 320, height: 180, background: '#000',
    layers: [lA, lB],
    activeTransition: { effectId: 'transition:whip-left', progress: 0.5, clipAId: 'a', clipBId: 'b', params: {} },
  };
  const fakeSrc = { width: 320, height: 180 } as unknown as CanvasImageSource;
  bridge.render(makeFakeCtx(), plan, () => fakeSrc);
  assert.equal(getGpuCalls(), 0, 'WebGPU single-layer shader must not run on seam transitions');
});

test('Bridge Routing: subPlans bypasses single-layer WebGPU path', () => {
  const { bridge, getGpuCalls } = makeBridgeWithFakeGpu();
  const childPlan: FramePlan = { sequenceId: 'sub', at: 0 as FramePlan['at'], width: 320, height: 180, background: '#000', layers: [] };
  const plan: FramePlan = {
    sequenceId: 'main', at: 0 as FramePlan['at'], width: 320, height: 180, background: '#000',
    layers: [makeLayer({ clipId: 'subc', mediaId: 'seq:sub' })],
    subPlans: { 'sub@0': childPlan },
  };
  const fakeSrc = { width: 320, height: 180 } as unknown as CanvasImageSource;
  bridge.render(makeFakeCtx(), plan, () => fakeSrc);
  assert.equal(getGpuCalls(), 0, 'WebGPU single-layer shader must not run when subPlans exist');
});

test('GPU Param Guard: stacked stylize effects & parameterized masks fall back to CPU', () => {
  const stacked = makeLayer({
    stylizeEffects: [
      { instanceId: '1', effectId: 'fx:glitch', category: 'stylize', params: { intensity: 0.8 } },
      { instanceId: '2', effectId: 'fx:fisheye', category: 'stylize', params: { intensity: 0.6 } },
    ],
  });
  assert.equal(buildGpuLayerUniforms(stacked, 640).supported, false, '2 GPU stylize effects must not silently drop the 2nd');

  const masked = makeLayer({
    masks: [{ instanceId: 'm1', effectId: 'mask:rect', category: 'mask', params: { cx: 0.25, feather: 0.1 } }],
  });
  assert.equal(buildGpuLayerUniforms(masked, 640).supported, false, 'mask with params must fall back until shader reads mask geometry');
});
