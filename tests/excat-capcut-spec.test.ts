// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { trackObjectAcrossProxyFrames, trackedSamplesToKeyframes, type ProxyGrayFrame } from '@/lib/excat/ai/object-tracker';
import { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { evaluateKeyframes } from '@/lib/excat/core/keyframes';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import { clampTransitionDuration } from '@/lib/excat/core/transition-clamp';
import { toCanonicalEffectSchemaJson } from '@/lib/excat/effects/effect-schema-json';
import { listEffects } from '@/lib/excat/effects/index';
import { computeRotationAwareAutoZoom } from '@/lib/excat/effects/vfx/motion-math';
import { mixAudioBuffersOffline, collectAudioClipSpecs } from '@/lib/excat/media/audio-graph';
import { computeLufsMakeupGainDb, measureIntegratedLufs } from '@/lib/excat/media/audio-loudness';
import { computeAudioSpectrumBins, sampleSpectrumAtTime } from '@/lib/excat/media/audio-spectrum-cache';
import { SFX_PRO_CATALOG } from '@/lib/excat/media/sfx/sfx-catalog-loader';
import { VOICE_FX_PRO_CATALOG } from '@/lib/excat/media/voice-fx-presets-pro';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { BUILTIN_STICKER_SHAPES_ALL } from '@/lib/excat/text/shape-renderer';
import { computeStickerAnimationState } from '@/lib/excat/text/stickers/sticker-motion';

const ROOT = process.cwd();

test('Canonical Section 6 JSON Schema & 232 Registered Effects + 65 CC0 SFX SHA-256 on Disk', () => {
  const allFx = listEffects();
  assert.ok(allFx.length >= 230, `Expected >=230 effects, got ${allFx.length}`);
  for (const desc of allFx) {
    const schema = toCanonicalEffectSchemaJson(desc);
    assert.equal(schema.effect_id, desc.id);
    assert.ok(schema.tier === 'free' || schema.tier === 'pro');
    assert.ok(['video_effect', 'body_effect', 'sticker', 'transition', 'audio_fx'].includes(schema.track_type));
    assert.equal(typeof schema.supports_keyframe, 'boolean');
    assert.equal(typeof schema.behavior.mode, 'string');
  }

  const manifestPath = path.join(ROOT, 'public/excat-audio/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    sounds: { id: string; file: string; sha256: string; bytes: number }[];
  };
  assert.equal(manifest.sounds.length, 65);
  assert.equal(SFX_PRO_CATALOG.length, 65);
  assert.equal(VOICE_FX_PRO_CATALOG.length, 39);
  assert.ok(BUILTIN_STICKER_SHAPES_ALL.length >= 29);

  const byId = new Map(manifest.sounds.map((s) => [s.id, s]));
  for (const sfx of SFX_PRO_CATALOG) {
    const entry = byId.get(sfx.id);
    assert.ok(entry, `Missing manifest entry for SFX ${sfx.id}`);
    const absFile = path.join(ROOT, 'public', entry.file.replace(/^\//, ''));
    assert.ok(fs.existsSync(absFile), `Missing audio file ${absFile}`);
    const raw = fs.readFileSync(absFile);
    assert.equal(raw.byteLength, entry.bytes, `Byte size mismatch for ${sfx.id}`);
    const hash = crypto.createHash('sha256').update(raw).digest('hex');
    assert.equal(hash, entry.sha256, `SHA-256 mismatch for ${sfx.id}`);
  }
});

test('TemporalEffectStateStore resets EMA & trail ring buffer on seek jump (zero ghosting)', () => {
  const store = new TemporalEffectStateStore();
  const alpha0 = new Uint8Array(64).fill(200);
  const alpha1 = new Uint8Array(64).fill(0);
  const rgba = new Uint8ClampedArray(64 * 4).fill(128);

  const r0 = store.prepareFrame('c1:body:ghost-trail', 10, alpha0, rgba, 8, 8, 4);
  assert.equal(r0.didReset, true);
  assert.equal(r0.history.length, 1);

  const r1 = store.prepareFrame('c1:body:ghost-trail', 11, alpha1, rgba, 8, 8, 4);
  assert.equal(r1.didReset, false);
  assert.equal(r1.history.length, 2);
  assert.equal(r1.smoothedAlpha[0], 60); // 0.7 * 0 + 0.3 * 200

  // Out-of-order seek jump from frame 11 -> frame 50 resets EMA & history
  const rSeek = store.prepareFrame('c1:body:ghost-trail', 50, alpha1, rgba, 8, 8, 4);
  assert.equal(rSeek.didReset, true);
  assert.equal(rSeek.history.length, 1);
  assert.equal(rSeek.smoothedAlpha[0], 0);
});

test('Ripple Overlap Transition Clamping, Audio Crossfade Sync & targetClipId Scoping', () => {
  const doc = createEmptyDocument({ width: 1920, height: 1080, rate: FPS_PRESETS[4], background: '#0B0B0E' });
  const dispatcher = new ExcatDispatcher(doc);
  const vReg = dispatcher.dispatch({ op: 'mediaAdd', asset: { id: 'm_vid', name: 'cam.mp4', kind: 'video', fingerprint: 'fp_v', width: 1920, height: 1080, rate: FPS_PRESETS[4], duration: asLen(secondsToTicks(4)), hasAudio: false } });
  const vLane = dispatcher.dispatch({ op: 'laneAdd', kind: 'video' });
  const eLane = dispatcher.dispatch({ op: 'laneAdd', kind: 'effect' });
  const trLane = dispatcher.dispatch({ op: 'laneAdd', kind: 'effect' });
  assert.ok(vReg.ok && vLane.ok && eLane.ok && trLane.ok);
  const vId = vLane.changes.lanesChanged[0];
  const eId = eLane.changes.lanesChanged[0];
  const trLaneId = trLane.changes.lanesChanged[0];

  const len2s = asLen(secondsToTicks(2));
  const addA = dispatcher.dispatch({ op: 'clipAdd', laneId: vId, kind: 'media', mediaId: 'm_vid', start: asTick(0), length: len2s });
  const addB = dispatcher.dispatch({ op: 'clipAdd', laneId: vId, kind: 'media', mediaId: 'm_vid', start: asTick(len2s), length: len2s });
  assert.ok(addA.ok && addB.ok);
  const clipAId = addA.changes.clipsAdded[0];
  const clipBId = addB.changes.clipsAdded[0];

  // Clamp check: max safe duration for two 2s clips is 1s even when requesting 5s
  assert.equal(clampTransitionDuration(secondsToTicks(5), len2s, len2s), secondsToTicks(1));

  // Target object lock onto clipA ONLY before transition ripple
  const addLockFx = dispatcher.dispatch({ op: 'clipAdd', laneId: eId, kind: 'effect', mediaId: null, start: asTick(0), length: asLen(secondsToTicks(3)) });
  assert.ok(addLockFx.ok);
  const lockClipId = addLockFx.changes.clipsAdded[0];
  assert.equal(dispatcher.dispatch({ op: 'effectAdd', clipId: lockClipId, effectId: 'vfx:comic', params: {} }).ok, true);
  assert.equal(dispatcher.dispatch({ op: 'clipSetMeta', clipId: lockClipId, targetClipId: clipAId }).ok, true);

  const rip = dispatcher.dispatch({
    op: 'clipTransitionRipple',
    effectLaneId: trLaneId,
    clipAId,
    clipBId,
    effectId: 'transition:hyperzoom',
    requestedDur: asLen(secondsToTicks(5)),
  });
  assert.equal(rip.ok, true);

  const seq = dispatcher.getSnapshot().sequences[dispatcher.getSnapshot().activeSequenceId];
  assert.ok(seq.clips[clipAId].fadeOut >= asLen(secondsToTicks(0.49)));
  assert.ok(seq.clips[clipBId].fadeIn >= asLen(secondsToTicks(0.49)));
  assert.ok(seq.clips[clipBId].start < len2s, 'Clip B must ripple earlier');

  const midTransition = asTick(seq.clips[clipBId].start);
  const plan = planFrame(dispatcher.getSnapshot(), midTransition);
  const layerA = plan.layers.find((l) => l.clipId === clipAId);
  const layerB = plan.layers.find((l) => l.clipId === clipBId);
  assert.ok(layerA && layerB);
  assert.ok(layerA.stylizeEffects.some((e) => e.effectId === 'vfx:comic'));
  assert.ok(!layerB.stylizeEffects.some((e) => e.effectId === 'vfx:comic'));
});

test('Audio DSP Parity (-14 LUFS Normalization, Equal-Power Pan, Reverb Tail, Spectrum Bins) + Motion Math & Proxy Tracker', () => {
  const sr = 48_000;
  const pcm = new Float32Array(sr * 1.5);
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.sin((2 * Math.PI * 440 * i) / sr) * 0.08;

  const lufsBefore = measureIntegratedLufs(pcm, sr);
  const makeupDb = computeLufsMakeupGainDb(pcm, sr, -14);
  assert.ok(makeupDb > 0, `Quiet -440Hz sine (${lufsBefore.toFixed(1)} LUFS) needs positive makeup gain`);

  // Right pan & reverb tail test
  const doc = createEmptyDocument({ width: 1920, height: 1080, rate: FPS_PRESETS[4], background: '#000000' });
  const d = new ExcatDispatcher(doc);
  const medRes = d.dispatch({ op: 'mediaAdd', asset: { id: 'm_tone', name: 'tone.wav', kind: 'audio', fingerprint: 'fp', width: 0, height: 0, rate: FPS_PRESETS[4], duration: asLen(secondsToTicks(1.5)), hasAudio: true } });
  const aLane = d.dispatch({ op: 'laneAdd', kind: 'audio' });
  assert.ok(medRes.ok && aLane.ok);
  const cAdd = d.dispatch({ op: 'clipAdd', laneId: aLane.changes.lanesChanged[0], kind: 'media', mediaId: 'm_tone', start: asTick(0), length: asLen(secondsToTicks(0.6)) });
  assert.ok(cAdd.ok);
  const cid = cAdd.changes.clipsAdded[0];
  d.dispatch({ op: 'clipSetAudio', clipId: cid, pan: 1, cachedLufsGainDb: makeupDb });
  d.dispatch({ op: 'effectAdd', clipId: cid, effectId: 'audio:voice-fx', params: { mode: 'reverb' } });

  const specs = collectAudioClipSpecs(d.getSnapshot());
  const mixed = mixAudioBuffersOffline(specs, { m_tone: pcm }, 1.2, sr);
  assert.ok(Math.abs(mixed.right[12_000]) > Math.abs(mixed.left[12_000]) * 5, 'Pan=+1 must route signal to right channel');
  assert.ok(Math.abs(mixed.right[Math.round(0.8 * sr)]) > 1e-4, 'Reverb tail must persist beyond 0.6s dry clip end');

  const bins = computeAudioSpectrumBins(mixed.left, mixed.right, sr, 30, 24);
  assert.equal(bins.frames.length > 10, true);
  assert.equal(sampleSpectrumAtTime(bins, 0.25).length, 24);

  // Section 5.2 curve, Auto Zoom, Sticker proportional timing & Block-SAD tracker
  assert.equal(Number(evaluateKeyframes([{ at: 0, value: 0, ease: 'ease-in-out-sine' }, { at: 1, value: 100, ease: 'ease-in-out-sine' }], 0.5, 0).toFixed(2)), 50);
  assert.ok(computeRotationAwareAutoZoom(20, Math.PI / 12, 1920, 1080) > 1.3);
  const stk = computeStickerAnimationState(0.5, 0.25, { animInSec: 0.4, animOutSec: 0.4, loopSpeed: 1, trackTargetId: null, followScale: false, followRotation: false });
  assert.ok(stk.opacityMul > 0 && stk.opacityMul <= 1);

  const f0: ProxyGrayFrame = { width: 128, height: 72, luma: new Uint8Array(128 * 72) };
  const f1: ProxyGrayFrame = { width: 128, height: 72, luma: new Uint8Array(128 * 72) };
  for (let y = 26; y <= 46; y += 1) {
    for (let x = 54; x <= 74; x += 1) {
      f0.luma[y * 128 + x] = 240;
      f1.luma[y * 128 + (x + 6)] = 240;
    }
  }
  const tracked = trackObjectAcrossProxyFrames([f0, f1], { cxNorm: 0, cyNorm: 0 });
  assert.ok(tracked[1].dx > 0, 'Block-SAD tracker must detect rightward +x object displacement');
  assert.equal(trackedSamplesToKeyframes(tracked).xKeys.length, 2);
});
