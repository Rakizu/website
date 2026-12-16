// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAdaptiveLongSide, scaleDimensionsToLongSide, stepDownQualityMode } from '@/hooks/excat/transport-adaptive';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import { ExcatIoScheduler } from '@/lib/excat/host/io-scheduler';
import { evictOpfsCacheIfNeeded, recordOpfsCacheAccess } from '@/lib/excat/host/opfs-quota-lru';
import { SmartRenderCacheManager } from '@/lib/excat/host/smart-render-cache';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';

test('H2 Adaptive Preview: low tier caps playing <= 640 and paused <= 1280 with aspect-safe scaling', () => {
  setTierOverride('low');
  try {
    const capPlay = resolveAdaptiveLongSide('auto', true, 0);
    const capPause = resolveAdaptiveLongSide('auto', false, 0);
    assert.equal(capPlay, 640);
    assert.equal(capPause, 1280);
    const scaled = scaleDimensionsToLongSide(1920, 1080, capPlay);
    assert.deepEqual(scaled, { width: 640, height: 360 });
    assert.equal(stepDownQualityMode('full'), 'half');
    assert.equal(stepDownQualityMode('auto'), 'half');
    assert.equal(stepDownQualityMode('half'), 'proxy');
  } finally {
    setTierOverride(null);
  }
});

test('H3 IO Scheduler: pauseBackground blocks idle work and resumes cleanly with tier concurrency cap', async () => {
  setTierOverride('low');
  try {
    const sched = new ExcatIoScheduler();
    sched.pauseBackground();
    const order: string[] = [];
    const job1 = sched.runScheduled(async () => { order.push('j1'); return 1; });
    const job2 = sched.runScheduled(async () => { order.push('j2'); return 2; });
    await Promise.resolve();
    assert.equal(sched.getActiveCount(), 0);
    assert.equal(order.length, 0);

    sched.resumeBackground();
    const [r1, r2] = await Promise.all([job1, job2]);
    assert.equal(r1 + r2, 3);
    assert.equal(order.length, 2);
  } finally {
    setTierOverride(null);
  }
});

test('H3 Storage & Smart Cache: low tier disables smart pre-render and enforces 1 GiB OPFS cap', async () => {
  setTierOverride('low');
  try {
    const smart = new SmartRenderCacheManager();
    const storage = new MemoryStorageAdapter();
    const doc = createEmptyDocument({ width: 1280, height: 720, rate: FPS_PRESETS[4], background: '#000' });
    const seq = doc.sequences[doc.activeSequenceId];
    const vLane = seq.laneOrder[1];
    const heavySeq = {
      ...seq,
      clips: {
        c1: {
          id: 'c1', laneId: vLane, kind: 'media' as const, mediaId: 'm1',
          start: asTick(0), length: asLen(secondsToTicks(2)), sourceIn: asTick(0),
          speed: { kind: 'constant' as const, rate: 1 }, reversed: false,
          transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
          crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal' as const,
          volume: 1, fadeIn: asLen(0), fadeOut: asLen(0), audioMuted: false,
          effects: [{ id: 'f1', effectId: 'body:electric-aura', enabled: true, params: {} }],
          keyframes: {}, title: null, linkGroup: null,
        },
      },
    };
    const count = await smart.runIdlePreRenderPass(heavySeq, async () => new Uint8Array([1, 2, 3]), storage, 'p_h3', Date.now() + 1000);
    assert.equal(count, 0, 'Smart pre-render must be disabled on low tier');

    await recordOpfsCacheAccess(storage, 'p_h3', 'projects/p_h3/cache/a.bin', 600 * 1024 * 1024, 1);
    await recordOpfsCacheAccess(storage, 'p_h3', 'projects/p_h3/cache/b.bin', 600 * 1024 * 1024, 2);
    const ev = await evictOpfsCacheIfNeeded(storage, 'p_h3', { usage: 100, quota: 10_000 });
    assert.deepEqual(ev.evictedPaths, ['projects/p_h3/cache/a.bin']);
    assert.ok(ev.remainingBytes <= 1024 * 1024 * 1024);
  } finally {
    setTierOverride(null);
  }
});
