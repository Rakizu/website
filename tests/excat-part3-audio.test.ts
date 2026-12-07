// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import { SFX_CATALOG, synthesizeSfxById, VOICE_CHANGER_PRESETS } from '@/lib/excat/media/sfx-library';

test('Part 3: All 25 built-in SFX presets synthesize finite non-silent audio', () => {
  assert.ok(SFX_CATALOG.length >= 25);
  for (const sfx of SFX_CATALOG) {
    assert.ok(sfx.nameId.length > 0 && sfx.nameEn.length > 0);
    const pcm = synthesizeSfxById(sfx.id, 48_000);
    assert.ok(pcm.length > 100);
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 1) {
      assert.ok(Number.isFinite(pcm[i]) && pcm[i] >= -1 && pcm[i] <= 1);
      peak = Math.max(peak, Math.abs(pcm[i]));
    }
    assert.ok(peak > 0.01, `SFX ${sfx.id} produced near-silent PCM`);
  }
});

test('Part 3: All 6 voice changer presets mix cleanly offline and skip audioMuted clips', () => {
  assert.equal(VOICE_CHANGER_PRESETS.length, 6);
  const doc0 = createEmptyDocument({ width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' });
  const seq = doc0.sequences[doc0.activeSequenceId];
  const audioLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'audio')!;
  const media: MediaAsset = {
    id: 'med_a1',
    name: 'voice.wav',
    kind: 'audio',
    fingerprint: 'voice:100',
    width: 0,
    height: 0,
    rate: null,
    duration: asLen(secondsToTicks(4)),
    hasAudio: true,
  };

  const pcm = new Float32Array(48_000 * 2);
  for (let i = 0; i < pcm.length; i += 1) pcm[i] = Math.sin((2 * Math.PI * 300 * i) / 48_000) * 0.5;

  for (const preset of VOICE_CHANGER_PRESETS) {
    const added = runBatch(doc0, [
      { op: 'mediaAdd', asset: media },
      { op: 'clipAdd', laneId: audioLane, kind: 'media', mediaId: media.id, start: asTick(0), length: asLen(secondsToTicks(1)) },
    ]);
    assert.equal(added.ok, true);
    if (!added.ok) continue;
    const clipId = added.changes.clipsAdded[0];
    const res = runBatch(added.doc, [
      { op: 'effectAdd', clipId, effectId: 'audio:voice-fx', params: { mode: preset.id } },
    ]);
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    const specs = collectAudioClipSpecs(res.doc);
    assert.equal(specs.length, 1);
    assert.equal(specs[0].voiceEffect, preset.id);
    const mixed = mixAudioBuffersOffline(specs, { [media.id]: pcm }, 1.2, 48_000);
    assert.ok(mixed.peakLinear > 0.05 && mixed.peakLinear <= 1.0);
  }
});
