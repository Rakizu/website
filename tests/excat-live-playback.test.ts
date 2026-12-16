// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { asLen, secondsToTicks } from '@/lib/excat/core/ticks';
import { excatHardwareChannel } from '@/lib/excat/host/hardware-channel';
import { buildPreviewSinkOpts } from '@/lib/excat/media/byte-lru';
import { LiveVideoPool, type LiveVideoLike } from '@/lib/excat/media/live-video-pool';
import { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';

function createMockVideo(): LiveVideoLike & { readonly seekHistory: number[]; readonly calls: string[]; setReady(r: number, w?: number, h?: number): void } {
  const seekHistory: number[] = [];
  const calls: string[] = [];
  let ct = 0;
  let paused = true;
  let readyState = 4;
  let videoWidth = 1280;
  let videoHeight = 720;
  return {
    muted: false,
    playsInline: false,
    preload: 'metadata',
    src: '',
    playbackRate: 1,
    seeking: false,
    get currentTime() { return ct; },
    set currentTime(v: number) { ct = v; seekHistory.push(v); },
    get paused() { return paused; },
    get readyState() { return readyState; },
    get videoWidth() { return videoWidth; },
    get videoHeight() { return videoHeight; },
    seekHistory,
    calls,
    setReady(r: number, w = 1280, h = 720) { readyState = r; videoWidth = w; videoHeight = h; },
    async play() { paused = false; calls.push('play'); },
    pause() { paused = true; calls.push('pause'); },
    removeAttribute() { calls.push('removeAttribute:src'); },
    load() { calls.push('load'); },
    getVideoPlaybackQuality() { return { totalVideoFrames: 120, droppedVideoFrames: 1 }; },
  };
}

test('ExcatHostHardwareChannel probes capabilities, delegates MethodChannel-style native bridge, and records stats', async () => {
  excatHardwareChannel.resetForTest();
  const caps = await excatHardwareChannel.probe(true);
  assert.equal(caps.transport, 'browser-ipc');

  const g = globalThis as unknown as { __EXCAT_NATIVE_HOST__?: { invoke: <T>(m: string, p?: Record<string, unknown>) => Promise<T> } };
  g.__EXCAT_NATIVE_HOST__ = {
    invoke: async <T>(method: string, params?: Record<string, unknown>) => ({ native: true, method, params }) as unknown as T,
  };
  try {
    const res = await excatHardwareChannel.invoke<{ native: boolean; method: string }>('decoder.open', { path: '/tmp/a.mov' });
    assert.equal(res.native, true);
    assert.equal(res.method, 'decoder.open');
  } finally {
    delete g.__EXCAT_NATIVE_HOST__;
  }
  excatHardwareChannel.recordRenderPath('webgpu-external-0copy');
  excatHardwareChannel.recordVideoQuality(180, 0, 1);
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'webgpu-external-0copy');
  assert.equal(excatHardwareChannel.getStats().hwDecodedFrames, 180);
});

test('LiveVideoPool applies 140ms anti-seek deadband, low-tier LRU eviction (2 slots), and clean ObjectURL disposal', () => {
  setTierOverride('low');
  const created: ReturnType<typeof createMockVideo>[] = [];
  const revoked: string[] = [];
  let urlSeq = 0;
  const pool = new LiveVideoPool({
    createVideo: () => { const v = createMockVideo(); created.push(v); return v; },
    createUrl: () => `blob:mock/${++urlSeq}`,
    revokeUrl: (u) => { revoked.push(u); },
  });

  const blobA = new Blob(['a']);
  const blobB = new Blob(['b']);
  const blobC = new Blob(['c']);

  const v1 = pool.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: blobA, targetSec: 1.0, rate: 1, nowMs: 100 });
  assert.ok(v1);
  assert.equal(created[0].seekHistory.length, 1);

  // Small drift (35 ms) within 140 ms deadband must NOT trigger seek.
  created[0].currentTime = 1.035;
  created[0].seekHistory.length = 0;
  const v1b = pool.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: blobA, targetSec: 1.0, rate: 1, nowMs: 116 });
  assert.ok(v1b);
  assert.equal(created[0].seekHistory.length, 0);

  // Large drift (260 ms) triggers resync seek.
  pool.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: blobA, targetSec: 1.3, rate: 1, nowMs: 400 });
  assert.equal(created[0].seekHistory.length, 1);

  // Low tier allows max 2 slots; adding c2 + c3 evicts c1 cleanly.
  pool.acquireLiveFrame({ clipId: 'c2', mediaId: 'm2', blob: blobB, targetSec: 0, rate: 1, nowMs: 420 });
  pool.acquireLiveFrame({ clipId: 'c3', mediaId: 'm3', blob: blobC, targetSec: 0, rate: 1, nowMs: 440 });
  assert.equal(pool.getSlotCount(), 2);
  assert.ok(created[0].calls.includes('pause') && created[0].calls.includes('removeAttribute:src'));

  pool.dispose();
  assert.equal(pool.getSlotCount(), 0);
  assert.equal(revoked.length, 3);
  setTierOverride(null);
});

test('ExcatWebGpuCompositor uses zero-copy importExternalTexture for external video and caches tex2d BindGroup', async () => {
  excatHardwareChannel.resetForTest();
  let importCalls = 0;
  let copyTexCalls = 0;
  let createBindGroupCalls = 0;
  const mockDevice = {
    queue: {
      writeBuffer() {},
      writeTexture() {},
      copyExternalImageToTexture() { copyTexCalls += 1; },
      submit() {},
    },
    createShaderModule: () => ({}),
    createBuffer: () => ({}),
    createSampler: () => ({}),
    createTexture: () => ({ createView: () => ({}), destroy() {} }),
    createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createBindGroup: () => { createBindGroupCalls += 1; return {}; },
    importExternalTexture: () => { importCalls += 1; return {}; },
    createCommandEncoder: () => ({
      beginRenderPass: () => ({ setPipeline() {}, setBindGroup() {}, draw() {}, end() {} }),
      finish: () => ({}),
    }),
  };
  const mockCtx = { configure() {}, getCurrentTexture: () => ({ createView: () => ({}) }) };
  const CompClass = ExcatWebGpuCompositor as unknown as {
    new (d: unknown, c: unknown, p: unknown, ep: unknown, s: unknown, ub: unknown, lt: unknown): ExcatWebGpuCompositor;
  };
  const comp = new CompClass(mockDevice, mockCtx, { getBindGroupLayout: () => ({}) }, { getBindGroupLayout: () => ({}) }, {}, {}, { createView: () => ({}), destroy() {} });
  const uniforms = new Float32Array(24);

  const extSrc = { __isExternalVideo: true, readyState: 4, videoWidth: 1280, videoHeight: 720 } as unknown as CanvasImageSource;
  comp.renderLayerUniforms(extSrc, uniforms);
  assert.equal(importCalls, 1);
  assert.equal(copyTexCalls, 0);
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'webgpu-external-0copy');

  // Static canvas source reuses cached BindGroup across frames.
  const canvasSrc = { width: 640, height: 360 } as unknown as CanvasImageSource;
  const bgBeforeTex2d = createBindGroupCalls;
  comp.renderLayerUniforms(canvasSrc, uniforms);
  comp.renderLayerUniforms(canvasSrc, uniforms);
  assert.equal(copyTexCalls, 2);
  assert.equal(createBindGroupCalls - bgBeforeTex2d, 1, 'tex2d BindGroup must be cached across same-size frames');
  assert.equal(excatHardwareChannel.getStats().activeRenderPath, 'webgpu-tex2d');
});

test('ExcatPlaybackClock re-anchors smoothly when AudioContext transitions null -> running, and buildPreviewSinkOpts prefers hardware', () => {
  let fakeNow = 1000;
  let audioSec: number | null = null;
  const clock = new ExcatPlaybackClock({ now: () => fakeNow, audioTimeSecProvider: () => audioSec });
  const maxDur = asLen(secondsToTicks(10));

  clock.play();
  fakeNow += 50;
  const s1 = clock.advance(maxDur);
  assert.equal(s1.playhead, secondsToTicks(0.05));

  // AudioContext finishes resume() and reports non-zero hardware clock at t=100ms.
  fakeNow += 50;
  audioSec = 1.25;
  const s2 = clock.advance(maxDur);
  assert.equal(s2.playhead, secondsToTicks(0.1), 're-anchoring must not jump backwards or freeze');

  fakeNow += 100;
  audioSec = 1.35;
  const s3 = clock.advance(maxDur);
  assert.equal(s3.playhead, secondsToTicks(0.2));

  const opts = buildPreviewSinkOpts(1920, 1080, 640, true);
  assert.equal(opts.decoderOptions.hardwareAcceleration, 'prefer-hardware');
  assert.equal(opts.decoderOptions.optimizeForLatency, true);
});

test('ExcatCompositorBridge Strict Mode dispose() resets initialization state so remount cleanly re-initializes', async () => {
  const bridge = new ExcatCompositorBridge();
  const mockGpu = { dispose() {} } as unknown as ExcatWebGpuCompositor;
  const mockSurf = {} as unknown as OffscreenCanvas;
  bridge.__setGpuForTest(mockGpu, mockSurf);
  assert.equal(await bridge.ensureInitialized(), 'webgpu');

  // Strict Mode cleanup disposes the first instance; remount must re-probe cleanly instead of returning stale 'webgpu'.
  bridge.dispose();
  assert.equal(bridge.backend, 'canvas2d');
  const remountBackend = await bridge.ensureInitialized();
  assert.equal(remountBackend, 'canvas2d');
});
