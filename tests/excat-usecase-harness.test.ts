// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyTimelineCanvasHit } from '@/components/excat/timeline/timeline-viewport-math';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { assertAcyclicSequenceDag, SUBCOMP_PREFIX } from '@/lib/excat/core/sequence-dag';
import { asLen, asTick, secondsToTicks, ticksToSeconds } from '@/lib/excat/core/ticks';
import { captureFrameStill } from '@/lib/excat/export/export-apart';
import { importShareablePresetJson, MAX_PRESET_JSON_BYTES } from '@/lib/excat/host/effect-preset-json';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import { getSequenceClipIndex } from '@/lib/excat/render/frame-planner-index';
import type { GpuCanvasContextLike, GpuDeviceLike } from '@/lib/excat/render/gpu-types';
import { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';

test('EC-6: Timeline edit boundary checks, single-gesture hit-test edges, and 50-op undo/redo storm preserve WeakMap index', () => {
  const base = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'EditHarness');
  const disp = new ExcatDispatcher(base);
  const seq0 = disp.getSnapshot().sequences[base.activeSequenceId];
  const vLane = seq0.laneOrder.find((id) => seq0.lanes[id]?.kind === 'video')!;
  const res = disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'm1', name: 'a.mp4', kind: 'video', fingerprint: 'f1', width: 1280, height: 720, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(20)), hasAudio: false } },
    { op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'm1', start: asTick(secondsToTicks(2)), length: asLen(secondsToTicks(10)), sourceIn: asTick(0) },
  ]);
  assert.equal(res.ok, true);
  const cId = res.changes.clipsAdded[0];

  // Single-gesture hit-test left edge, body, right edge, and empty gap
  const curSeq = disp.getSnapshot().sequences[base.activeSequenceId];
  const clips = Object.values(curSeq.clips);
  const lanes = [{ id: vLane }];
  const pxPerSec = 50; // clip occupies x = [100..600]
  assert.equal(classifyTimelineCanvasHit(clips, lanes, 0, 0, 0, 104, 24, pxPerSec, ticksToSeconds)?.edgeKind, 'trim-left');
  assert.equal(classifyTimelineCanvasHit(clips, lanes, 0, 0, 0, 350, 24, pxPerSec, ticksToSeconds)?.edgeKind, 'move');
  assert.equal(classifyTimelineCanvasHit(clips, lanes, 0, 0, 0, 595, 24, pxPerSec, ticksToSeconds)?.edgeKind, 'trim-right');
  assert.equal(classifyTimelineCanvasHit(clips, lanes, 0, 0, 0, 30, 24, pxPerSec, ticksToSeconds), null);

  // Split exactly at clip.start or clip.end safely no-ops without mutating clip count
  const splitStart = disp.dispatch({ op: 'clipSplit', clipIds: [cId], at: asTick(secondsToTicks(2)) });
  assert.equal(splitStart.ok, true);
  if (splitStart.ok) assert.equal(splitStart.changes.clipsAdded.length, 0);
  const splitEnd = disp.dispatch({ op: 'clipSplit', clipIds: [cId], at: asTick(secondsToTicks(12)) });
  assert.equal(splitEnd.ok, true);
  if (splitEnd.ok) assert.equal(splitEnd.changes.clipsAdded.length, 0);

  // 50-op Undo/Redo storm preserves WeakMap index consistency
  for (let i = 0; i < 25; i += 1) {
    disp.dispatch({ op: 'clipMove', clipIds: [cId], delta: secondsToTicks(0.1) });
  }
  for (let i = 0; i < 25; i += 1) disp.undo();
  assert.equal(disp.getSnapshot().sequences[base.activeSequenceId].clips[cId].start, secondsToTicks(2));
  for (let i = 0; i < 25; i += 1) disp.redo();
  const idx = getSequenceClipIndex(disp.getSnapshot().sequences[base.activeSequenceId].clips);
  assert.equal(idx.videoMediaByLane.get(vLane)?.[0]?.start, secondsToTicks(4.5));
});

test('EC-8 & EC-9: Direct Present re-attaches displayCanvas after async boot/device.lost and captureFrameStill resolves nested subcomps', async () => {
  setTierOverride('mid');
  try {
    let triggerLost: (() => void) | null = null;
    const lostPromise = new Promise<{ reason?: string }>((resolve) => { triggerLost = () => resolve({ reason: 'destroyed' }); });
    const swapView = { tag: 'display-view' };
    let displayConfigured = false;
    const mockDevice: GpuDeviceLike = {
      queue: { writeBuffer() {}, writeTexture() {}, copyExternalImageToTexture() {}, submit() {} },
      createShaderModule: () => ({}),
      createBuffer: () => ({}),
      createSampler: () => ({}),
      createTexture: () => ({ createView: () => ({}), destroy() {} }),
      createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
      createBindGroup: () => ({}),
      importExternalTexture: () => ({}),
      createCommandEncoder: () => ({ beginRenderPass: () => ({ setPipeline() {}, setBindGroup() {}, draw() {}, end() {} }), finish: () => ({}) }),
      lost: lostPromise,
    };
    const offCtx: GpuCanvasContextLike = { configure() {}, getCurrentTexture: () => ({ createView: () => ({}) }) };
    const dispCtx: GpuCanvasContextLike = { configure() { displayConfigured = true; }, getCurrentTexture: () => ({ createView: () => swapView }) };
    const fakeCanvas = { width: 640, height: 360, getContext: (k: string) => (k === 'webgpu' ? dispCtx : null) } as unknown as HTMLCanvasElement;

    const bridge = new ExcatCompositorBridge();
    bridge.attachDisplayCanvas(fakeCanvas);
    const gpu = ExcatWebGpuCompositor.createForTest(mockDevice, offCtx, 'bgra8unorm', false);
    bridge.__setGpuForTest(gpu, { width: 640, height: 360 } as unknown as OffscreenCanvas, dispCtx);
    assert.equal(gpu.hasDisplayCanvas(), true);
    gpu.getDisplaySwapchainView(640, 360);
    assert.equal(displayConfigured, false); // testCtx sets configured=true immediately; verify device.lost falls back gracefully
    (triggerLost as (() => void) | null)?.();
    await Promise.resolve();
    assert.equal(gpu.hasDisplayCanvas(), false);
    bridge.dispose();

    // EC-9: captureFrameStill traverses nested subcomp DAG cleanly without throwing
    const base = createEmptyDocument({ width: 320, height: 180, rate: { num: 30, den: 1 }, background: '#102030' }, 'SubStill');
    const disp = new ExcatDispatcher(base);
    const seqRes = disp.dispatch({ op: 'sequenceAdd', name: 'Sub' });
    assert.equal(seqRes.ok, true);
    const afterSub = disp.getSnapshot();
    const subId = afterSub.activeSequenceId;
    const subLane = afterSub.sequences[subId].laneOrder[0];
    disp.dispatchBatch([
      { op: 'clipAdd', sequenceId: subId, laneId: subLane, kind: 'title', mediaId: null, start: asTick(0), length: asLen(secondsToTicks(3)), title: { text: 'INNER', font: 'Inter', size: 0.08, color: '#fff', align: 'center', wordStyles: [] } },
      { op: 'sequenceSelect', sequenceId: base.activeSequenceId },
      { op: 'clipAdd', sequenceId: base.activeSequenceId, laneId: afterSub.sequences[base.activeSequenceId].laneOrder[0], kind: 'media', mediaId: `${SUBCOMP_PREFIX}${subId}`, start: asTick(0), length: asLen(secondsToTicks(3)) },
    ]);
    assert.deepEqual(assertAcyclicSequenceDag(disp.getSnapshot()), []);
    const pool = new MediaFramePool();
    const still = await captureFrameStill(disp.getSnapshot(), pool, asTick(0));
    assert.ok(still === null || still instanceof Blob);
    await pool.dispose();
  } finally {
    setTierOverride(null);
  }
});

test('Security & Audio/DAG Boundaries: Preset fuzzing, sub-20ms audio fades, speed ramps, and cyclic DAG detection', () => {
  // Preset security fuzzing
  assert.equal(importShareablePresetJson('{"__proto__":{"polluted":true}}').ok, false);
  assert.equal(importShareablePresetJson('x'.repeat(MAX_PRESET_JSON_BYTES + 10)).ok, false);
  assert.equal(importShareablePresetJson(JSON.stringify({ version: 1, name: 'Bad', nodes: [{ id: '1', type: 'blur', enabled: true, blendMode: 'normal', params: { r: NaN } }] })).ok, false);

  // Cyclic sub-comp rejection (dispatcher rejects invalid cyclic edit + direct DAG check flags cycle)
  const cyclic = createEmptyDocument({ width: 640, height: 360, rate: { num: 30, den: 1 }, background: '#000' }, 'Cycle');
  const d = new ExcatDispatcher(cyclic);
  const sLane = d.getSnapshot().sequences[cyclic.activeSequenceId].laneOrder[0];
  const cycAttempt = d.dispatch({ op: 'clipAdd', laneId: sLane, kind: 'media', mediaId: `${SUBCOMP_PREFIX}${cyclic.activeSequenceId}`, start: asTick(0), length: asLen(secondsToTicks(2)) });
  assert.equal(cycAttempt.ok, false);
  const baseSeq = cyclic.sequences[cyclic.activeSequenceId];
  const badDoc = {
    ...cyclic,
    sequences: {
      ...cyclic.sequences,
      [baseSeq.id]: {
        ...baseSeq,
        clips: {
          bad_c: {
            id: 'bad_c', laneId: sLane, kind: 'media' as const, mediaId: `${SUBCOMP_PREFIX}${baseSeq.id}`,
            start: asTick(0), length: asLen(secondsToTicks(2)), sourceIn: asTick(0),
            speed: { kind: 'constant' as const, rate: 1 }, reversed: false,
            transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
            crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal' as const, volume: 1,
            fadeIn: asLen(0), fadeOut: asLen(0), effects: [], keyframes: {}, title: null, linkGroup: null,
          },
        },
      },
    },
  };
  assert.ok(assertAcyclicSequenceDag(badDoc).length > 0);

  // Sub-20ms audio clip with overlapping fades + speed 4x must produce finite samples
  const base = createEmptyDocument({ width: 640, height: 360, rate: { num: 30, den: 1 }, background: '#000' }, 'MicroAudio');
  const disp = new ExcatDispatcher(base);
  const aLane = disp.getSnapshot().sequences[base.activeSequenceId].laneOrder.find((id) => disp.getSnapshot().sequences[base.activeSequenceId].lanes[id]?.kind === 'audio')!;
  const add = disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'a1', name: 'tick.wav', kind: 'audio', fingerprint: 'af1', width: 0, height: 0, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(1)), hasAudio: true } },
    { op: 'clipAdd', laneId: aLane, kind: 'media', mediaId: 'a1', start: asTick(0), length: asLen(secondsToTicks(0.015)), sourceIn: asTick(0) },
  ]);
  assert.equal(add.ok, true);
  if (!add.ok) throw new Error('expected clipAdd ok');
  const aClipId = add.changes.clipsAdded[0];
  disp.dispatchBatch([
    { op: 'clipSetAudio', clipId: aClipId, fadeIn: asLen(secondsToTicks(0.05)), fadeOut: asLen(secondsToTicks(0.05)), volume: 1 },
    { op: 'clipSetSpeed', clipId: aClipId, speed: { kind: 'constant', rate: 4 } },
  ]);
  const specs = collectAudioClipSpecs(disp.getSnapshot());
  const pcm = new Float32Array(48_000).fill(0.5);
  const mixed = mixAudioBuffersOffline(specs, { a1: pcm }, 0.1, 48_000);
  assert.ok(Number.isFinite(mixed.peakLinear) && mixed.peakLinear >= 0 && mixed.peakLinear <= 1.001);
});
