// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { FPS_PRESETS, frameToTicks } from '@/lib/excat/core/ticks';
import {
  easeOutBouncePenner,
  evalClubPulseBeat,
  evalDampedPendulum,
  evalHeartbeatLubDub,
  evalPivotPendulumArc,
  evalSpringDamped,
  evalSquashWobble,
} from '@/lib/excat/effects/animations/easing-physics';
import { evaluateClipMotion, listEffects } from '@/lib/excat/effects/index';
import { buildCoreExecutionProfile, ClosedLoopFrameGovernor } from '@/lib/excat/host/core-topology';
import { computePllPlaybackSync } from '@/lib/excat/media/video-pll-sync';
import type { FramePlan, PlannedLayer } from '@/lib/excat/render/frame-planner';
import { planLayerGpuPasses } from '@/lib/excat/render/gpu-pass-planner';
import { collectAllPlanMediaLayers } from '@/lib/excat/render/plan-media-collector';
import { ExcatWorkerPool, type PoolWorkerLike } from '@/lib/excat/workers/worker-pool';

function makeLayer(over: Partial<PlannedLayer> = {}): PlannedLayer {
  return {
    clipId: 'c1', laneId: 'v1', kind: 'media', mediaId: 'm1',
    sourceTime: 0 as PlannedLayer['sourceTime'], tInClip: 0 as PlannedLayer['tInClip'], progress: 0.5,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
    crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal',
    colorEffects: [], stylizeEffects: [], bodyEffects: [], particleEffects: [], masks: [],
    wipeLeft: 0, dipColor: null, dipAmount: 0, title: null,
    ...over,
  };
}

test('Per-Core Host Topology maps 2/4/8/16 cores to real Low/Mid/High & Auto Closed-Loop Governor', () => {
  const low8 = buildCoreExecutionProfile('low', false, 8);
  const mid8 = buildCoreExecutionProfile('mid', false, 8);
  const high16 = buildCoreExecutionProfile('high', false, 16);

  assert.equal(low8.targetFps, 30);
  assert.equal(low8.shaderLod, 0);
  assert.equal(low8.warmWorkerCount, 1);
  assert.equal(low8.playbackWorkerCap, 0);
  assert.equal(low8.maxLiveVideoSlots, 2);

  assert.equal(mid8.targetFps, 60);
  assert.equal(mid8.shaderLod, 1);
  assert.equal(mid8.warmWorkerCount, 3);
  assert.equal(mid8.playbackWorkerCap, 1);

  assert.equal(high16.targetFps, 120);
  assert.equal(high16.shaderLod, 2);
  assert.equal(high16.warmWorkerCount, 12);
  assert.equal(high16.playbackWorkerCap, 4);
  assert.equal(high16.maxLiveVideoSlots, 6);

  // Governor downsteps on sustained heavy frame times and recovers cleanly after 15 warmup + 90 cool frames
  const gov = new ClosedLoopFrameGovernor();
  for (let i = 0; i < 30; i += 1) gov.recordFrame(15.5, 16.6);
  assert.equal(gov.governorLevel, 1);
  assert.equal(gov.shouldPreemptWorkers(), true);
  for (let i = 0; i < 105; i += 1) gov.recordFrame(4.0, 16.6);
  assert.equal(gov.governorLevel, 0);
});

test('PLL Smooth Video Sync avoids hard GOP seeks in 35..240ms band & hard-seeks >240ms', () => {
  const dead = computePllPlaybackSync(1.02, 1.0, 1, false);
  assert.equal(dead.shouldHardSeek, false);
  assert.equal(dead.nextRate, 1);

  const behind = computePllPlaybackSync(1.0, 1.15, 1, false);
  assert.equal(behind.shouldHardSeek, false);
  assert.ok(behind.nextRate > 1.0 && behind.nextRate <= 1.08);

  const ahead = computePllPlaybackSync(1.18, 1.0, 1, false);
  assert.equal(ahead.shouldHardSeek, false);
  assert.ok(ahead.nextRate >= 0.92 && ahead.nextRate < 1.0);

  const bigJump = computePllPlaybackSync(1.0, 1.32, 1, false);
  assert.equal(bigJump.shouldHardSeek, true);
});

test('Persistent Warm ExcatWorkerPool reuses workers (zero cold respawn) and preempts during playback', async () => {
  let spawnCount = 0;
  let aborted = 0;
  const created: PoolWorkerLike[] = [];
  const pool = new ExcatWorkerPool(() => {
    spawnCount += 1;
    const w: PoolWorkerLike = {
      onmessage: null, onerror: null,
      postMessage(req) {
        if (req.type === 'abort') { aborted += 1; return; }
        const cachePath = req.type === 'proxy-transcode' ? req.fingerprint : 'ok';
        queueMicrotask(() => w.onmessage?.({ data: { type: 'proxy-done', cachePath, cached: true } } as MessageEvent));
      },
      terminate() {},
    };
    created.push(w);
    return w;
  });

  pool.syncProfile(buildCoreExecutionProfile('mid', false, 8));
  const r1 = await pool.enqueue({ type: 'proxy-transcode', projectId: 'p', sourceBlob: new Blob(['1']), fingerprint: 'fp1' });
  const r2 = await pool.enqueue({ type: 'proxy-transcode', projectId: 'p', sourceBlob: new Blob(['2']), fingerprint: 'fp2' });
  assert.equal(r1.type, 'proxy-done');
  assert.equal(r2.type, 'proxy-done');
  assert.equal(spawnCount, 1, 'sequential idle jobs must reuse the same warm worker');

  // Playback preemption (Low: cap=0 holds queue until paused)
  pool.syncProfile(buildCoreExecutionProfile('low', false, 4));
  pool.setPlaybackActive(true);
  let finished = false;
  const p = pool.enqueue({ type: 'proxy-transcode', projectId: 'p', sourceBlob: new Blob(['3']), fingerprint: 'fp3' }).then(() => { finished = true; });
  await Promise.resolve();
  assert.equal(finished, false, 'queued task must wait while playing on low tier');
  pool.setPlaybackActive(false);
  await p;
  assert.equal(finished, true);
  assert.equal(aborted, 0);
  pool.dispose();
});

test('Canonical Video-Editor Physics Animations & Multi-Pass Plan Collect Parity', () => {
  assert.equal(easeOutBouncePenner(0), 0);
  assert.equal(easeOutBouncePenner(1), 1);
  assert.ok(evalSpringDamped(0.18, 0.36, 15) > 1.0, 'underdamped Hooke spring must overshoot past 1.0 before settling');
  assert.equal(evalSpringDamped(1, 0.36, 15), 1);
  assert.ok(Math.abs(evalDampedPendulum(0.99, 25)) < Math.abs(evalDampedPendulum(0.01, 25)));

  // Physiological Heartbeat "lub-dub" has 2 distinct systolic peaks per cycle
  const peak1 = evalHeartbeatLubDub(0.14 / 1.25, 1.25, 0.12);
  const valley = evalHeartbeatLubDub(0.22 / 1.25, 1.25, 0.12);
  const peak2 = evalHeartbeatLubDub(0.30 / 1.25, 1.25, 0.12);
  assert.ok(peak1 > valley && peak2 > valley);
  assert.notEqual(peak1, evalClubPulseBeat(0.14 / 1.25, 2.0, 0.09));
  assert.ok(Math.abs(evalPivotPendulumArc(0.5, 6).dx) > 0);
  assert.ok(Math.abs(evalSquashWobble(0.4, 0.06).scaleMul - 1) > 0);

  // Strict outro window: anim:rgb-split-out silent at start, active near clip end
  const fx = [{ instanceId: 'o1', effectId: 'anim:rgb-split-out', category: 'animation' as const, params: { durationSec: 0.5, intensity: 1 } }];
  const mStart = evaluateClipMotion(0.1, 4.0, fx);
  const mEnd = evaluateClipMotion(3.7, 4.0, fx);
  assert.equal(mStart.dx, 0);
  assert.equal(mStart.opacityMul, 1);
  assert.ok(mEnd.opacityMul < 0.9);

  // Zero aliasOf or hidden across 100% of listEffects()
  for (const d of listEffects()) {
    assert.equal('aliasOf' in d, false, `Unexpected aliasOf on ${d.id}`);
    assert.equal('hidden' in d, false, `Unexpected hidden on ${d.id}`);
  }

  // Recursive media collector walks subPlans + activeTransition
  const childPlan: FramePlan = {
    sequenceId: 'sub', at: frameToTicks(0, FPS_PRESETS[4]), width: 640, height: 360, background: '#000',
    layers: [makeLayer({ clipId: 'subC', mediaId: 'subM' })],
  };
  const rootPlan: FramePlan = {
    sequenceId: 'main', at: frameToTicks(0, FPS_PRESETS[4]), width: 640, height: 360, background: '#000',
    layers: [makeLayer({ clipId: 'a', mediaId: 'mA' }), makeLayer({ clipId: 'seqHolder', mediaId: 'seq:sub' })],
    subPlans: { 'sub@0': childPlan },
  };
  const collected = collectAllPlanMediaLayers(rootPlan);
  assert.deepEqual(collected.map((l) => l.mediaId), ['mA', 'subM']);

  // Multi-pass GPU planner handles stacked stylize, curves, parameterized masks, crop, wipe, & dip
  setTierOverride('high');
  const richLayer = makeLayer({
    colorEffects: [{ instanceId: 'cv', effectId: 'color:curves', category: 'color', params: { midtone: 0.15, contrast: 0.2 } }],
    stylizeEffects: [
      { instanceId: 's1', effectId: 'fx:glitch', category: 'stylize', params: { intensity: 0.7 } },
      { instanceId: 's2', effectId: 'fx:halation', category: 'stylize', params: { intensity: 0.6 } },
    ],
    masks: [{ instanceId: 'mk', effectId: 'mask:rect', category: 'mask', params: { cx: 0.3, cy: 0.4, feather: 0.15 } }],
    crop: { left: 0.1, top: 0.05, right: 0.9, bottom: 0.95 },
  });
  const passPlan = planLayerGpuPasses(richLayer, 1280, 720, 1280, 720, 2);
  assert.equal(passPlan.supported, true);
  assert.ok(passPlan.extraPasses.length >= 4, `Expected multi-pass chain, got ${passPlan.extraPasses.length}`);
  assert.ok(passPlan.curveLut256 && passPlan.curveLut256.length === 256);
  setTierOverride(null);
});
