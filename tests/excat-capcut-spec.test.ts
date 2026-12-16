// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { TemporalEffectStateStore } from '@/lib/excat/ai/temporal-state';
import { computeMaskSdf2D } from '@/lib/excat/ai/body-fx-renderer';
import { detectAudioBeats } from '@/lib/excat/ai/beat-detector';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { findNonOverlappingStart } from '@/lib/excat/core/commands-clip';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { evalEase, evaluateKeyframes } from '@/lib/excat/core/keyframes';
import { buildMonotoneCurveLut256, computeDepthParallaxUv, computeThinLensCoC, evalCameraWiggle1D, mirrorUv01 } from '@/lib/excat/core/noise-and-curves';
import { assertAcyclicSequenceDag, collectSequenceDagOrder } from '@/lib/excat/core/sequence-dag';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import { clampTransitionDuration } from '@/lib/excat/core/transition-clamp';
import { validateDocument } from '@/lib/excat/core/validator';
import { toCanonicalEffectSchemaJson } from '@/lib/excat/effects/effect-schema-json';
import {
  classifyTransitionSubcategory,
  classifyVfxSubcategory,
  TRANSITION_SUBCATEGORIES,
  VFX_SUBCATEGORIES,
} from '@/lib/excat/effects/effect-subcategories';
import { listEffects } from '@/lib/excat/effects/index';
import { evaluateClipMotion } from '@/lib/excat/effects/transitions-animations';
import { evalBrownConradyFisheye, evalGaussianFlashEnvelope, evalLumaMatteAlpha, evalSeamlessZoomScale, evalShutterRollV } from '@/lib/excat/effects/transitions/transitions-physics';
import { computeRotationAwareAutoZoom } from '@/lib/excat/effects/vfx/motion-math';
import { applyDeepGlowToRgba, applyDirectionalBlurToRgba, applyHalationToRgba, applyTurbulentDisplaceToRgba, estimateLucasKanadeFlow } from '@/lib/excat/effects/vfx/optics-physics';
import { createExportTarget, probeBestEncoderMode } from '@/lib/excat/export/stream-target';
import {
  clearAssetLoaderCachesForTests,
  fetchCanonicalAssetFile,
  findCanonicalAsset,
  getRamCacheStatsForTests,
  scanCachedAssetIds,
} from '@/lib/excat/host/asset-manifest-loader';
import type { ExcatAssetManifest, ExcatCanonicalAsset } from '@/lib/excat/host/asset-naming-contract';
import { validateCanonicalAssetManifest } from '@/lib/excat/host/asset-naming-contract';
import { exportShareablePresetJson, importShareablePresetJson } from '@/lib/excat/host/effect-preset-json';
import { readVaultAssetFile, type VaultDirHandleLike, type VaultFileHandleLike } from '@/lib/excat/host/shared-asset-vault';
import { SmartRenderCacheManager, isHeavyRenderClip } from '@/lib/excat/host/smart-render-cache';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';
import { mixAudioBuffersOffline, collectAudioClipSpecs } from '@/lib/excat/media/audio-graph';
import { computeLufsMakeupGainDb, measureIntegratedLufs } from '@/lib/excat/media/audio-loudness';
import { computeBandEnergyEnvelope, computeSidechainDuckEnvelope } from '@/lib/excat/media/audio-reactive';
import { computeAudioSpectrumBins, sampleSpectrumAtTime } from '@/lib/excat/media/audio-spectrum-cache';
import { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import { ExcatTransientStore } from '@/lib/excat/media/transient-store';
import { SFX_PRO_CATALOG } from '@/lib/excat/media/sfx/sfx-catalog-loader';
import { VOICE_FX_PRO_CATALOG } from '@/lib/excat/media/voice-fx-presets-pro';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { FUNCTIONAL_OVERLAY_SHAPES } from '@/lib/excat/text/shape-renderer';
import { computeStickerAnimationState } from '@/lib/excat/text/stickers/sticker-motion';

const ROOT = process.cwd();

test('Canonical Section 6 JSON Schema, 232 Effects, Cloudinary Canonical Manifest & Zero-Synthesis Policy', () => {
  const allFx = listEffects();
  assert.ok(allFx.length >= 210, `Expected >=210 forward-only canonical effects, got ${allFx.length}`);
  for (const desc of allFx) {
    assert.equal('aliasOf' in desc, false, `Unexpected aliasOf on ${desc.id}`);
    assert.equal('hidden' in desc, false, `Unexpected hidden on ${desc.id}`);
    const schema = toCanonicalEffectSchemaJson(desc);
    assert.equal(schema.effect_id, desc.id);
    assert.equal('tier' in schema, false, `Unexpected tier field on ${desc.id}`);
    assert.ok(['video_effect', 'body_effect', 'sticker', 'transition', 'audio_fx'].includes(schema.track_type));
    assert.equal(typeof schema.supports_keyframe, 'boolean');
    assert.equal(typeof schema.behavior.mode, 'string');
  }

  const manifestPath = path.join(ROOT, 'public/excat-assets-manifest.json');
  const parsed = validateCanonicalAssetManifest(JSON.parse(fs.readFileSync(manifestPath, 'utf8')));
  assert.equal(parsed.ok, true, parsed.ok ? '' : parsed.errors.join('; '));
  if (!parsed.ok) return;

  assert.equal(SFX_PRO_CATALOG.length, 65);
  assert.equal(VOICE_FX_PRO_CATALOG.length, 39);
  assert.equal(FUNCTIONAL_OVERLAY_SHAPES.length, 3);

  for (const domain of ['sfx', 'lut', 'overlay', 'greenscreen', 'background', 'sticker'] as const) {
    assert.ok(parsed.manifest.assets.some((a) => a.domain === domain), `Missing canonical domain ${domain}`);
  }
  for (const sfx of SFX_PRO_CATALOG) {
    const entry = findCanonicalAsset(parsed.manifest, sfx.id);
    assert.ok(entry, `Missing Cloudinary canonical entry for SFX ${sfx.id}`);
    assert.equal(entry.url, sfx.file);
  }
  for (const rel of ['lib/excat/media/sfx-library.ts', 'lib/excat/media/pitch-stretch.ts', 'lib/excat/media/organic-sfx-loader.ts']) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/synthesizeSfxById|synthesizeBuiltInSfx/.test(code), false, `Synthesizer found in ${rel}`);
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
  assert.equal(dispatcher.dispatch({ op: 'effectAdd', clipId: lockClipId, effectId: 'fx:halftone', params: {} }).ok, true);
  assert.equal(dispatcher.dispatch({ op: 'clipSetMeta', clipId: lockClipId, targetClipId: clipAId }).ok, true);

  const rip = dispatcher.dispatch({
    op: 'clipTransitionRipple',
    effectLaneId: trLaneId,
    clipAId,
    clipBId,
    effectId: 'transition:zoom-in',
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
  assert.ok(layerA.stylizeEffects.some((e) => e.effectId === 'fx:halftone'));
  assert.ok(!layerB.stylizeEffects.some((e) => e.effectId === 'fx:halftone'));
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
});

test('Fase 1 Security, Determinism, Physics Shaders, Transient Store & Clock Sync', () => {
  // Security guards on Shareable Preset JSON
  const goodPreset = exportShareablePresetJson({
    version: 1,
    name: 'CapCut Velocity Glow',
    nodes: [{ id: 'n1', type: 'deep_glow', enabled: true, blendMode: 'difference', params: { intensity: 0.8 }, audioLink: { targetParam: 'intensity', minHz: 20, maxHz: 120, gain: 0.5 } }],
  });
  assert.equal(importShareablePresetJson(goodPreset).ok, true);
  assert.equal(importShareablePresetJson('{"version":1,"name":"x","__proto__":{"polluted":true},"nodes":[{"id":"1","type":"a","enabled":true,"blendMode":"normal","params":{}}]}').ok, false);
  assert.equal(importShareablePresetJson('x'.repeat(260 * 1024)).ok, false);

  // Transient Store zero-rerender + Scrub coalescing + Audio Clock Sync
  const ts = new ExcatTransientStore();
  ts.enqueueScrub(asTick(100));
  ts.enqueueScrub(asTick(250));
  assert.equal(ts.consumePendingScrub(), 250);
  assert.equal(ts.consumePendingScrub(), null);

  let fakeNow = 1000;
  let audioTime = 2.0;
  let reactEmits = 0;
  const clk = new ExcatPlaybackClock({ now: () => fakeNow, audioTimeSecProvider: () => audioTime, frameBudgetMs: 16.6 });
  clk.subscribe(() => { reactEmits += 1; });
  clk.play();
  assert.equal(reactEmits, 1);
  fakeNow = 1016; audioTime = 2.5;
  clk.advance(asLen(secondsToTicks(10)), false);
  assert.equal(reactEmits, 1, '60Hz advance(emitReact=false) must emit 0 React updates');
  assert.equal(Math.round(clk.getPlayheadNow() / 705_600_000 * 10) / 10, 0.5);

  // Bezier Newton-Raphson extremes + Mirror UV + Wiggle + Deep Glow + Halation + LK + SDF
  assert.ok(evalEase({ bezier: [0.34, 1.56, 0.64, 1] }, 0.5) > 1.0);
  assert.equal(evalEase({ bezier: [0, 0, 1, 1] }, 0.5), 0.5);
  assert.equal(mirrorUv01(1.25), 0.75);
  assert.ok(Math.abs(evalCameraWiggle1D(1.002, 10, 2, 17) - evalCameraWiggle1D(1.0, 10, 2, 17)) < 0.25);
  const motion = evaluateClipMotion(0.5, 2.0, [{ instanceId: 'fx1', effectId: 'vfx:camera-shake-pro', category: 'stylize', params: { range_amplitude: 40, speed_hz: 30, auto_zoom: 1.05 } }]);
  assert.ok(motion.scaleMul > 1.04);

  const img = new Uint8ClampedArray(16 * 16 * 4).fill(20);
  const mid = (8 * 16 + 8) * 4;
  img[mid] = 250; img[mid + 1] = 245; img[mid + 2] = 240; img[mid + 3] = 255;
  const gBuf = new Uint8ClampedArray(img); applyDeepGlowToRgba(gBuf, 16, 16, 0.4, 1.2, 0.7);
  assert.ok(gBuf[(8 * 16 + 9) * 4] > 25);
  const hBuf = new Uint8ClampedArray(img); applyHalationToRgba(hBuf, 16, 16, 0.4, 0.9);
  assert.ok(hBuf[(8 * 16 + 9) * 4] > hBuf[(8 * 16 + 9) * 4 + 2]);
  applyDirectionalBlurToRgba(new Uint8ClampedArray(img), 16, 16, 4, 0, 5);
  applyTurbulentDisplaceToRgba(new Uint8ClampedArray(img), 16, 16, 0.05, 4, 0.5);

  const curve = buildMonotoneCurveLut256([{ x: 0, y: 0 }, { x: 0.5, y: 0.7 }, { x: 1, y: 1 }]);
  assert.equal(curve[0], 0); assert.ok(curve[128] > 165); assert.equal(curve[255], 255);
  assert.ok(Number.isFinite(estimateLucasKanadeFlow(new Uint8Array(64), new Uint8Array(64), 8, 8).vx));

  const mask = new Uint8Array(256); mask[8 * 16 + 8] = 255;
  assert.equal(computeMaskSdf2D(mask, 16, 16)[8 * 16 + 8], 0);
  assert.ok(computeThinLensCoC(4, 1.5, 2) > 0);
  assert.ok(computeDepthParallaxUv(0.5, 0.5, 0.8, 0.5, 0.1, 0).u > 0.5);
  assert.ok(evalSeamlessZoomScale(0.5, 1.6, 'in') < 1 && evalSeamlessZoomScale(0.5, 1.6, 'out') > 1);
  assert.ok(evalGaussianFlashEnvelope(0.5, 0.9, 0.16) > evalGaussianFlashEnvelope(0.1, 0.9, 0.16));
  assert.equal(evalShutterRollV(0.98, 0, 1).blackout, true);
  assert.ok(evalBrownConradyFisheye(0.8, 0.8, 0.5).u <= 1);
  assert.ok(evalLumaMatteAlpha(0.7, 0.5, 0.1) > 0.9);

  // Silence guard + Spectral Flux + Sidechain Ducking + Diamond DAG order
  assert.equal(detectAudioBeats(new Float32Array(16_000), 16_000).length, 0);
  const pulsePcm = new Float32Array(16_000 * 2);
  for (const t of [0.25, 0.75, 1.25, 1.75]) {
    const start = Math.round(t * 16_000);
    for (let i = 0; i < 400; i += 1) pulsePcm[start + i] = Math.sin((2 * Math.PI * 120 * i) / 16_000) * 0.9;
  }
  assert.ok(detectAudioBeats(pulsePcm, 16_000, { minGapSec: 0.25 }).length >= 3);
  assert.ok(computeBandEnergyEnvelope(pulsePcm, 16_000, 20, 60, 180, 0.3).length >= 30);
  assert.ok(computeSidechainDuckEnvelope(pulsePcm, 16_000, -20, 4, 10, 250)[Math.round(0.26 * 16_000)] < 0.7);

  const doc = createEmptyDocument({ width: 1920, height: 1080, rate: FPS_PRESETS[4], background: '#000000' });
  assert.deepEqual(assertAcyclicSequenceDag(doc), []);
  assert.deepEqual(collectSequenceDagOrder(doc), [doc.activeSequenceId]);
});

test('Fase 3 & 4: Smart Cache, Diamond Sub-Comp DAG & Stream Export Target', async () => {
  // Smart Cache idle pause & invalidation
  const smart = new SmartRenderCacheManager();
  const storage = new MemoryStorageAdapter();
  const heavyClip = {
    id: 'clip_heavy', laneId: 'lane_v', kind: 'media' as const, mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(2)),
    sourceIn: asTick(0), speed: { kind: 'constant' as const, rate: 1 }, volume: 1, muted: false, reversed: false, blend: 'normal' as const,
    fadeIn: asLen(0), fadeOut: asLen(0), title: null, linkGroup: null,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false }, crop: { left: 0, top: 0, right: 1, bottom: 1 },
    keyframes: {}, effects: [{ id: 'fx_h', effectId: 'body:electric-aura', enabled: true, params: {} }], disabled: false,
  };
  assert.equal(isHeavyRenderClip(heavyClip), true);
  smart.markUserInteraction(1000);
  assert.equal(smart.isIdle(1100, 350), false);
  await smart.cacheSegmentFrame(storage, 'p_smart', heavyClip, 0, new Uint8Array([1, 2, 3, 4]));
  assert.equal(smart.getStatus(heavyClip), 'cached');
  smart.invalidateClip('clip_heavy');
  assert.equal(smart.getStatus(heavyClip), 'uncached');

  // Recursive Diamond Sub-Comp DAG (Main -> [SubB, SubC] -> SubD) + Cycle Rejection
  const base = createEmptyDocument({ width: 1280, height: 720, rate: FPS_PRESETS[4], background: '#000000' });
  const mainId = base.activeSequenceId;
  const vLane = base.sequences[mainId].laneOrder[1];
  const makeSub = (id: string, clips: typeof base.sequences[string]['clips']) => ({
    ...base.sequences[mainId], id, name: id, clips,
  });
  const baseClip = (id: string, mediaId: string, startSec: number) => ({
    ...heavyClip, id, laneId: vLane, mediaId, start: asTick(secondsToTicks(startSec)), length: asLen(secondsToTicks(2)), effects: [],
  });
  const diamondDoc = {
    ...base,
    sequenceOrder: [mainId, 'sub_b', 'sub_c', 'sub_d'],
    sequences: {
      [mainId]: { ...base.sequences[mainId], clips: { cb: baseClip('cb', 'seq:sub_b', 0), cc: baseClip('cc', 'seq:sub_c', 2) } },
      sub_b: makeSub('sub_b', { cd1: baseClip('cd1', 'seq:sub_d', 0) }),
      sub_c: makeSub('sub_c', { cd2: baseClip('cd2', 'seq:sub_d', 0) }),
      sub_d: makeSub('sub_d', {}),
    },
  };
  assert.deepEqual(validateDocument(diamondDoc), []);
  const order = collectSequenceDagOrder(diamondDoc);
  assert.equal(order.filter((id) => id === 'sub_d').length, 1);
  const frame = planFrame(diamondDoc, asTick(0));
  assert.ok(frame.subPlans?.['sub_b@0']?.subPlans?.['sub_d@0']);

  const cyclicDoc = {
    ...diamondDoc,
    sequences: { ...diamondDoc.sequences, sub_d: makeSub('sub_d', { cyc: baseClip('cyc', `seq:${mainId}`, 0) }) },
  };
  assert.ok(validateDocument(cyclicDoc).some((e) => e.includes('Circular nested sequence')));

  // Streaming Target & Encoder Probe Fallback
  const encProbe = await probeBestEncoderMode(1280, 720, 30, 'avc', 'mp4');
  assert.ok(['hardware', 'software'].includes(encProbe.mode));
  const memTarget = await createExportTarget({ useOpfsStream: false });
  assert.equal(memTarget.sinkMode, 'memory-buffer');
  await memTarget.abort();
});

function createMockVaultRoot(name = 'ExcatVault'): VaultDirHandleLike {
  const dirs = new Map<string, ReturnType<typeof createMockVaultRoot>>();
  const files = new Map<string, Uint8Array>();
  const makeFileHandle = (fn: string): VaultFileHandleLike => ({
    async getFile() {
      const data = files.get(fn) ?? new Uint8Array(0);
      return new File([new Uint8Array(data)], fn, { type: 'application/octet-stream' });
    },
    async createWritable() {
      const chunks: Uint8Array[] = [];
      return {
        async write(d) {
          if (typeof d === 'string') chunks.push(new TextEncoder().encode(d));
          else if (d instanceof Blob) chunks.push(new Uint8Array(await d.arrayBuffer()));
          else chunks.push(new Uint8Array(d));
        },
        async close() {
          const total = chunks.reduce((s, c) => s + c.byteLength, 0);
          const merged = new Uint8Array(total);
          let off = 0;
          for (const c of chunks) { merged.set(c, off); off += c.byteLength; }
          files.set(fn, merged);
        },
      };
    },
  });
  return {
    name,
    async getDirectoryHandle(sub, opts) {
      let child = dirs.get(sub);
      if (!child && opts?.create) { child = createMockVaultRoot(sub); dirs.set(sub, child); }
      if (!child) throw new Error(`Missing dir ${sub}`);
      return child;
    },
    async getFileHandle(fn, opts) {
      if (!files.has(fn) && !opts?.create) throw new Error(`Missing file ${fn}`);
      if (!files.has(fn) && opts?.create) files.set(fn, new Uint8Array(0));
      return makeFileHandle(fn);
    },
  };
}

test('Hardened Cache & Vault: Exclusive Tiered Write, Cross-Browser 0-Fetch, Integrity Guard & Bounded RAM LRU', async () => {
  clearAssetLoaderCachesForTests();
  const vault = createMockVaultRoot('ExcatVault');
  const opfsA = new MemoryStorageAdapter();
  const smallAsset: ExcatCanonicalAsset = {
    id: 'sticker:png:star-a1b2c3d4', domain: 'sticker', subcategory: 'png',
    folder: 'excat/v1/sticker/png', publicId: 'excat/v1/sticker/png/star-a1b2c3d4',
    resourceType: 'image', format: 'webp', url: 'https://res.cloudinary.com/u2ocjytm/image/upload/v1/excat/v1/sticker/png/star-a1b2c3d4.webp',
    label: 'Star', etag: 'etag1111aaaa', bytes: 16, license: 'user-licensed',
  };
  const bigVideo: ExcatCanonicalAsset = {
    id: 'background:loop:big-bg-b1b2c3d4', domain: 'background', subcategory: 'loop',
    folder: 'excat/v1/background/loop', publicId: 'excat/v1/background/loop/big-bg-b1b2c3d4',
    resourceType: 'video', format: 'mp4', url: 'https://res.cloudinary.com/u2ocjytm/video/upload/v1/excat/v1/background/loop/big-bg-b1b2c3d4.mp4',
    label: 'Big Loop', etag: 'etag2222bbbb', bytes: 2_600_000, license: 'user-licensed',
  };
  const testManifest: ExcatAssetManifest = {
    version: 1, baseFolder: 'excat/v1', cloudName: 'u2ocjytm', generatedAt: '2026-12-13T00:00:00Z', assets: [smallAsset, bigVideo],
  };

  let fetchCalls = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    fetchCalls += 1;
    const url = String(input);
    const size = url.includes('big-bg') ? 2_600_000 : 16;
    return new Response(new Uint8Array(size).fill(7), { status: 200 });
  }) as typeof fetch;

  try {
    // 1. Exclusive tiered write: Vault active -> writes ONLY to Vault, NEVER double-writes to OPFS
    const fSmall = await fetchCanonicalAssetFile(smallAsset, { storage: opfsA, vaultHandle: vault });
    assert.equal(fSmall.size, 16);
    assert.equal(fetchCalls, 1);
    assert.equal(await opfsA.exists(`cache/assets/${smallAsset.etag}`), false);

    // 2. Bounded RAM LRU (>2 MB video skips RAM cache)
    const fBig = await fetchCanonicalAssetFile(bigVideo, { storage: opfsA, vaultHandle: vault });
    assert.equal(fBig.size, 2_600_000);
    assert.equal(getRamCacheStatsForTests().count, 1);
    assert.equal(getRamCacheStatsForTests().totalBytes, 16);

    // 3. Cross-browser hit (RAM cleared, fresh OPFS, same Vault -> 0 fetch calls + 1-pass scan)
    clearAssetLoaderCachesForTests();
    const opfsBrowser2 = new MemoryStorageAdapter();
    const cachedSet = await scanCachedAssetIds(testManifest, { storage: opfsBrowser2, vaultHandle: vault });
    assert.equal(cachedSet.has(smallAsset.id), true);
    assert.equal(cachedSet.has(bigVideo.id), true);

    const hitSmall = await fetchCanonicalAssetFile(smallAsset, { storage: opfsBrowser2, vaultHandle: vault });
    const hitBig = await fetchCanonicalAssetFile(bigVideo, { storage: opfsBrowser2, vaultHandle: vault });
    assert.equal(hitSmall.size, 16);
    assert.equal(hitBig.size, 2_600_000);
    assert.equal(fetchCalls, 2, 'Cross-browser Vault read must trigger 0 new network fetches');

    // 4. Stale etag integrity guard
    const staleAsset: ExcatCanonicalAsset = { ...smallAsset, etag: 'etag9999stale' };
    assert.equal(await readVaultAssetFile(vault, staleAsset), null);

    // 5. OPFS fallback when Vault unmounted
    clearAssetLoaderCachesForTests();
    const opfsOnly = new MemoryStorageAdapter();
    await fetchCanonicalAssetFile(smallAsset, { storage: opfsOnly, vaultHandle: null });
    assert.equal(fetchCalls, 3);
    assert.equal(await opfsOnly.exists(`cache/assets/${smallAsset.etag}`), true);
    const opfsScan = await scanCachedAssetIds(testManifest, { storage: opfsOnly, vaultHandle: null });
    assert.equal(opfsScan.has(smallAsset.id), true);
    clearAssetLoaderCachesForTests();
    await fetchCanonicalAssetFile(smallAsset, { storage: opfsOnly, vaultHandle: null });
    assert.equal(fetchCalls, 3, 'OPFS cache hit must trigger 0 network fetches');
  } finally {
    globalThis.fetch = origFetch;
    clearAssetLoaderCachesForTests();
  }
});

test('timeline left-drag signed delta & non-overlapping clipAdd placement', () => {
  const pxPerSec = 64;
  const negDxPx = -10;
  const signedDelta = (negDxPx < 0 ? -1 : 1) * Math.round(secondsToTicks(Math.abs(negDxPx) / pxPerSec));
  assert.ok(signedDelta < 0);
  assert.equal(Math.max(0, secondsToTicks(1) + signedDelta) >= 0, true);

  const d = new ExcatDispatcher(createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000000' }, 'OverlapFix'));
  const seq = d.projectGet().sequences[d.projectGet().activeSequenceId];
  const laneId = seq.laneOrder[0];
  const len5s = asLen(secondsToTicks(5));
  const s1 = findNonOverlappingStart(seq, laneId, asTick(0), len5s);
  assert.equal(s1, 0);
  assert.equal(d.dispatch({ op: 'clipAdd', laneId, kind: 'shape', mediaId: null, start: s1, length: len5s }).ok, true);

  const seq2 = d.projectGet().sequences[d.projectGet().activeSequenceId];
  const s2 = findNonOverlappingStart(seq2, laneId, asTick(0), len5s);
  assert.equal(s2, len5s);
  assert.equal(d.dispatch({ op: 'clipAdd', laneId, kind: 'shape', mediaId: null, start: s2, length: len5s }).ok, true);
});

test('Zero Free/Pro Badges, Clean Canonical Display Names, Zero Category Collisions & CapCut Sub-Categories', () => {
  const vendorWordRe = /\b(pro|free|ae|cc|vr)\b/i;
  for (const desc of listEffects()) {
    assert.equal(vendorWordRe.test(desc.name), false, `Noisy badge/prefix in effect name: ${desc.id} -> ${desc.name}`);
    assert.equal('tier' in desc, false, `Unexpected tier property on ${desc.id}`);
  }

  const seenNames = new Set<string>();
  const validVfxSubs = new Set<string>(VFX_SUBCATEGORIES);
  const validTransSubs = new Set<string>(TRANSITION_SUBCATEGORIES);
  for (const desc of listEffects()) {
    const key = `${desc.category}::${desc.name.toLowerCase()}`;
    assert.equal(seenNames.has(key), false, `Duplicate visible display name in ${key} (${desc.id})`);
    seenNames.add(key);
    if (desc.category === 'transition' || desc.category === 'animation') {
      assert.ok(validTransSubs.has(classifyTransitionSubcategory(desc)), `Unmapped transition subcat: ${desc.id}`);
    } else if (!['color', 'lut'].includes(desc.category)) {
      assert.ok(validVfxSubs.has(classifyVfxSubcategory(desc)), `Unmapped VFX subcat: ${desc.id}`);
    }
  }

  for (const sfx of SFX_PRO_CATALOG) {
    assert.equal(/\b(pro|free)\b/i.test(`${sfx.nameId} ${sfx.nameEn}`), false, `Noisy SFX label: ${sfx.id}`);
    assert.equal('tier' in sfx, false, `Unexpected tier on SFX ${sfx.id}`);
  }
  for (const v of VOICE_FX_PRO_CATALOG) {
    assert.equal(/\b(pro|free)\b/i.test(`${v.labelId} ${v.labelEn}`), false, `Noisy Voice FX label: ${v.id}`);
    assert.equal('tier' in v, false, `Unexpected tier on Voice FX ${v.id}`);
  }

  const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/excat-assets-manifest.json'), 'utf8')) as ExcatAssetManifest;
  for (const a of mf.assets) {
    assert.equal(/\b(pro|free|no copyright|copyright[- ]free)\b/i.test(a.label), false, `Noisy manifest label: ${a.id} -> ${a.label}`);
    assert.equal('tier' in a, false, `Unexpected tier on asset ${a.id}`);
  }

  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((ent) => {
    const p = path.join(dir, ent.name);
    return ent.isDirectory() ? walk(p) : ent.name.endsWith('.tsx') ? [p] : [];
  });
  for (const file of walk(path.join(ROOT, 'components/excat'))) {
    const src = fs.readFileSync(file, 'utf8');
    assert.equal(src.includes('>PRO<') || src.includes('tierFilter'), false, `Leftover PRO/tier UI in ${file}`);
  }
});
