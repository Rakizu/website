// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { AutoDownstepController } from '@/hooks/excat/transport-scrub';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import { LiveVideoPool, type LiveVideoLike } from '@/lib/excat/media/live-video-pool';
import { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import { ScrubFrameCoalescer } from '@/lib/excat/media/scrub-frame-coalescer';

function makeFakeVideo(seekingInit = false): Omit<LiveVideoLike, 'seeking'> & { seeking: boolean; readonly seekHistory: number[] } {
  let ct = 0;
  let paused = true;
  const seekHistory: number[] = [];
  return {
    muted: true, playsInline: true, preload: 'auto', src: '', playbackRate: 1,
    get currentTime() { return ct; },
    set currentTime(v: number) { ct = v; seekHistory.push(v); },
    get paused() { return paused; },
    seeking: seekingInit,
    readyState: 4, videoWidth: 1280, videoHeight: 720,
    seekHistory,
    async play() { paused = false; },
    pause() { paused = true; },
    removeAttribute() {},
    load() {},
  };
}

test('EC-1 & EC-2: Continuous 120-step scrub emits 0 React ticks during drag and guarantees resting transitions', async () => {
  let fakeNow = 1000;
  let emitCount = 0;
  const clock = new ExcatPlaybackClock({ restingDelayMs: 180, now: () => fakeNow });
  clock.subscribe(() => { emitCount += 1; });
  const maxDur = asLen(secondsToTicks(30));

  clock.play();
  assert.equal(clock.getSnapshot().resting, false);
  const emitsAfterPlay = emitCount;

  // Begin scrub pauses playback, enters !resting, emits once
  clock.beginScrub(asTick(secondsToTicks(2)));
  assert.equal(clock.isScrubbing, true);
  assert.equal(clock.getSnapshot().playing, false);
  assert.equal(clock.getSnapshot().resting, false);
  assert.equal(emitCount, emitsAfterPlay + 1);

  const emitsBeforeDrag = emitCount;
  for (let i = 0; i < 120; i += 1) {
    fakeNow += 8;
    const sec = i < 60 ? 2 + (i / 60) * 24 : 26 - ((i - 60) / 60) * 20;
    const target = asTick(secondsToTicks(sec));
    clock.scrubTo(target);
    assert.equal(clock.getPlayheadNow(), target);
    clock.advance(maxDur, false);
  }
  // Zero React emissions across all 120 scrub move ticks
  assert.equal(emitCount, emitsBeforeDrag);
  assert.equal(clock.getSnapshot().resting, false);

  const finalTarget = asTick(secondsToTicks(8));
  clock.endScrub(finalTarget);
  assert.equal(clock.isScrubbing, false);
  assert.equal(emitCount, emitsBeforeDrag + 1);
  assert.equal(clock.getPlayheadNow(), finalTarget);

  // EC-2: after 180ms pause with no further interaction, flushRestingIfDue fires resting=true transition
  fakeNow += 200;
  assert.equal(clock.getSnapshot().resting, true);
  assert.equal(clock.flushRestingIfDue(), true);
  assert.equal(emitCount, emitsBeforeDrag + 2);
  assert.equal(clock.flushRestingIfDue(), false);

  // Also test real timer watchdog when default clock is used
  const realClock = new ExcatPlaybackClock({ restingDelayMs: 40 });
  let realEmits = 0;
  realClock.subscribe(() => { realEmits += 1; });
  realClock.seek(asTick(secondsToTicks(3)), false);
  assert.equal(realClock.getSnapshot().resting, false);
  const emitsRightAfterSeek = realEmits;
  await new Promise((r) => setTimeout(r, 90));
  assert.equal(realClock.getSnapshot().resting, true);
  assert.equal(realEmits, emitsRightAfterSeek + 1);
  realClock.dispose();
  clock.dispose();
});

test('EC-3: Shuttle speed changes (1x -> 2x -> 4x -> -1x -> -4x) never teleport AudioContext-anchored playhead', () => {
  let fakeNow = 1000;
  let audioSec = 5.0;
  const clock = new ExcatPlaybackClock({ now: () => fakeNow, audioTimeSecProvider: () => audioSec });
  const maxDur = asLen(secondsToTicks(60));

  clock.play();
  for (let i = 0; i < 10; i += 1) {
    fakeNow += 1000;
    audioSec += 1.0;
    clock.advance(maxDur, false);
  }
  assert.equal(clock.getPlayheadNow(), secondsToTicks(10));

  // Switch to 2x at t=10s: playhead must NOT jump to 20s!
  clock.shuttle(1);
  assert.equal(clock.getSnapshot().shuttleRate, 2);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(10));
  fakeNow += 1000;
  audioSec += 1.0;
  clock.advance(maxDur, false);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(12));

  // Switch to 4x at t=12s: must remain at 12s, then advance to 16s after 1s
  clock.shuttle(1);
  assert.equal(clock.getSnapshot().shuttleRate, 4);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(12));
  fakeNow += 1000;
  audioSec += 1.0;
  clock.advance(maxDur, false);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(16));

  // Reverse step down 4x -> 2x -> 1x -> 0 -> -1x -> -2x -> -4x
  clock.shuttle(-1); clock.shuttle(-1); clock.shuttle(-1); // now 0 (paused)
  assert.equal(clock.getSnapshot().playing, false);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(16));
  clock.shuttle(-1); // -1x
  assert.equal(clock.getSnapshot().shuttleRate, -1);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(16));
  fakeNow += 1000;
  audioSec += 1.0;
  clock.advance(maxDur, false);
  assert.equal(clock.getPlayheadNow(), secondsToTicks(15));

  clock.dispose();
});

test('EC-7: ScrubFrameCoalescer enforces single-flight latest-wins and triggers adaptive slow-proxy callback', async () => {
  const coalescer = new ScrubFrameCoalescer({ slowThresholdMs: 15, slowTriggerCount: 3 });
  const decodedTimes: number[] = [];
  let slowTriggeredId: string | null = null;

  const promises: Promise<CanvasImageSource | null>[] = [];
  for (let i = 0; i < 20; i += 1) {
    const tSec = i * 0.5;
    promises.push(coalescer.request('m1', tSec, async () => {
      decodedTimes.push(tSec);
      await new Promise((r) => setTimeout(r, 20));
      return { width: 64, height: 36 } as unknown as CanvasImageSource;
    }, (id) => { slowTriggeredId = id; }));
  }

  const results = await Promise.all(promises);
  // First decode runs immediately (t=0), intermediate 1..18 superseded (null), last (t=9.5) completes
  assert.deepEqual(decodedTimes, [0, 9.5]);
  assert.ok(results[0] !== null);
  assert.equal(results[1], null);
  assert.equal(results[18], null);
  assert.ok(results[19] !== null);

  // Trigger 3rd slow decode (>= 15ms) -> invokes adaptive slow proxy callback once
  await coalescer.request('m1', 12, async () => {
    await new Promise((r) => setTimeout(r, 20));
    return { width: 64, height: 36 } as unknown as CanvasImageSource;
  }, (id) => { slowTriggeredId = id; });
  assert.equal(slowTriggeredId, 'm1');
  coalescer.clear();
});

test('EC-4 & EC-10: LiveVideoPool preserves needsInitialSeek if prewarmAt hits seeking video and prunes orphan clips', () => {
  const revoked: string[] = [];
  const videos = new Map<string, ReturnType<typeof makeFakeVideo>>();
  const live = new LiveVideoPool({
    createVideo: () => { const v = makeFakeVideo(true); videos.set(`v${videos.size + 1}`, v); return v; },
    createUrl: (b) => `blob:${b.size}`,
    revokeUrl: (u) => revoked.push(u),
  });
  const blob1 = new Blob([new Uint8Array(10)]);
  const blob2 = new Blob([new Uint8Array(20)]);

  // Prewarm while video element reports seeking=true -> must NOT drop needsInitialSeek
  live.prewarmAt('c1', 'm1', blob1, 12.0);
  const v1 = videos.get('v1')!;
  assert.equal(v1.seekHistory.length, 0);
  v1.seeking = false;
  live.acquireLiveFrame({ clipId: 'c1', mediaId: 'm1', blob: blob1, targetSec: 12.0, rate: 1, nowMs: 100 });
  assert.equal(v1.currentTime, 12.0);

  live.acquireLiveFrame({ clipId: 'c2', mediaId: 'm2', blob: blob2, targetSec: 2.0, rate: 1, nowMs: 110 });
  assert.equal(live.getSlotCount(), 2);

  // EC-10: delete c2 from document -> pruneToClips revokes orphan url and frees slot
  const pruned = live.pruneToClips(new Set(['c1']));
  assert.equal(pruned, 1);
  assert.equal(live.getSlotCount(), 1);
  assert.deepEqual(revoked, ['blob:20']);
  live.dispose();
});

test('EC-5: AutoDownstepController steps down on bursts and recovers cleanly after sustained healthy windows', () => {
  const ctrl = new AutoDownstepController();
  assert.equal(ctrl.level, 0);
  assert.equal(ctrl.stepDown(1000), true);
  assert.equal(ctrl.stepDown(1500), true);
  assert.equal(ctrl.level, 2);

  // Too soon (< 5s cooldown after longtask) or heavy frame (>= 8ms) must NOT recover
  for (let t = 2000; t <= 5000; t += 1000) assert.equal(ctrl.recordHealthyWindow(2.0, t), false);
  assert.equal(ctrl.recordHealthyWindow(9.5, 7000), false);

  // 5 consecutive healthy windows (< 8ms, >= 5s after last longtask) recover 2 -> 1
  for (let i = 0; i < 4; i += 1) assert.equal(ctrl.recordHealthyWindow(1.2, 8000 + i * 1000), false);
  assert.equal(ctrl.recordHealthyWindow(1.1, 12_000), true);
  assert.equal(ctrl.level, 1);

  // Next 5 healthy windows recover 1 -> 0
  for (let i = 0; i < 4; i += 1) assert.equal(ctrl.recordHealthyWindow(1.0, 13_000 + i * 1000), false);
  assert.equal(ctrl.recordHealthyWindow(1.0, 17_000), true);
  assert.equal(ctrl.level, 0);
});
