// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import type { ClipItem, ExcatDocument } from '@/lib/excat/core/types';
import { collectAudioClipSpecs, mixAudioBuffersOffline, mixAudioRange } from '@/lib/excat/media/audio-graph';
import { pitchShiftPcm } from '@/lib/excat/media/pitch-stretch';

function makeSine(freq: number, durSec: number, sr = 48_000): Float32Array {
  const len = Math.round(durSec * sr);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i += 1) out[i] = Math.sin((2 * Math.PI * freq * i) / sr) * 0.5;
  return out;
}

function estimateHz(pcm: Float32Array, startSec: number, durSec: number, sr = 48_000): number {
  const i0 = Math.round(startSec * sr), i1 = Math.min(pcm.length, Math.round((startSec + durSec) * sr));
  let zc = 0;
  for (let i = i0 + 1; i < i1; i += 1) if (pcm[i - 1] <= 0 && pcm[i] > 0) zc += 1;
  return zc / durSec;
}

function makeClip(over: Partial<ClipItem>): ClipItem {
  return {
    id: 'c1', laneId: 'v1', kind: 'media', mediaId: 'm1',
    start: asTick(0), length: asLen(secondsToTicks(2)), sourceIn: asTick(0),
    speed: { kind: 'constant', rate: 1 }, reversed: false,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
    crop: { left: 0, top: 0, right: 1, bottom: 1 }, blend: 'normal',
    volume: 1, fadeIn: asLen(0), fadeOut: asLen(0), audioMuted: false,
    effects: [], keyframes: {}, title: null, linkGroup: null,
    ...over,
  };
}

test('Audio Parity (a): pitchShiftPcm preserves duration and shifts frequency by 2^(st/12)', () => {
  const sr = 48_000;
  const src = makeSine(440, 1.0, sr);
  const shifted = pitchShiftPcm(src, 5, sr);
  assert.ok(Math.abs(shifted.length - src.length) <= src.length * 0.01, `Length drifted: ${shifted.length} vs ${src.length}`);
  const hz = estimateHz(shifted, 0.1, 0.8, sr);
  const expected = 440 * Math.pow(2, 5 / 12); // ~587.3 Hz
  assert.ok(Math.abs(hz - expected) < 35, `Expected ~${expected.toFixed(1)} Hz, got ${hz.toFixed(1)} Hz`);
});

test('Audio Parity (b): seam transition applies equal-power crossfade to adjacent audio', () => {
  const base = createEmptyDocument({ width: 640, height: 360, rate: FPS_PRESETS[4], background: '#000' }, 'AudioParityB');
  const seq = base.sequences[base.activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
  const fxLane = 'fx1';
  const doc: ExcatDocument = {
    ...base,
    media: {
      mA: { id: 'mA', kind: 'video', name: 'a.mp4', fingerprint: 'a:1:0', duration: asLen(secondsToTicks(2)), rate: FPS_PRESETS[4], width: 640, height: 360, hasAudio: true },
      mB: { id: 'mB', kind: 'video', name: 'b.mp4', fingerprint: 'b:1:0', duration: asLen(secondsToTicks(2)), rate: FPS_PRESETS[4], width: 640, height: 360, hasAudio: true },
    },
    sequences: {
      ...base.sequences,
      [seq.id]: {
        ...seq,
        laneOrder: [...seq.laneOrder, fxLane],
        lanes: { ...seq.lanes, [fxLane]: { id: fxLane, kind: 'effect', name: 'Effects', muted: false, hidden: false, locked: false } },
        clips: {
          cA: makeClip({ id: 'cA', laneId: vLane, mediaId: 'mA', start: secondsToTicks(0), length: asLen(secondsToTicks(2)) }),
          cB: makeClip({ id: 'cB', laneId: vLane, mediaId: 'mB', start: secondsToTicks(1.5), length: asLen(secondsToTicks(2)) }),
          tr1: makeClip({
            id: 'tr1', laneId: fxLane, kind: 'transition', mediaId: null,
            start: secondsToTicks(1.5), length: asLen(secondsToTicks(0.5)),
            effects: [{ id: 'e1', effectId: 'transition:dissolve', enabled: true, params: {} }],
          }),
        },
      },
    },
  };

  const specs = collectAudioClipSpecs(doc);
  const specA = specs.find((s) => s.clipId === 'cA')!;
  const specB = specs.find((s) => s.clipId === 'cB')!;
  assert.ok(specA.fadeOutSec >= 0.45, `Expected clip A fadeOutSec >= 0.45, got ${specA.fadeOutSec}`);
  assert.ok(specB.fadeInSec >= 0.45, `Expected clip B fadeInSec >= 0.45, got ${specB.fadeInSec}`);

  const mixed = mixAudioBuffersOffline(specs, { mA: makeSine(300, 2.5), mB: makeSine(700, 2.5) }, 3.5, 48_000);
  const s0 = Math.round(1.55 * 48_000), s1 = Math.round(1.95 * 48_000);
  let sumSq = 0;
  for (let i = s0; i < s1; i += 1) sumSq += mixed.left[i] * mixed.left[i];
  const rms = Math.sqrt(sumSq / (s1 - s0));
  let drySq = 0;
  const d0 = Math.round(0.3 * 48_000), d1 = Math.round(0.7 * 48_000);
  for (let i = d0; i < d1; i += 1) drySq += mixed.left[i] * mixed.left[i];
  const ratio = rms / Math.max(1e-6, Math.sqrt(drySq / (d1 - d0)));
  assert.ok(ratio > 0.85 && ratio < 1.18, `Equal-power overlap RMS ratio expected ~1.0, got ${ratio.toFixed(3)}`);
});

test('Audio Parity (c): speed-ramp clip maps sample positions instead of using mean rate', () => {
  const base = createEmptyDocument({ width: 640, height: 360, rate: FPS_PRESETS[4], background: '#000' }, 'AudioParityC');
  const seq = base.sequences[base.activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
  const sr = 48_000;
  const src = new Float32Array(4 * sr);
  for (let i = 0; i < src.length; i += 1) {
    const f = i < sr ? 250 : 1800;
    src[i] = Math.sin((2 * Math.PI * f * i) / sr) * 0.6;
  }
  const doc: ExcatDocument = {
    ...base,
    media: {
      m1: { id: 'm1', kind: 'video', name: 'r.mp4', fingerprint: 'r:1:0', duration: asLen(secondsToTicks(6)), rate: FPS_PRESETS[4], width: 640, height: 360, hasAudio: true },
    },
    sequences: {
      ...base.sequences,
      [seq.id]: {
        ...seq,
        clips: {
          c1: makeClip({
            id: 'c1', laneId: vLane, mediaId: 'm1',
            speed: { kind: 'curve', points: [{ at: 0, rate: 0.5 }, { at: 0.5, rate: 0.5 }, { at: 0.75, rate: 3.5 }, { at: 1, rate: 3.5 }] },
          }),
        },
      },
    },
  };
  const mixed = mixAudioBuffersOffline(collectAudioClipSpecs(doc), { m1: src }, 2, sr);
  const estHz = estimateHz(mixed.left, 0.55, 0.3, sr);
  assert.ok(estHz < 600, `Expected slow-start frequency ~250 Hz via mapTimelineToSource, got ${estHz.toFixed(0)} Hz (mean-rate bug)`);
});

test('Audio Parity (d): streaming 10s mixAudioRange matches full mixAudioBuffersOffline within 1e-5', () => {
  const base = createEmptyDocument({ width: 640, height: 360, rate: FPS_PRESETS[4], background: '#000' }, 'AudioParityD');
  const seq = base.sequences[base.activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
  const aLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'audio')!;
  const sr = 48_000;
  const totalDur = 24;
  const doc: ExcatDocument = {
    ...base,
    media: {
      m1: { id: 'm1', kind: 'video', name: 'long.mp4', fingerprint: 'l:1:0', duration: asLen(secondsToTicks(24)), rate: FPS_PRESETS[4], width: 640, height: 360, hasAudio: true },
      m2: { id: 'm2', kind: 'audio', name: 'bgm.wav', fingerprint: 'b:2:0', duration: asLen(secondsToTicks(16)), rate: FPS_PRESETS[4], width: 0, height: 0, hasAudio: true },
    },
    sequences: {
      ...base.sequences,
      [seq.id]: {
        ...seq,
        clips: {
          c1: makeClip({ id: 'c1', laneId: vLane, mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(24)), fadeOut: asLen(secondsToTicks(1)) }),
          c2: makeClip({
            id: 'c2', laneId: aLane, mediaId: 'm2', start: secondsToTicks(8), length: asLen(secondsToTicks(16)),
            pan: -0.4, fadeIn: asLen(secondsToTicks(0.5)),
            effects: [{ id: 'd1', effectId: 'audio:auto-duck', enabled: true, params: {} }, { id: 'v1', effectId: 'audio:voice-fx', enabled: true, params: { mode: 'hall' } }],
          }),
        },
      },
    },
  };
  const pcmByMedia = { m1: makeSine(320, 24, sr), m2: makeSine(510, 16, sr) };
  const specs = collectAudioClipSpecs(doc);
  const full = mixAudioBuffersOffline(specs, pcmByMedia, totalDur, sr);
  const blockCache = new Map<string, Float32Array>();
  let offset = 0;
  let maxDiff = 0;
  for (let t = 0; t < totalDur; t += 10) {
    const dur = Math.min(10, totalDur - t);
    const blk = mixAudioRange(specs, pcmByMedia, t, dur, totalDur, sr, blockCache);
    for (let i = 0; i < blk.left.length; i += 1) {
      maxDiff = Math.max(maxDiff, Math.abs(blk.left[i] - full.left[offset + i]), Math.abs(blk.right[i] - full.right[offset + i]));
    }
    offset += blk.left.length;
  }
  assert.equal(offset, full.left.length, 'Streamed block sample count must equal full buffer length');
  assert.ok(maxDiff <= 1e-5, `Streaming 10s mixAudioRange exceeded tolerance: maxDiff=${maxDiff}`);
});
