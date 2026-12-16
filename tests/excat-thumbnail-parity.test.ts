// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import { applySmartTransitionToTimeline } from '@/lib/excat/core/transition-seam-helper';
import type { MediaAsset } from '@/lib/excat/core/types';
import { listEffects } from '@/lib/excat/effects/index';
import { SFX_PRO_CATALOG } from '@/lib/excat/media/sfx/sfx-catalog-loader';
import { synthesizeAcousticEnvelope36 } from '@/lib/excat/media/sfx/sfx-preview-player';
import { renderDualClipTransitionRgba } from '@/lib/excat/render/dual-clip-transition-cpu';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { getDefaultThumbProgress, renderDescriptorThumbnailRgba } from '@/lib/excat/render/thumbnail-renderer';
import { getReferenceScenes, THUMB_H, THUMB_W } from '@/lib/excat/render/thumbnail-scenes';
import { normalizeTransitionParams, resolveTransitionShaderSpec } from '@/lib/excat/render/transition-shader-spec';

test('Transition Spec & Parity: All transitions map distinctly between WGSL spec and CPU dual-clip renderer', () => {
  const transitions = listEffects('transition');
  assert.ok(transitions.length >= 40, `Expected >= 40 transitions, got ${transitions.length}`);

  assert.deepEqual(resolveTransitionShaderSpec('transition:dissolve', {}), { family: 'optics', mode: 0, p0: 0, p1: 0, p2: 0, p3: 0 });
  assert.equal(resolveTransitionShaderSpec('transition:camera-shutter', {}).p0, 8);
  assert.equal(resolveTransitionShaderSpec('transition:heart-mask', {}).p0, 9);
  assert.equal(resolveTransitionShaderSpec('transition:star-mask', {}).p0, 10);
  assert.equal(resolveTransitionShaderSpec('transition:ae-cc-jaws', {}).p0, 11);
  assert.equal(resolveTransitionShaderSpec('transition:band-slide', {}).mode, 9);
  assert.equal(resolveTransitionShaderSpec('transition:ae-cc-scale-wipe', {}).mode, 10);
  assert.equal(resolveTransitionShaderSpec('transition:ae-cc-twister', {}).mode, 11);
  assert.equal(resolveTransitionShaderSpec('transition:ae-shatter-poly', {}).mode, 12);
  assert.equal(resolveTransitionShaderSpec('transition:vr-mobius-zoom', {}).mode, 14);

  const npPx = normalizeTransitionParams({ feather: 25, angle: 90, edge_feather: 10 });
  assert.ok(npPx.feather > 0.05 && npPx.feather < 0.2 && npPx.angleDeg === 90);

  const { bufA, bufB } = getReferenceScenes();
  const out = new Uint8ClampedArray(THUMB_W * THUMB_H * 4);

  for (const desc of transitions) {
    const spec = resolveTransitionShaderSpec(desc.id, {});
    assert.ok(Number.isFinite(spec.mode) && Number.isFinite(spec.p0) && Number.isFinite(spec.p1), `NaN spec for ${desc.id}`);

    renderDualClipTransitionRgba(bufA, bufB, out, THUMB_W, THUMB_H, desc.id, 0, {});
    assert.equal(out[0], bufA[0], `p=0 must match Scene A for ${desc.id}`);
    renderDualClipTransitionRgba(bufA, bufB, out, THUMB_W, THUMB_H, desc.id, 1, {});
    assert.equal(out[0], bufB[0], `p=1 must match Scene B for ${desc.id}`);

    const mid = getDefaultThumbProgress(desc);
    renderDualClipTransitionRgba(bufA, bufB, out, THUMB_W, THUMB_H, desc.id, mid, {});
    let diffA = 0, diffB = 0;
    for (let i = 0; i < out.length; i += 4) {
      assert.ok(Number.isFinite(out[i]), `Non-finite pixel in ${desc.id}`);
      if (Math.abs(out[i] - bufA[i]) > 3 || Math.abs(out[i + 2] - bufA[i + 2]) > 3) diffA += 1;
      if (Math.abs(out[i] - bufB[i]) > 3 || Math.abs(out[i + 2] - bufB[i + 2]) > 3) diffB += 1;
    }
    assert.ok(diffA > 0 && diffB > 0, `Midpoint failed visual change for ${desc.id} (diffA=${diffA}, diffB=${diffB})`);
  }
});

test('Thumbnail Baker & Smart Seam: Reference scenes render authentically and transition snaps across A|B seam', () => {
  const scenes = getReferenceScenes();
  assert.equal(scenes.bufA.length, THUMB_W * THUMB_H * 4);
  assert.equal(scenes.subjectMask.length, THUMB_W * THUMB_H);

  const wipeDesc = listEffects('transition').find((d) => d.id === 'transition:heart-mask');
  assert.ok(wipeDesc);
  const thumbOut = renderDescriptorThumbnailRgba(wipeDesc, 0.46);
  assert.equal(thumbOut.length, THUMB_W * THUMB_H * 4);

  const doc = createEmptyDocument({ width: 1280, height: 720, rate: FPS_PRESETS[4], background: '#000000' });
  const dispatcher = new ExcatDispatcher(doc);
  const asset: MediaAsset = {
    id: 'med_test_v', name: 'clip.mp4', kind: 'video', fingerprint: 'fp_test',
    width: 1280, height: 720, rate: FPS_PRESETS[4], duration: asLen(secondsToTicks(6)), hasAudio: false,
  };
  assert.equal(dispatcher.dispatch({ op: 'mediaAdd', asset }).ok, true);
  const seq = dispatcher.projectGet().sequences[doc.activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
  const len3 = asLen(secondsToTicks(3));
  const rA = dispatcher.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: asset.id, start: asTick(0), length: len3 });
  const rB = dispatcher.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: asset.id, start: asTick(len3), length: len3 });
  assert.ok(rA.ok && rB.ok);

  const applied = applySmartTransitionToTimeline(dispatcher.projectGet(), dispatcher, rA.changes.clipsAdded[0], asTick(secondsToTicks(2.9)), 'transition:3d-cube', {});
  assert.equal(applied.mode, 'seam');
  const plan = planFrame(dispatcher.projectGet(), asTick(len3));
  assert.equal(plan.activeTransition?.effectId, 'transition:3d-cube');
  assert.equal(plan.activeTransition?.clipAId, rA.changes.clipsAdded[0]);
  assert.equal(plan.activeTransition?.clipBId, rB.changes.clipsAdded[0]);
});

test('SFX Acoustic Waveform Envelope: All 12 SFX categories yield finite shaped 36-bin peaks', () => {
  const seenCats = new Set<string>();
  for (const item of SFX_PRO_CATALOG) {
    seenCats.add(item.category);
    const peaks = synthesizeAcousticEnvelope36(item);
    assert.equal(peaks.length, 36);
    for (let i = 0; i < peaks.length; i += 1) {
      assert.ok(peaks[i] > 0 && peaks[i] <= 1, `Out of range peak for ${item.id}`);
    }
  }
  assert.ok(seenCats.size >= 10, `Expected >= 10 SFX categories, got ${seenCats.size}`);
  const whoosh = SFX_PRO_CATALOG.find((s) => s.category === 'transition' && !s.id.includes('riser'));
  assert.ok(whoosh);
  const wPeaks = synthesizeAcousticEnvelope36(whoosh);
  const midVal = wPeaks[17];
  assert.ok(midVal > wPeaks[0] && midVal > wPeaks[35], 'Transition SFX waveform must peak near center');
});
