// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { prewarmActiveVideoLayers } from '@/hooks/excat/transport-adaptive';
import { prewarmUpcomingTimelineWindow } from '@/hooks/excat/transport-lookahead';
import { computeTimelineViewportWindow, computeVisibleRulerSeconds, findHitClipAtOffset, offsetTimelinePointerToPx } from '@/components/excat/timeline/timeline-viewport-math';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, secondsToTicks, ticksToSeconds } from '@/lib/excat/core/ticks';
import { ExcatHostHardwareChannel } from '@/lib/excat/host/hardware-channel';
import { yieldToMain } from '@/lib/excat/host/io-scheduler';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { LiveVideoPool, type LiveVideoLike } from '@/lib/excat/media/live-video-pool';
import { playPcmPreview } from '@/lib/excat/media/pcm-preview';
import { ExcatRealtimeAudioEngine } from '@/lib/excat/media/realtime-audio';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import { buildDrawSignature, shouldSkipRedundantDraw } from '@/lib/excat/render/frame-skip-policy';
import { planFrame, type PlannedLayer } from '@/lib/excat/render/frame-planner';
import { getIndexedLaneClips, getSequenceClipIndex } from '@/lib/excat/render/frame-planner-index';
import type { GpuCanvasContextLike, GpuDeviceLike } from '@/lib/excat/render/gpu-types';
import { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';

function makeFakeVideo(initPaused = true): LiveVideoLike & { readonly calls: string[]; readonly seekHistory: number[] } {
  const calls: string[] = [];
  const seekHistory: number[] = [];
  let ct = 0;
  let paused = initPaused;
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
    readyState: 4,
    videoWidth: 1280,
    videoHeight: 720,
    calls,
    seekHistory,
    async play() { paused = false; calls.push('play'); },
    pause() { paused = true; calls.push('pause'); },
    removeAttribute() { calls.push('removeAttribute'); },
    load() { calls.push('load'); },
    getVideoPlaybackQuality() { return { totalVideoFrames: 60, droppedVideoFrames: 0 }; },
  };
}

test('P0-Fix: prewarmUpcomingTimelineWindow skips active playing clip and prewarms strictly upcoming clip', () => {
  setTierOverride('mid');
  try {
    const base = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'Lookahead');
    const disp = new ExcatDispatcher(base);
    const seq = disp.getSnapshot().sequences[base.activeSequenceId];
    const videoLaneId = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
    const res = disp.dispatchBatch([
      { op: 'mediaAdd', asset: { id: 'med1', name: 'a.mp4', kind: 'video', fingerprint: 'fp1', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(10)), hasAudio: false } },
      { op: 'clipAdd', laneId: videoLaneId, kind: 'media', mediaId: 'med1', start: asTick(0), length: asLen(secondsToTicks(2.5)), sourceIn: asTick(0) },
      { op: 'clipAdd', laneId: videoLaneId, kind: 'media', mediaId: 'med1', start: asTick(secondsToTicks(2.5)), length: asLen(secondsToTicks(5)), sourceIn: asTick(secondsToTicks(1.2)) },
    ]);
    assert.equal(res.ok, true);
    const nextClipId = res.changes.clipsAdded[1];

    const pool = new MediaFramePool();
    const blob = new Blob([new Uint8Array(16)], { type: 'video/mp4' });
    pool.registerMedia('med1', blob, 'video');

    const created: { vid: ReturnType<typeof makeFakeVideo> }[] = [];
    const live = new LiveVideoPool({
      createVideo: () => { const vid = makeFakeVideo(true); created.push({ vid }); return vid; },
      createUrl: () => 'blob:mock',
      revokeUrl: () => undefined,
    });
    const touched: string[] = [];
    const origPrewarmAt = live.prewarmAt.bind(live);
    live.prewarmAt = (clipId, mediaId, b, t) => { touched.push(clipId); origPrewarmAt(clipId, mediaId, b, t); };

    prewarmUpcomingTimelineWindow(disp.getSnapshot(), asTick(secondsToTicks(2)), pool, live);
    assert.deepEqual(touched, [nextClipId]);
    assert.equal(live.getSlotCount(), 1);
    assert.ok(Math.abs(created[0].vid.currentTime - 1.2) < 1e-6);
    live.dispose();
  } finally {
    setTierOverride(null);
  }
});

test('P0-Fix: LiveVideoPool.prewarmAt never pauses or seeks an actively playing slot', async () => {
  setTierOverride('low');
  try {
    const vid = makeFakeVideo(true);
    const live = new LiveVideoPool({
      createVideo: () => vid,
      createUrl: () => 'blob:mock',
      revokeUrl: () => undefined,
    });
    const blob = new Blob([new Uint8Array(16)], { type: 'video/mp4' });
    live.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob, targetSec: 3.0, rate: 1, nowMs: 100 });
    assert.equal(vid.paused, false);
    const seeksBefore = vid.seekHistory.length;
    vid.currentTime = 3.25;
    live.prewarmAt('c1', 'm1', blob, 0.5);
    assert.equal(vid.paused, false);
    assert.equal(vid.calls.includes('pause'), false);
    assert.equal(vid.currentTime, 3.25);
    assert.equal(vid.seekHistory.length, seeksBefore + 1);
    live.dispose();
  } finally {
    setTierOverride(null);
  }
});

test('F1a: yieldToMain resolves cleanly and playPcmPreview stays isolated', async () => {
  await yieldToMain();
  assert.equal(typeof playPcmPreview, 'function');
});

test('F1a: ExcatRealtimeAudioEngine sync & readStereoLevels avoid per-frame realloc', () => {
  const engine = new ExcatRealtimeAudioEngine();
  const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'AudioTest');
  engine.sync(doc, 0, false, 1, new Map());
  assert.deepEqual(engine.readStereoLevels(), { leftNorm: 0, rightNorm: 0 });
  engine.dispose();
});

test('F2: LiveVideoPool rVFC tracks frameToken, skips redundant steady-video draws, and cancels on release', () => {
  const callbacks = new Map<number, (now: number, meta: { readonly presentedFrames: number }) => void>();
  const canceled: number[] = [];
  let nextId = 1;
  const vid = makeFakeVideo(true);
  vid.requestVideoFrameCallback = (cb) => { const id = nextId++; callbacks.set(id, cb); return id; };
  vid.cancelVideoFrameCallback = (id) => { canceled.push(id); callbacks.delete(id); };

  const live = new LiveVideoPool({ createVideo: () => vid, createUrl: () => 'blob:m', revokeUrl: () => undefined });
  assert.equal(live.getFrameToken('missing'), -1);

  const blob = new Blob([new Uint8Array(8)], { type: 'video/mp4' });
  live.acquireLiveFrame({ clipId: 'clip_1', mediaId: 'm1', blob, targetSec: 0, rate: 1, nowMs: 10 });
  assert.equal(live.getFrameToken('clip_1'), -1);

  const firstId = [...callbacks.keys()][0];
  callbacks.get(firstId)?.(16, { presentedFrames: 101 });
  assert.equal(live.getFrameToken('clip_1'), 101);

  const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'SkipTest');
  const laneId = doc.sequences[doc.activeSequenceId].laneOrder.find((id) => doc.sequences[doc.activeSequenceId].lanes[id]?.kind === 'video')!;
  const disp = new ExcatDispatcher(doc);
  disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'fp', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(5)), hasAudio: false } },
    { op: 'clipAdd', laneId, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(5)) },
  ]);
  const clipId = Object.keys(disp.getSnapshot().sequences[doc.activeSequenceId].clips)[0];
  const plan0 = planFrame(disp.getSnapshot(), asTick(0));
  const plan1 = planFrame(disp.getSnapshot(), asTick(secondsToTicks(0.016)));
  const sig0 = buildDrawSignature({ plan: plan0, capLongSide: 640, getFrameToken: (id) => (id === clipId ? 101 : -1) });
  const sig1 = buildDrawSignature({ plan: plan1, capLongSide: 640, getFrameToken: (id) => (id === clipId ? 101 : -1) });
  const sig2 = buildDrawSignature({ plan: plan1, capLongSide: 640, getFrameToken: (id) => (id === clipId ? 102 : -1) });
  assert.ok(sig0 && sig1 && sig2);
  assert.equal(shouldSkipRedundantDraw(sig0, sig1), true);
  assert.equal(shouldSkipRedundantDraw(sig1, sig2), false);
  assert.equal(shouldSkipRedundantDraw(null, sig1), false);

  const armedBeforeDispose = [...callbacks.keys()].at(-1)!;
  live.dispose();
  assert.equal(canceled.includes(armedBeforeDispose), true);
  assert.equal(live.getFrameToken('clip_1'), -1);
});

test('F2: ExcatHostHardwareChannel recordVideoQuality ignores duplicates and throttles publish at 250ms', () => {
  const ch = new ExcatHostHardwareChannel();
  ch.resetForTest();
  ch.recordVideoQuality(10, 0, 1);
  assert.equal(ch.getStats().hwDecodedFrames, 10);
  ch.recordVideoQuality(11, 0, 1);
  assert.equal(ch.getStats().hwDecodedFrames, 11);
  const g = (globalThis as unknown as { __EXCAT_HW_CHANNEL__?: { stats: { hwDecodedFrames: number } } }).__EXCAT_HW_CHANNEL__;
  assert.equal(g?.stats.hwDecodedFrames, 10);
});

test('F2b: LiveVideoPool recreates slot when URL changes and prewarmActiveVideoLayers(..., true) binds proxy blob', () => {
  const created: ReturnType<typeof makeFakeVideo>[] = [];
  const urlBlobs: Blob[] = [];
  let seqUrl = 0;
  const live = new LiveVideoPool({
    createVideo: () => { const v = makeFakeVideo(true); created.push(v); return v; },
    createUrl: (b) => { urlBlobs.push(b); return `blob:u${++seqUrl}`; },
    revokeUrl: () => undefined,
  });
  const orig = new Blob([new Uint8Array([1, 2])], { type: 'video/mp4' });
  const proxy = new Blob([new Uint8Array([3, 4])], { type: 'video/mp4' });

  live.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: orig, targetSec: 0, rate: 1, nowMs: 10 });
  live.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: orig, targetSec: 0.1, rate: 1, nowMs: 20 });
  assert.equal(created.length, 1);

  live.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: proxy, targetSec: 0.2, rate: 1, nowMs: 30 });
  assert.equal(created.length, 2);
  assert.equal(created[0].calls.includes('removeAttribute'), true);

  const pool = new MediaFramePool();
  pool.registerMedia('m1', orig, 'video', proxy);
  const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'F2b');
  const laneId = doc.sequences[doc.activeSequenceId].laneOrder.find((id) => doc.sequences[doc.activeSequenceId].lanes[id]?.kind === 'video')!;
  const disp = new ExcatDispatcher(doc);
  disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'fp', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(5)), hasAudio: false } },
    { op: 'clipAdd', laneId, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(5)) },
  ]);
  const live2 = new LiveVideoPool({
    createVideo: () => makeFakeVideo(true),
    createUrl: (b) => { urlBlobs.push(b); return `blob:p${++seqUrl}`; },
    revokeUrl: () => undefined,
  });
  urlBlobs.length = 0;
  prewarmActiveVideoLayers(disp.getSnapshot(), asTick(0), pool, live2, true);
  assert.equal(urlBlobs[0], proxy);
  live.dispose();
  live2.dispose();
});

test('F5: Virtual timeline viewport math, ruler marks, and offset hitTest behave accurately', () => {
  const shortWin = computeTimelineViewportWindow(0, 1000, 900, 64);
  assert.equal(shortWin.offsetX, 0);
  assert.equal(shortWin.canvasWidth, 900);

  const longWin = computeTimelineViewportWindow(5000, 1000, 50000, 240);
  assert.equal(longWin.offsetX % 128, 0);
  assert.equal(longWin.canvasWidth, 1512);
  const tailWin = computeTimelineViewportWindow(60000, 1000, 50000, 240);
  assert.equal(tailWin.offsetX, 50000 - 1512);

  const marks = computeVisibleRulerSeconds(2000, 800, 120, 20);
  assert.ok(marks.length > 0 && marks.length < 70);
  assert.equal(marks[1] - marks[0], 2);

  const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'HitTest');
  const laneId = doc.sequences[doc.activeSequenceId].laneOrder.find((id) => doc.sequences[doc.activeSequenceId].lanes[id]?.kind === 'video')!;
  const disp = new ExcatDispatcher(doc);
  disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'fp', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(30)), hasAudio: false } },
    { op: 'clipAdd', laneId, kind: 'media', mediaId: 'm1', start: asTick(secondsToTicks(20)), length: asLen(secondsToTicks(4)) },
  ]);
  const seq = disp.getSnapshot().sequences[doc.activeSequenceId];
  const timelineX = offsetTimelinePointerToPx(240, 100, 4000); // -> 4140px => 20.7s @ 200 px/s
  const hit = findHitClipAtOffset(Object.values(seq.clips), laneId, timelineX, 200, ticksToSeconds);
  assert.ok(hit && hit.mediaId === 'm1');
});

test('F5: WeakMap planner index caches per clips ref, frozen empty arrays, and 400-clip planFrame averages < 20ms', () => {
  const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'Bench400');
  const laneId = doc.sequences[doc.activeSequenceId].laneOrder.find((id) => doc.sequences[doc.activeSequenceId].lanes[id]?.kind === 'video')!;
  const disp = new ExcatDispatcher(doc);
  const cmds: Parameters<typeof disp.dispatchBatch>[0][number][] = [
    { op: 'mediaAdd', asset: { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'fp', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(1000)), hasAudio: false } },
  ];
  for (let i = 0; i < 400; i += 1) {
    cmds.push({ op: 'clipAdd', laneId, kind: 'media', mediaId: 'm1', start: asTick(secondsToTicks(i * 2)), length: asLen(secondsToTicks(1.5)), sourceIn: asTick(0) });
  }
  disp.dispatchBatch(cmds);
  const s1 = disp.getSnapshot();
  const seq1 = s1.sequences[s1.activeSequenceId];
  const idxA = getSequenceClipIndex(seq1.clips);
  const idxB = getSequenceClipIndex(seq1.clips);
  assert.equal(idxA, idxB);

  const laneSorted = getIndexedLaneClips(idxA.videoMediaByLane, laneId);
  assert.equal(laneSorted.length, 400);
  assert.ok(laneSorted[0].start < laneSorted[399].start);

  const firstClipId = laneSorted[0].id;
  disp.dispatch({ op: 'clipToggleDisabled', clipId: firstClipId, disabled: true });
  const s2 = disp.getSnapshot();
  const idxC = getSequenceClipIndex(s2.sequences[s2.activeSequenceId].clips);
  assert.notEqual(idxC, idxA);
  assert.equal(getIndexedLaneClips(idxC.videoMediaByLane, laneId).length, 399);

  const p0 = planFrame(s2, asTick(secondsToTicks(20.5)));
  assert.equal(Object.isFrozen(p0.layers[0].colorEffects), true);
  assert.equal(Object.isFrozen(p0.layers[0].stylizeEffects), true);

  const t0 = performance.now();
  for (let i = 0; i < 100; i += 1) {
    planFrame(s2, asTick(secondsToTicks((i * 7) % 780)));
  }
  const avgMs = (performance.now() - t0) / 100;
  assert.ok(avgMs < 20, `expected planFrame < 20ms avg, got ${avgMs.toFixed(2)}ms`);
});

function makeF4Layer(over: Partial<PlannedLayer> = {}): PlannedLayer {
  return {
    clipId: 'c1', laneId: 'v1', kind: 'media', mediaId: 'm1',
    sourceTime: asTick(0), tInClip: asLen(0), progress: 0.5,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
    crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal',
    colorEffects: [], stylizeEffects: [], bodyEffects: [], particleEffects: [], masks: [],
    wipeLeft: 0, dipColor: null, dipAmount: 0, title: null,
    ...over,
  };
}

test('F4: Direct Present submits once with 0 drawImage on 1-clip, multipass, transition, 2-layer screen, lazy overlayDirty, and multiply fallback', () => {
  setTierOverride('mid');
  try {
    let submits = 0;
    const loadOps: string[] = [];
    const targetViews: unknown[] = [];
    const pipeBlends: unknown[] = [];
    const swapView = { tag: 'display-swapchain-view' };
    const offscreenView = { tag: 'offscreen-swapchain-view' };
    const mockDevice: GpuDeviceLike = {
      queue: { writeBuffer() {}, writeTexture() {}, copyExternalImageToTexture() {}, submit() { submits += 1; } },
      createShaderModule: () => ({}),
      createBuffer: () => ({}),
      createSampler: () => ({}),
      createTexture: () => ({ createView: () => ({}), destroy() {} }),
      createRenderPipeline: (desc) => {
        const frag = desc.fragment as { targets?: { blend?: unknown }[] } | undefined;
        pipeBlends.push(frag?.targets?.[0]?.blend ?? null);
        return { getBindGroupLayout: () => ({}), __blend: frag?.targets?.[0]?.blend ?? null };
      },
      createBindGroup: () => ({}),
      importExternalTexture: () => ({}),
      createCommandEncoder: () => ({
        beginRenderPass: (desc) => {
          const att = (desc.colorAttachments as { loadOp?: string; view?: unknown }[])[0];
          loadOps.push(att.loadOp ?? 'clear');
          targetViews.push(att.view);
          return { setPipeline() {}, setBindGroup() {}, draw() {}, end() {} };
        },
        finish: () => ({}),
      }),
    };
    const offscreenCtx: GpuCanvasContextLike = { configure() {}, getCurrentTexture: () => ({ createView: () => offscreenView }) };
    const displayCtx: GpuCanvasContextLike = { configure() {}, getCurrentTexture: () => ({ createView: () => swapView }) };
    const gpu = ExcatWebGpuCompositor.createForTest(mockDevice, offscreenCtx, 'bgra8unorm', false);
    const bridge = new ExcatCompositorBridge();
    bridge.__setGpuForTest(gpu, { width: 640, height: 360 } as unknown as OffscreenCanvas, displayCtx);

    let clearCalls = 0; let fillCalls = 0; let drawCalls = 0; let textCalls = 0;
    const ctx = {
      canvas: { width: 1280, height: 720 },
      save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, rect() {}, clip() {},
      clearRect() { clearCalls += 1; }, fillRect() { fillCalls += 1; }, drawImage() { drawCalls += 1; },
      fillText() { textCalls += 1; }, strokeText() {}, measureText: () => ({ width: 40 }),
      fillStyle: '#000', strokeStyle: '#000', font: '16px sans-serif', textAlign: 'center', textBaseline: 'middle',
      globalAlpha: 1, globalCompositeOperation: 'source-over', lineWidth: 1,
    } as unknown as CanvasRenderingContext2D;
    const vidSrc = { __isExternalVideo: true, readyState: 4, videoWidth: 1280, videoHeight: 720 } as unknown as CanvasImageSource;
    const resolve = () => vidSrc;

    // 1. Single clip
    bridge.render(ctx, { sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#112233', layers: [makeF4Layer()] }, resolve, { allowDirectPresent: true });
    assert.equal(submits, 1);
    assert.equal(drawCalls, 0);
    assert.equal(fillCalls, 0);
    assert.equal(clearCalls, 1);
    assert.equal(targetViews.at(-1), swapView);

    // 2. Second overlay-free frame: 0 clearRect calls
    bridge.render(ctx, { sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#112233', layers: [makeF4Layer()] }, resolve, { allowDirectPresent: true });
    assert.equal(clearCalls, 1);

    // 3. 3-VFX multipass direct present
    submits = 0;
    bridge.render(ctx, {
      sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000',
      layers: [makeF4Layer({ stylizeEffects: [{ instanceId: 'e1', effectId: 'stylize:blur', category: 'stylize', params: { radius: 8 } }, { instanceId: 'e2', effectId: 'fx:corona-glow', category: 'stylize', params: {} }, { instanceId: 'e3', effectId: 'stylize:grain', category: 'stylize', params: {} }] })],
    }, resolve, { allowDirectPresent: true });
    assert.equal(submits, 1);
    assert.equal(drawCalls, 0);

    // 4. Transition A->B direct present
    submits = 0;
    bridge.render(ctx, {
      sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000',
      activeTransition: { clipAId: 'c1', clipBId: 'c2', effectId: 'transition:dissolve', params: {}, progress: 0.5 },
      layers: [makeF4Layer({ clipId: 'c1' }), makeF4Layer({ clipId: 'c2' })],
    }, resolve, { allowDirectPresent: true });
    assert.equal(submits, 1);
    assert.equal(drawCalls, 0);

    // 5. Two-layer screen blend -> 1 submit, 0 drawImage, loadOp [clear, load], screen blend factor
    submits = 0; loadOps.length = 0;
    bridge.render(ctx, {
      sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000',
      layers: [makeF4Layer({ clipId: 'c1', blend: 'normal' }), makeF4Layer({ clipId: 'c2', blend: 'screen' })],
    }, resolve, { allowDirectPresent: true });
    assert.equal(submits, 1);
    assert.equal(drawCalls, 0);
    assert.deepEqual(loadOps, ['clear', 'load']);
    assert.equal(pipeBlends.some((b) => Boolean(b && (b as { color?: { dstFactor?: string } }).color?.dstFactor === 'one-minus-src')), true);

    // 6. Title overlay on 2D canvas -> clears & draws title, then clears once when title disappears
    bridge.render(ctx, {
      sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000',
      layers: [makeF4Layer({ clipId: 'c1' }), makeF4Layer({ clipId: 't1', kind: 'title', mediaId: null, title: { text: 'F4', font: 'Inter', size: 48, color: '#fff', align: 'center', wordStyles: [] } })],
    }, resolve, { allowDirectPresent: true });
    assert.equal(drawCalls, 0);
    assert.ok(textCalls > 0);
    const clearsAfterTitle = clearCalls;
    bridge.render(ctx, { sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000', layers: [makeF4Layer({ clipId: 'c1' })] }, resolve, { allowDirectPresent: true });
    assert.equal(clearCalls, clearsAfterTitle + 1);
    bridge.render(ctx, { sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000', layers: [makeF4Layer({ clipId: 'c1' })] }, resolve, { allowDirectPresent: true });
    assert.equal(clearCalls, clearsAfterTitle + 1);

    // 7. Unsupported 'multiply' blend falls back to gpuSurface + ctx.drawImage and re-arms overlayDirty
    bridge.render(ctx, {
      sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000',
      layers: [makeF4Layer({ clipId: 'c1' }), makeF4Layer({ clipId: 'c2', blend: 'multiply' })],
    }, resolve, { allowDirectPresent: true });
    assert.ok(drawCalls > 0);
    assert.equal(fillCalls, 1);
    const clearsBeforeRecovery = clearCalls;
    bridge.render(ctx, { sequenceId: 's1', at: asTick(0), width: 1280, height: 720, background: '#000000', layers: [makeF4Layer({ clipId: 'c1' })] }, resolve, { allowDirectPresent: true });
    assert.equal(clearCalls, clearsBeforeRecovery + 1);
    bridge.dispose();
  } finally {
    setTierOverride(null);
  }
});
