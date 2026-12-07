import assert from 'node:assert/strict';
import test from 'node:test';
import {
  asLen,
  asTick,
  formatTimecode,
  FPS_PRESETS,
  frameToTicks,
  rescale,
  sampleToTicks,
  secondsToTicks,
  snapToFrame,
  TICKS_PER_SECOND,
  ticksPerFrame,
  ticksToFrame,
  ticksToSample,
} from '@/lib/excat/core/ticks';
import { evalEase, evaluateKeyframes, mapTimelineToSource } from '@/lib/excat/core/keyframes';
import type { Keyframe } from '@/lib/excat/core/types';

test('ticksPerFrame produces exact safe integers for every FPS preset', () => {
  for (const rate of FPS_PRESETS) {
    const fTicks = ticksPerFrame(rate);
    assert.equal(Number.isSafeInteger(fTicks), true);
    assert.equal((fTicks * rate.num) % rate.den, 0);
  }
});

test('10,000 sequential frame steps at 24000/1001 exhibit zero cumulative drift', () => {
  const rate = { num: 24000, den: 1001 };
  const step = ticksPerFrame(rate);
  let cursor = 0;
  for (let i = 0; i < 10_000; i += 1) {
    cursor += step;
  }
  assert.equal(cursor, frameToTicks(10_000, rate));
  assert.equal(ticksToFrame(asTick(cursor), rate), 10_000);
});

test('audio sampleToTicks and ticksToSample are exact at 44100 Hz and 48000 Hz', () => {
  const t44 = sampleToTicks(44_100, 44_100);
  const t48 = sampleToTicks(48_000, 48_000);
  assert.equal(t44, TICKS_PER_SECOND);
  assert.equal(t48, TICKS_PER_SECOND);
  assert.equal(ticksToSample(sampleToTicks(12_345, 44_100), 44_100), 12_345);
  assert.equal(ticksToSample(sampleToTicks(98_765, 48_000), 48_000), 98_765);
  assert.throws(() => sampleToTicks(10, 44_000), RangeError);
});

test('snapToFrame and formatTimecode behave accurately at 29.97 fps', () => {
  const ntsc = { num: 30000, den: 1001 };
  const f100 = frameToTicks(100, ntsc);
  const offset = asTick(f100 + Math.floor(ticksPerFrame(ntsc) * 0.4));
  assert.equal(snapToFrame(offset, ntsc), f100);
  assert.equal(formatTimecode(frameToTicks(90, { num: 30, den: 1 }), { num: 30, den: 1 }), '00:00:03:00');
  assert.equal(formatTimecode(frameToTicks(3661 * 24 + 5, { num: 24, den: 1 }), { num: 24, den: 1 }), '01:01:01:05');
});

test('rescale handles half-away-from-zero rounding and large BigInt products safely', () => {
  assert.equal(rescale(5, 1, 2), 3);
  assert.equal(rescale(-5, 1, 2), -3);
  const huge = 5_000_000_000_000;
  const scaled = rescale(huge, 1001, 24_000);
  const expected = Math.floor((huge * 1001 + 12_000) / 24_000);
  assert.equal(Number.isSafeInteger(scaled), true);
  assert.equal(scaled, expected);
});

test('evalEase and evaluateKeyframes respect monotonicity, clamp, and hold', () => {
  const ease = { bezier: [0.42, 0, 0.58, 1] as const };
  assert.equal(evalEase(ease, 0) < 0.001, true);
  assert.equal(evalEase(ease, 1) > 0.999, true);
  let prev = -1;
  for (let i = 0; i <= 20; i += 1) {
    const val = evalEase(ease, i / 20);
    assert.equal(val >= prev, true);
    prev = val;
  }

  const keys: readonly Keyframe[] = [
    { at: 0.2, value: 10, ease: 'hold' },
    { at: 0.6, value: 50, ease: 'linear' },
    { at: 0.8, value: 90, ease: 'linear' },
  ];
  assert.equal(evaluateKeyframes(keys, 0, 0), 10);
  assert.equal(evaluateKeyframes(keys, 0.4, 0), 10);
  assert.equal(Math.round(evaluateKeyframes(keys, 0.7, 0)), 70);
  assert.equal(evaluateKeyframes(keys, 1, 0), 90);
});

test('mapTimelineToSource maps constant, curve, and reversed clips accurately', () => {
  const twoSec = asLen(secondsToTicks(2));
  const oneSec = asLen(secondsToTicks(1));
  const halfSec = asLen(secondsToTicks(0.5));

  const doubleClip = {
    sourceIn: asTick(oneSec),
    length: twoSec,
    speed: { kind: 'constant' as const, rate: 2 },
    reversed: false,
  };
  assert.equal(mapTimelineToSource(doubleClip, halfSec), oneSec + oneSec);

  const reversedClip = { ...doubleClip, reversed: true };
  assert.equal(mapTimelineToSource(reversedClip, asLen(0)), oneSec + secondsToTicks(4));
  assert.equal(mapTimelineToSource(reversedClip, twoSec), oneSec);

  const rampClip = {
    sourceIn: asTick(0),
    length: twoSec,
    speed: { kind: 'curve' as const, points: [{ at: 0, rate: 1 }, { at: 1, rate: 3 }] },
    reversed: false,
  };
  // Integral of linear ramp 1..3 over [0..1] has average rate 2 -> 4 seconds consumed.
  const endSrc = mapTimelineToSource(rampClip, twoSec);
  assert.ok(Math.abs(endSrc - secondsToTicks(4)) < 10_000);
});
