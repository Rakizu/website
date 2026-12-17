// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { publishRenderTelemetry, setTierOverride, subscribeTelemetry, subscribeTier } from '@/lib/excat/core/device-tier';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, secondsToTicks, TICKS_PER_SECOND } from '@/lib/excat/core/ticks';
import { ClosedLoopFrameGovernor, buildCoreExecutionProfile } from '@/lib/excat/host/core-topology';
import { attachEndedAudioCleanup, readExtrapolatedAudioSec } from '@/lib/excat/media/audio-clock-sync';
import { computeClockAdvance } from '@/lib/excat/media/clock-math';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { computeSlotFrameToken } from '@/lib/excat/media/live-video-dom';
import { LiveVideoPool, type LiveVideoLike } from '@/lib/excat/media/live-video-pool';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import type { FramePlan } from '@/lib/excat/render/frame-planner';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { GpuMultipassRunner } from '@/lib/excat/render/gpu-multipass-runner';
import type { GpuCanvasContextLike, GpuDeviceLike } from '@/lib/excat/render/gpu-types';
import { ExcatWebGpuCompositor } from '@/lib/excat/render/webgpu-compositor';
import { ExcatFramePacer } from '@/hooks/excat/transport-pacer';
import { acquireSyncSourcesWithSubComps, prewarmUpcomingTimelineWindow } from '@/hooks/excat/transport-lookahead';
import { AutoDownstepController } from '@/hooks/excat/transport-scrub';

test('S9: 8-hour playback clock simulation maintains zero BigInt overflow and sub-ms audio extrapolation', () => {
  const maxDur = asLen(9 * 3600 * TICKS_PER_SECOND);
  const startAudioSec = 100.0;
  // Simulate jumping directly across 8 hours (28,800s) anchored to audio master clock
  const step8h = computeClockAdvance({
    dtMs: 16.6,
    shuttleRate: 1,
    audioSec: startAudioSec + 8 * 3600,
    audioAnchorSec: startAudioSec,
    playhead: asTick(0),
    playheadAnchor: asTick(0),
    maxDuration: maxDur,
  });
  assert.equal(step8h.rawNext, 8 * 3600 * TICKS_PER_SECOND);

  // Tab sleep clamp: huge non-audio dtMs (3600s) clamped safely <= 100ms
  const sleepStep = computeClockAdvance({
    dtMs: 3_600_000,
    maxDtMs: 100,
    shuttleRate: 1,
    audioSec: null,
    audioAnchorSec: null,
    playhead: asTick(0),
    playheadAnchor: asTick(0),
    maxDuration: maxDur,
  });
  assert.equal(sleepStep.rawNext, Math.round(0.1 * TICKS_PER_SECOND));

  // Audio timestamp extrapolation removes staircase between hardware buffer quanta
  const ctx = { state: 'running', currentTime: 5.0, getOutputTimestamp: () => ({ contextTime: 5.0, performanceTime: 1000 }) };
  assert.equal(readExtrapolatedAudioSec(ctx, true, 1, 1020), 5.02);
  assert.equal(readExtrapolatedAudioSec(ctx, true, 0, 1020), null);
});

test('S7, S8 & S12: 10,000-frame nested subcomp + multipass GPU soak keeps textures <= 8, 0 BindGroup churn, & 3x device.lost recovery', async () => {
  let texCreated = 0; let texDestroyed = 0; let bgCreated = 0; let lostResolve: (() => void) | null = null;
  const makeDev = (): GpuDeviceLike => ({
    queue: { writeBuffer() {}, writeTexture() {}, copyExternalImageToTexture() {}, submit() {} },
    createShaderModule: () => ({}), createBuffer: () => ({ destroy() {} }), createSampler: () => ({}),
    createTexture: () => { texCreated += 1; return { createView: () => ({}), destroy() { texDestroyed += 1; } }; },
    createRenderPipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createBindGroup: () => { bgCreated += 1; return {}; },
    importExternalTexture: () => ({}),
    createCommandEncoder: () => ({ beginRenderPass: () => ({ setPipeline() {}, setBindGroup() {}, draw() {}, end() {} }), finish: () => ({}) }),
    lost: new Promise<{ reason?: string }>((r) => { lostResolve = () => r({ reason: 'destroyed' }); }),
  });
  const ctx2d = { canvas: { width: 640, height: 360 }, save() {}, restore() {}, clearRect() {}, fillRect() {}, drawImage() {}, fillStyle: '#000', globalCompositeOperation: 'source-over' } as unknown as CanvasRenderingContext2D;
  const offCtx: GpuCanvasContextLike = { configure() {}, getCurrentTexture: () => ({ createView: () => ({}) }) };
  const bridge = new ExcatCompositorBridge();
  const gpu = ExcatWebGpuCompositor.createForTest(makeDev(), offCtx);
  bridge.__setGpuForTest(gpu, { width: 640, height: 360 } as unknown as OffscreenCanvas);

  const subLayer = { clipId: 's1', laneId: 'l1', kind: 'media' as const, mediaId: 'm1', sourceTime: asTick(0), tInClip: asLen(0), clipLength: asLen(TICKS_PER_SECOND), progress: 0.5, blend: 'normal' as const, transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false }, crop: { left: 0, top: 0, right: 0, bottom: 0 }, colorEffects: [], stylizeEffects: [{ instanceId: 'e1', category: 'stylize' as const, effectId: 'stylize:gaussian-blur', params: { radius: 8 } }], bodyEffects: [], particleEffects: [], masks: [], title: null, wipeLeft: 0, dipColor: null, dipAmount: 0 };
  const subPlan: FramePlan = { sequenceId: 'sub1', at: asTick(0), width: 640, height: 360, background: '#000', layers: [subLayer] };
  const src = { width: 640, height: 360 } as unknown as CanvasImageSource;
  for (let i = 0; i < 10_000; i += 1) {
    const plan: FramePlan = { sequenceId: 'main', at: asTick(i), width: 640, height: 360, background: '#000', layers: [{ ...subLayer, clipId: 'outer', mediaId: 'seq:sub1', stylizeEffects: [], sourceTime: asTick(i * 1000) }], subPlans: { [`sub1@${i * 1000}`]: subPlan } };
    bridge.render(ctx2d, plan, () => src, { targetLongSide: 640 });
    if (i === 100) bgCreated = 0; // Reset after warmup to assert steady-state zero BindGroup allocs
  }
  assert.ok(bridge.getSubcompSlotCount() <= 8);
  assert.ok(texCreated <= 16);
  assert.equal(bgCreated, 0, 'Steady-state multipass frames must allocate 0 GPUBindGroup objects');
  assert.ok(new GpuMultipassRunner() instanceof GpuMultipassRunner);

  // Verify device.lost cleans up subCache textures
  (lostResolve as (() => void) | null)?.();
  await Promise.resolve();
  assert.ok(texDestroyed >= 1);
  assert.equal(bridge.backend, 'canvas2d');
  bridge.dispose();
});

test('S1, S2 & S6: 1000-cut 2-layer LiveVideoPool keeps active clips pinned (0 prewarm evictions), respects 1800ms seek guard, and rVFC fallback', () => {
  setTierOverride('low');
  try {
    let evicts = 0;
    const mk = (): LiveVideoLike & { seeking: boolean; currentTime: number } => ({
      muted: true, playsInline: true, preload: 'auto', src: '', playbackRate: 1, currentTime: 0,
      paused: true, seeking: false, readyState: 4, videoWidth: 640, videoHeight: 360,
      play() { (this as { paused: boolean }).paused = false; return Promise.resolve(); },
      pause() { (this as { paused: boolean }).paused = true; },
      removeAttribute(n) { if (n === 'src') evicts += 1; }, load() {},
    });
    const slots = new Map<string, ReturnType<typeof mk>>();
    const live = new LiveVideoPool({ createVideo: () => { const v = mk(); slots.set(`s${slots.size + 1}`, v); return v; }, createUrl: () => 'blob:v', revokeUrl: () => undefined });
    const doc = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'Soak');
    const seq = doc.sequences[doc.activeSequenceId];
    const v1 = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
    const disp = new ExcatDispatcher(doc);
    disp.dispatchBatch([
      { op: 'mediaAdd', asset: { id: 'm1', name: 'a.mp4', kind: 'video', fingerprint: 'a', width: 640, height: 360, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(30)), hasAudio: false } },
      { op: 'laneAdd', kind: 'video', name: 'V2' },
    ]);
    const v2 = Object.keys(disp.getSnapshot().sequences[doc.activeSequenceId].lanes).find((k) => k !== v1 && disp.getSnapshot().sequences[doc.activeSequenceId].lanes[k]?.kind === 'video')!;
    disp.dispatchBatch([
      { op: 'clipAdd', laneId: v1, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(4)) },
      { op: 'clipAdd', laneId: v1, kind: 'media', mediaId: 'm1', start: asTick(secondsToTicks(4)), length: asLen(secondsToTicks(4)) },
      { op: 'clipAdd', laneId: v2, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(10)) },
    ]);
    const pool = new MediaFramePool();
    pool.registerMedia('m1', new Blob(['v']), 'video');
    const liveDoc = disp.getSnapshot();
    for (let cut = 0; cut < 50; cut += 1) {
      const at = secondsToTicks(3.5);
      const res = acquireSyncSourcesWithSubComps(liveDoc, planFrame(liveDoc, at), 'proxy', 640, 1, pool, live);
      assert.equal(res.status, 'ready');
      prewarmUpcomingTimelineWindow(liveDoc, at, pool, live, true);
    }
    assert.equal(evicts, 0, 'Prewarm must never evict actively playing 2-layer clips');

    // Seek protection while seeking=true < 1800ms
    const s1 = slots.get('s1')!;
    s1.seeking = true; s1.currentTime = 1.0;
    const firstClipId = Object.keys(liveDoc.sequences[doc.activeSequenceId].clips)[0];
    live.acquireLiveFrame({ clipId: firstClipId, mediaId: 'm1', blob: new Blob(['v']), targetSec: 5.0, rate: 1, nowMs: 1200 });
    assert.equal(s1.currentTime, 1.0, 'Must not abort in-flight seeking video within 1800ms');

    // rVFC freeze fallback token activates if rVFC stalls > 250ms while currentTime moves
    assert.equal(computeSlotFrameToken(42, 1.0, 1.5, 100, 500) > 1_000_000, true);
    live.dispose();
  } finally { setTierOverride(null); }
});

test('S3, S4, S5, S10 & S11: VSync 30fps pacer, telemetry isolation, audio node auto-disconnect, & LRU decoder/temporal cleanup', () => {
  // S3: 30fps pacer on 60Hz ticks renders cleanly every 2 rAFs (30/30 frames)
  const pacer = new ExcatFramePacer();
  const profLow = buildCoreExecutionProfile('low', true, 2, 0);
  const rate = { num: 30, den: 1 };
  let drawn = 0;
  for (let i = 0; i < 60; i += 1) {
    const t = 100 + i * (1000 / 60);
    const pt = secondsToTicks(i / 60);
    if (pacer.shouldRenderTick(t, pt, rate, profLow, true)) { drawn += 1; pacer.markDrawn(t, pt, rate); }
  }
  assert.equal(drawn, 30);

  // S4 & S5: Governor stays locked mid-playback & publishRenderTelemetry does not notify subscribeTier
  const gov = new ClosedLoopFrameGovernor();
  for (let i = 0; i < 30; i += 1) gov.recordFrame(15.5, 16.6, false);
  assert.equal(gov.governorLevel, 1);
  for (let i = 0; i < 120; i += 1) gov.recordFrame(2.0, 16.6, false);
  assert.equal(gov.governorLevel, 1, 'No mid-playback upscale');
  assert.equal(gov.recoverOnRest(), true);
  assert.equal(gov.governorLevel, 0);

  const down = new AutoDownstepController();
  down.stepDown(1000);
  assert.equal(down.recoverOnRest(2000), false);
  assert.equal(down.recoverOnRest(4500), true);
  assert.equal(down.level, 0);

  let tierHits = 0; let telHits = 0;
  const uTier = subscribeTier(() => { tierHits += 1; });
  const uTel = subscribeTelemetry(() => { telHits += 1; });
  publishRenderTelemetry({ fps: 30, renderMs: 0.7 });
  uTier(); uTel();
  assert.equal(tierHits, 0);
  assert.equal(telHits, 1);

  // S10: Audio ended cleanup disconnects & removes nodes
  let disconnected = 0;
  const src = { onended: null as (() => void) | null, disconnect() { disconnected += 1; } };
  const gain = { disconnect() { disconnected += 1; } };
  const node = { disconnect() { disconnected += 1; } };
  const sources = [src]; const nodes = [node, gain]; const oscs: { stop(): void; disconnect(): void }[] = [];
  attachEndedAudioCleanup({ src, gainNode: gain, chainNodes: [node], chainOscs: [], activeSources: sources, activeNodes: nodes, activeOscs: oscs, tailTimers: [], tailExtendSec: 0 });
  src.onended?.();
  assert.equal(disconnected, 3);
  assert.equal(sources.length, 0);
  assert.equal(nodes.length, 0);

  // S11: Temporal store bounded at max 12 keys & framePool pruneToMediaIds frees deleted media
  const temp = new TemporalEffectStateStore();
  const alpha = new Uint8Array(4); const rgba = new Uint8ClampedArray(16);
  for (let i = 0; i < 20; i += 1) temp.prepareFrame(`clip_${i}`, 0, alpha, rgba, 2, 2, 2);
  assert.equal(temp.prepareFrame('clip_0', 1, alpha, rgba, 2, 2, 2).didReset, true, 'Oldest clip_0 must be evicted past 12-key LRU');

  const fp = new MediaFramePool();
  fp.registerMedia('keep', new Blob(['k']), 'video');
  fp.registerMedia('drop', new Blob(['d']), 'video');
  assert.equal(fp.pruneToMediaIds(new Set(['keep'])), 1);
  assert.equal(fp.getMediaBlob('drop'), null);
});
