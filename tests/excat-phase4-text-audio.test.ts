import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks, ticksPerFrame } from '@/lib/excat/core/ticks';
import type { MediaAsset, TitleSpec } from '@/lib/excat/core/types';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import { timeStretchPcm } from '@/lib/excat/media/pitch-stretch';
import { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import { computeShapeBounds, FUNCTIONAL_OVERLAY_SHAPES } from '@/lib/excat/text/shape-renderer';
import { computeTitleLayout, resolveWordStyleRuns } from '@/lib/excat/text/title-layout';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('computeTitleLayout preserves 720p vs 4K fractional bounds and resolveWordStyleRuns preserves full string', () => {
  const title: TitleSpec = {
    text: 'SMPIT Thoriqul Jannah\nUnggul Berprestasi',
    font: 'Inter',
    size: 0.06,
    color: '#FFFFFF',
    align: 'center',
    wordStyles: [
      { from: 0, to: 5, color: '#C79A45', weight: 800, scale: 1.15 },
      { from: 6, to: 14, color: '#1B45B4' },
    ],
  };

  const runs = resolveWordStyleRuns(title.text, title.color, title.wordStyles);
  assert.equal(runs.map((r) => r.text).join(''), title.text);
  assert.equal(runs[0].color, '#C79A45');

  const hd = computeTitleLayout(title, 1280, 720);
  const uhd = computeTitleLayout(title, 3840, 2160);
  assert.ok(hd.overscanPx > 0);
  assert.ok(Math.abs(hd.boundsFrac.width - uhd.boundsFrac.width) <= 0.01);
  assert.ok(Math.abs(hd.boundsFrac.height - uhd.boundsFrac.height) <= 0.01);

  const leftAligned = computeTitleLayout({ ...title, align: 'left' }, 1920, 1080);
  const rightAligned = computeTitleLayout({ ...title, align: 'right' }, 1920, 1080);
  assert.ok(leftAligned.boundsFrac.x < 0);
  assert.ok(rightAligned.boundsFrac.x > leftAligned.boundsFrac.x);
});

test('all functional overlay shapes yield valid positive bounds and overscan', () => {
  assert.equal(FUNCTIONAL_OVERLAY_SHAPES.length, 3);
  for (const item of FUNCTIONAL_OVERLAY_SHAPES) {
    const b = computeShapeBounds(item.spec, 1920, 1080);
    assert.ok(b.width > 0);
    assert.ok(b.height > 0);
    assert.ok(b.overscan >= 0);
  }
});

test('timeStretchPcm scales length by 0.5x/2.0x cleanly without clipped audio', () => {
  const sr = 48_000;
  const sine = new Float32Array(sr);
  for (let i = 0; i < sine.length; i += 1) {
    sine[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.7;
  }

  const slow = timeStretchPcm(sine, 0.5, sr);
  const fast = timeStretchPcm(sine, 2.0, sr);
  assert.ok(Math.abs(slow.length - sr * 2) <= 2);
  assert.ok(Math.abs(fast.length - sr * 0.5) <= 2);
  const slowRms = Math.sqrt(slow.reduce((s, v) => s + v * v, 0) / slow.length);
  const fastRms = Math.sqrt(fast.reduce((s, v) => s + v * v, 0) / fast.length);
  assert.ok(slowRms > 0.1 && slowRms <= 1);
  assert.ok(fastRms > 0.1 && fastRms <= 1);
});

test('collectAudioClipSpecs skips muted lanes and mixAudioBuffersOffline ramps fade & soft-limits overlap', () => {
  const doc0 = createEmptyDocument(FRAME);
  const seq = doc0.sequences[doc0.activeSequenceId];
  const audioLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'audio')!;
  const mediaA: MediaAsset = {
    id: 'med_a',
    name: 'voice.wav',
    kind: 'audio',
    fingerprint: 'voice:10:1',
    width: 0,
    height: 0,
    rate: null,
    duration: asLen(secondsToTicks(4)),
    hasAudio: true,
  };

  const built = runBatch(doc0, [
    { op: 'mediaAdd', asset: mediaA },
    { op: 'laneAdd', kind: 'audio', name: 'Muted BGM' },
    { op: 'clipAdd', laneId: audioLane, kind: 'media', mediaId: 'med_a', start: asTick(0), length: asLen(secondsToTicks(1)) },
    { op: 'clipAdd', laneId: 'lane_4', kind: 'media', mediaId: 'med_a', start: asTick(0), length: asLen(secondsToTicks(1)) },
    { op: 'laneToggle', laneId: 'lane_4', field: 'muted', value: true },
  ]);
  assert.equal(built.ok, true);
  if (!built.ok) return;

  const activeClip = built.changes.clipsAdded[0];
  const tweaked = runBatch(built.doc, [
    { op: 'clipSetAudio', clipId: activeClip, volume: 2, fadeIn: asLen(secondsToTicks(0.25)) },
  ]);
  assert.equal(tweaked.ok, true);
  if (!tweaked.ok) return;

  const specs = collectAudioClipSpecs(tweaked.doc);
  assert.equal(specs.length, 1);

  const sr = 1000;
  const pcm = new Float32Array(sr * 2).fill(0.9);
  const mixed = mixAudioBuffersOffline(specs, { med_a: pcm }, 1, sr);
  assert.equal(mixed.left[0], 0);
  assert.ok(mixed.left[500] > 0.5 && mixed.left[500] <= 1);
  assert.ok(mixed.peakLinear <= 1);
  assert.ok(Number.isFinite(mixed.peakDb));
});

test('ExcatPlaybackClock advances accurately with shuttle, stepFrame, max clamp, and resting timer', () => {
  let fakeNow = 1000;
  const clock = new ExcatPlaybackClock({ restingDelayMs: 180, now: () => fakeNow });
  const maxDur = asLen(secondsToTicks(5));
  const rate = { num: 30, den: 1 };

  clock.play();
  assert.equal(clock.getSnapshot().resting, false);
  fakeNow += 500;
  const s1 = clock.advance(maxDur);
  assert.equal(s1.playhead, secondsToTicks(0.5));

  clock.shuttle(1); // advances from 1x to 2x
  assert.equal(clock.getSnapshot().shuttleRate, 2);
  fakeNow += 500;
  const s2 = clock.advance(maxDur);
  assert.equal(s2.playhead, secondsToTicks(1.5));

  clock.pause();
  assert.equal(clock.getSnapshot().resting, false);
  fakeNow += 200;
  assert.equal(clock.getSnapshot().resting, true);

  clock.stepFrame(1, rate);
  assert.equal(clock.getSnapshot().playhead, secondsToTicks(1.5) + ticksPerFrame(rate));
  assert.equal(clock.getSnapshot().resting, false);

  clock.play();
  fakeNow += 10_000;
  const endSnap = clock.advance(maxDur);
  assert.equal(endSnap.playhead, maxDur);
  assert.equal(endSnap.playing, false);
});

test('ExcatPlaybackClock handles fractional sub-ms performance.now deltas without RangeError', () => {
  let fakeNow = 1000.123456;
  let audioSec = 0.004219;
  const clock = new ExcatPlaybackClock({ now: () => fakeNow, audioTimeSecProvider: () => audioSec });
  const maxDur = asLen(secondsToTicks(10));
  clock.play();
  fakeNow += 16.666789;
  audioSec += 0.016667;
  const snap = clock.advance(maxDur);
  assert.ok(snap.playhead > 0);
  const noAudioClock = new ExcatPlaybackClock({ now: () => fakeNow });
  noAudioClock.play();
  fakeNow += 2906.1500000059605;
  const snap2 = noAudioClock.advance(maxDur);
  assert.ok(snap2.playhead > 0);
});
