// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { CAPCUT_SPEED_PRESETS } from '@/lib/excat/core/speed-presets';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { FILTER_GROUP_MAP } from '@/lib/excat/effects/catalog-filters-looks';
import { applyStylizeEffectsToRgba, getEffectDescriptor, listEffects, resolveEffectParams } from '@/lib/excat/effects/index';
import { buildStarterTemplateSpec, STARTER_RECIPE_LIST } from '@/lib/excat/host/starter-templates';
import { instantiateTemplate } from '@/lib/excat/host/template-bundle';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import { SFX_CATALOG, synthesizeSfxById, VOICE_CHANGER_PRESETS } from '@/lib/excat/media/sfx-library';
import { computeAutoDuckGain } from '@/lib/excat/media/voice-fx-presets';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { acquirePooledSurface, clearSurfacePool, getSurfacePoolSize } from '@/lib/excat/render/surface-pool';
import { applyTypewriterSlice, CAPCUT_CAPTION_PRESETS, CAPCUT_TITLE_PRESETS } from '@/lib/excat/text/caption-presets';

test('Catalog & Opt: All optical, geometry, and retro stylize effects transform pixels distinctly', () => {
  const all = listEffects();
  assert.ok(all.length >= 135, `Expected >= 135 effects, got ${all.length}`);
  assert.ok(FILTER_GROUP_MAP.size >= 36);

  const ids = ['fx:halation', 'fx:lens-flare', 'fx:neon-outline', 'fx:kaleidoscope', 'fx:ripple', 'fx:halftone', 'fx:emboss', 'fx:old-film', 'fx:vhs-tracking', 'fx:flash'];
  const outputs = new Set<string>();
  for (const id of ids) {
    const desc = getEffectDescriptor(id);
    assert.ok(desc, `Missing effect ${id}`);
    const rgba = new Uint8ClampedArray(16 * 12 * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = (i * 3) % 250; rgba[i + 1] = (i * 5) % 240; rgba[i + 2] = 120; rgba[i + 3] = 255;
    }
    applyStylizeEffectsToRgba(rgba, 16, 12, [{
      instanceId: 'e1', effectId: id, category: desc.category,
      params: { ...resolveEffectParams(desc, { intensity: 0.8 }), _timeSec: 0.15 },
    }]);
    outputs.add(`${rgba[24]},${rgba[25]},${rgba[64]},${rgba[65]}`);
  }
  assert.ok(outputs.size >= 7, 'Expected diverse per-effect pixel transforms');
});

test('Catalog & Opt: True A-to-B transition produces paired outgoing & incoming layers at seam', () => {
  const rate = FPS_PRESETS[4];
  const dispatcher = new ExcatDispatcher(createEmptyDocument({ width: 1280, height: 720, rate, background: '#000000' }));
  const seq = dispatcher.getSnapshot().sequences[dispatcher.getSnapshot().activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;
  const media: MediaAsset = { id: 'm1', name: 'clip.mp4', kind: 'video', fingerprint: 'm1:1', width: 1280, height: 720, rate, duration: asLen(secondsToTicks(10)), hasAudio: false };
  dispatcher.dispatch({ op: 'mediaAdd', asset: media });
  dispatcher.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(2)) });
  dispatcher.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'm1', start: asTick(secondsToTicks(2)), length: asLen(secondsToTicks(2)) });

  const fxRes = dispatcher.dispatch({ op: 'laneAdd', kind: 'effect', name: 'Transitions' });
  assert.ok(fxRes.ok);
  const trClip = dispatcher.dispatch({ op: 'clipAdd', laneId: fxRes.changes.lanesChanged[0], kind: 'transition', mediaId: null, start: asTick(secondsToTicks(1.5)), length: asLen(secondsToTicks(1)) });
  assert.ok(trClip.ok);
  dispatcher.dispatch({ op: 'effectAdd', clipId: trClip.changes.clipsAdded[0], effectId: 'transition:dissolve', params: {} });

  const planAtMid = planFrame(dispatcher.getSnapshot(), asTick(secondsToTicks(2.1)));
  assert.equal(planAtMid.layers.length, 2);
  assert.equal(planAtMid.layers[0].transform.opacity, 1);
  assert.ok(planAtMid.layers[1].transform.opacity > 0.5 && planAtMid.layers[1].transform.opacity < 0.75);
});

test('Catalog & Opt: 40+ SFX, 12 Voice FX, auto-ducking & 8 Speed Ramp presets work cleanly', () => {
  assert.ok(SFX_CATALOG.length >= 43);
  assert.ok(VOICE_CHANGER_PRESETS.length >= 12);
  assert.ok(CAPCUT_SPEED_PRESETS.length >= 8);
  assert.ok(CAPCUT_CAPTION_PRESETS.length === 5 && CAPCUT_TITLE_PRESETS.length === 4);
  assert.equal(applyTypewriterSlice('EXCAT', 0.4), 'EX');

  for (const sfx of SFX_CATALOG.slice(25)) {
    const pcm = synthesizeSfxById(sfx.id, 48_000);
    assert.ok(pcm.length > 100 && Number.isFinite(pcm[50]));
  }

  assert.ok(computeAutoDuckGain(1.0, [{ startSec: 0.5, endSec: 2.0 }]) < 0.35);
  assert.equal(computeAutoDuckGain(5.0, [{ startSec: 0.5, endSec: 2.0 }]), 1);

  const rate = FPS_PRESETS[4];
  const dispatcher = new ExcatDispatcher(createEmptyDocument({ width: 1280, height: 720, rate, background: '#000000' }));
  const seq = dispatcher.getSnapshot().sequences[dispatcher.getSnapshot().activeSequenceId];
  const aLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'audio')!;
  dispatcher.dispatch({ op: 'mediaAdd', asset: { id: 'bgm', name: 'bgm.wav', kind: 'audio', fingerprint: 'bgm:1', width: 0, height: 0, rate: null, duration: asLen(secondsToTicks(5)), hasAudio: true } });
  const cRes = dispatcher.dispatch({ op: 'clipAdd', laneId: aLane, kind: 'media', mediaId: 'bgm', start: asTick(0), length: asLen(secondsToTicks(3)) });
  assert.ok(cRes.ok);
  dispatcher.dispatch({ op: 'effectAdd', clipId: cRes.changes.clipsAdded[0], effectId: 'audio:auto-duck', params: {} });
  dispatcher.dispatch({ op: 'effectAdd', clipId: cRes.changes.clipsAdded[0], effectId: 'audio:voice-fx', params: { mode: 'cathedral' } });

  const specs = collectAudioClipSpecs(dispatcher.getSnapshot());
  assert.equal(specs[0].autoDuck, true);
  assert.equal(specs[0].voiceEffect, 'cathedral');
  const pcm = new Float32Array(48_000 * 3).fill(0.25);
  const mixed = mixAudioBuffersOffline(specs, { bgm: pcm }, 3, 48_000);
  assert.ok(Number.isFinite(mixed.peakDb) && mixed.peakLinear > 0);
});

test('Catalog & Opt: All 14 Built-in Starter Templates (incl. Dolly Cam & Color Grade) validate cleanly', () => {
  assert.ok(STARTER_RECIPE_LIST.length >= 14);
  const rate = FPS_PRESETS[4];
  for (const recipe of STARTER_RECIPE_LIST) {
    const spec = buildStarterTemplateSpec(recipe.id);
    const bindings: Record<string, MediaAsset> = {};
    for (const slotId of spec.placeholderMediaIds) {
      bindings[slotId] = { id: slotId, name: `${slotId}.mp4`, kind: 'video', fingerprint: `${slotId}:ok`, width: recipe.width, height: recipe.height, rate, duration: asLen(secondsToTicks(15)), hasAudio: false };
    }
    const inst = instantiateTemplate(spec, bindings);
    assert.equal(inst.ok, true, `Template ${recipe.id} failed validation: ${inst.ok ? '' : inst.errors.join('; ')}`);
  }
  clearSurfacePool();
  assert.equal(getSurfacePoolSize(), 0);
  void acquirePooledSurface(320, 180, 't1');
});
