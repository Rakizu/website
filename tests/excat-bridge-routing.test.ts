// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { asLen, FPS_PRESETS, frameToTicks } from '@/lib/excat/core/ticks';
import { excatHardwareChannel } from '@/lib/excat/host/hardware-channel';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import type { FramePlan, PlannedLayer } from '@/lib/excat/render/frame-planner';
import { buildGpuLayerUniforms } from '@/lib/excat/render/gpu-layer-params';
import type { GpuDeviceLike } from '@/lib/excat/render/gpu-types';
import { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';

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

function makeFakeCtx() {
  let fillCalls = 0;
  let drawCalls = 0;
  const ctx = {
    save() {}, restore() {}, fillRect() { fillCalls += 1; }, clearRect() {}, drawImage() { drawCalls += 1; },
    beginPath() {}, rect() {}, clip() {}, translate() {}, rotate() {}, scale() {},
    fillStyle: '#000', globalAlpha: 1, globalCompositeOperation: 'source-over', imageSmoothingQuality: 'high',
  } as unknown as CanvasRenderingContext2D;
  return { ctx, getFillCalls: () => fillCalls, getDrawCalls: () => drawCalls };
}

function makeBridgeWithFullTestGpu() {
  let passSubmits = 0;
  let renderPasses = 0;
  let writeTexCalls = 0;
  let triggerLost: (() => void) | null = null;
  const lostPromise = new Promise<{ reason?: string }>((resolve) => { triggerLost = () => resolve({ reason: 'destroyed' }); });
  const mockDevice: GpuDeviceLike = {
    queue: { writeBuffer() {}, writeTexture() { writeTexCalls += 1; }, copyExternalImageToTexture() {}, submit() { passSubmits += 1; } },
    createShaderModule: () => ({}),
    createBuffer: () => ({}),
    createSampler: () => ({}),
    createTexture: () => ({ createView: () => ({}), destroy() {} }),
    createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createBindGroup: () => ({}),
    importExternalTexture: () => ({}),
    createCommandEncoder: () => ({
      beginRenderPass: () => { renderPasses += 1; return { setPipeline() {}, setBindGroup() {}, draw() {}, end() {} }; },
      finish: () => ({}),
    }),
    lost: lostPromise,
  };
  const mockCtx = { configure() {}, getCurrentTexture: () => ({ createView: () => ({}) }) };
  const gpu = ExcatWebGpuCompositor.createForTest(mockDevice, mockCtx, 'bgra8unorm', true);
  const fakeSurface = { width: 320, height: 180 } as unknown as OffscreenCanvas;
  const bridge = new ExcatCompositorBridge();
  bridge.__setGpuForTest(gpu, fakeSurface);
  return { bridge, gpu, getPassSubmits: () => passSubmits, getRenderPasses: () => renderPasses, getWriteTexCalls: () => writeTexCalls, triggerLost: () => triggerLost?.() };
}

test('Bridge Routing: activeTransition runs native WebGPU dual-clip transition pass (zero Canvas2D fallback)', () => {
  excatHardwareChannel.resetForTest();
  setTierOverride('high');
  try {
    const { bridge, getPassSubmits, getRenderPasses } = makeBridgeWithFullTestGpu();
    const lA = makeLayer({ clipId: 'a', mediaId: 'ma' });
    const lB = makeLayer({ clipId: 'b', mediaId: 'mb' });
    const plan: FramePlan = {
      sequenceId: 'main', at: frameToTicks(10, FPS_PRESETS[4]), width: 320, height: 180, background: '#000',
      layers: [lA, lB],
      activeTransition: { effectId: 'transition:3d-cube', progress: 0.5, clipAId: 'a', clipBId: 'b', params: {} },
    };
    const fakeSrc = { __isExternalVideo: true, readyState: 4, videoWidth: 320, videoHeight: 180 } as unknown as CanvasImageSource;
    const { ctx } = makeFakeCtx();
    bridge.render(ctx, plan, () => fakeSrc);
    assert.equal(getPassSubmits(), 1, `Expected single queue.submit for A+B+Transition, got ${getPassSubmits()}`);
    assert.ok(getRenderPasses() >= 3, `Expected ClipA + ClipB + Transition passes >= 3, got ${getRenderPasses()}`);
    assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'webgpu-transition');
    assert.equal(excatHardwareChannel.getStats().lastFrameSubmits, 1);
  } finally {
    setTierOverride(null);
  }
});

test('Bridge Routing: nested subPlans execute directly inside WebGPU texture cache', () => {
  excatHardwareChannel.resetForTest();
  setTierOverride('mid');
  try {
    const { bridge, getPassSubmits, getRenderPasses } = makeBridgeWithFullTestGpu();
    const childPlan: FramePlan = {
      sequenceId: 'sub', at: 0 as FramePlan['at'], width: 320, height: 180, background: '#000',
      layers: [makeLayer({ clipId: 'childMedia', mediaId: 'mChild' })],
    };
    const plan: FramePlan = {
      sequenceId: 'main', at: 0 as FramePlan['at'], width: 320, height: 180, background: '#000',
      layers: [makeLayer({ clipId: 'subc', mediaId: 'seq:sub' })],
      subPlans: { 'sub@0': childPlan },
    };
    const fakeSrc = { width: 320, height: 180 } as unknown as CanvasImageSource;
    bridge.render(makeFakeCtx().ctx, plan, () => fakeSrc);
    assert.equal(getPassSubmits(), 1, `Expected single queue.submit for subcomp+parent, got ${getPassSubmits()}`);
    assert.ok(getRenderPasses() >= 2, `Expected subcomp + parent render passes >= 2, got ${getRenderPasses()}`);
  } finally {
    setTierOverride(null);
  }
});

test('Bridge Routing: stacked stylize, parameterized masks & crop run in webgpu-multipass (Canvas2D only when GPU unavailable)', () => {
  excatHardwareChannel.resetForTest();
  const stacked = makeLayer({
    stylizeEffects: [
      { instanceId: '1', effectId: 'fx:glitch', category: 'stylize', params: { intensity: 0.8 } },
      { instanceId: '2', effectId: 'fx:fisheye', category: 'stylize', params: { intensity: 0.6 } },
    ],
    masks: [{ instanceId: 'm1', effectId: 'mask:rect', category: 'mask', params: { cx: 0.25, feather: 0.1 } }],
    crop: { left: 0.05, top: 0.05, right: 0.95, bottom: 0.95 },
  });
  const mapped = buildGpuLayerUniforms(stacked, 640, 360);
  assert.equal(mapped.supported, true, 'Multi-pass WebGPU must support stacked stylize + parameterized mask + crop');
  assert.ok(mapped.extraPasses.length >= 3);

  const { bridge, getPassSubmits, getRenderPasses } = makeBridgeWithFullTestGpu();
  const plan: FramePlan = {
    sequenceId: 'main', at: 0 as FramePlan['at'], width: 640, height: 360, background: '#000',
    layers: [stacked],
  };
  const fakeSrc = { width: 640, height: 360 } as unknown as CanvasImageSource;
  bridge.render(makeFakeCtx().ctx, plan, () => fakeSrc);
  assert.equal(getPassSubmits(), 1);
  assert.ok(getRenderPasses() >= 4);
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'webgpu-multipass');

  // Verify Canvas2D fallback engages ONLY when GPU is absent
  const cpuOnly = new ExcatCompositorBridge();
  cpuOnly.render(makeFakeCtx().ctx, plan, () => fakeSrc);
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'canvas2d');
});

test('F3: uploadCurveLut1D skips identical curves, beforeWrite prevents W-a-R hazard, and device.lost falls back cleanly', async () => {
  excatHardwareChannel.resetForTest();
  const { bridge, gpu, getPassSubmits, getRenderPasses, getWriteTexCalls, triggerLost } = makeBridgeWithFullTestGpu();

  const curve = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) curve[i] = i;
  gpu.uploadCurveLut1D(curve);
  const wAfterFirst = getWriteTexCalls();
  gpu.uploadCurveLut1D(new Uint8Array(curve));
  assert.equal(getWriteTexCalls(), wAfterFirst, 'Identical curve should not re-upload');
  curve[10] = 200;
  gpu.uploadCurveLut1D(curve);
  assert.equal(getWriteTexCalls(), wAfterFirst + 1, 'Changed curve must upload once');

  // Queue W-a-R hazard: two tex2d renders using shared sourceTex in one un-flushed frame must auto-flush
  gpu.encoder.beginFrame();
  const u = new Float32Array(24);
  const fakeImg = { width: 100, height: 100 } as unknown as CanvasImageSource;
  gpu.renderBaseToView(fakeImg, u, gpu.getSwapchainView(), 'bgra8unorm');
  assert.equal(getPassSubmits(), 0);
  gpu.renderBaseToView(fakeImg, u, gpu.getSwapchainView(), 'bgra8unorm');
  assert.equal(getPassSubmits(), 1, 'beforeWrite must flush prior reader pass before copyExternalImageToTexture');
  gpu.flushFrame();
  assert.equal(getPassSubmits(), 2);
  assert.equal(getRenderPasses(), 2);

  // device.lost fallback
  const events: string[] = [];
  bridge.setBackendListener((b) => events.push(b));
  triggerLost();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(events[0], 'canvas2d');
  const plan: FramePlan = { sequenceId: 'm', at: 0 as FramePlan['at'], width: 320, height: 180, background: '#000', layers: [makeLayer()] };
  const fakeCtx = makeFakeCtx();
  bridge.render(fakeCtx.ctx, plan, () => fakeImg);
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'canvas2d');
  assert.ok(fakeCtx.getDrawCalls() >= 1);
});
