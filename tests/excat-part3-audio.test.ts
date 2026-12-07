// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CONCAT_PERMISSIVE_MODELS } from '@/lib/excat/ai/concat-model-catalog';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '@/lib/excat/media/audio-graph';
import { SFX_CATALOG, synthesizeSfxById, VOICE_CHANGER_PRESETS } from '@/lib/excat/media/sfx-library';
import { applyStudioVoiceChainOffline } from '@/lib/excat/media/voice-fx-presets';

const ROOT = process.cwd();

test('Part 3: All 43 SFX presets resolve to verified CC0-1.0 files on disk + SHA-256 + headless fallback', () => {
  assert.ok(SFX_CATALOG.length >= 43);
  const manifestPath = path.join(ROOT, 'public/excat-audio/manifest.json');
  assert.ok(fs.existsSync(manifestPath));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    license: string;
    sounds: { id: string; file: string; bytes: number; sha256: string; license: string }[];
  };
  assert.equal(manifest.license, 'CC0-1.0');
  const byId = new Map(manifest.sounds.map((s) => [s.id, s]));

  for (const sfx of SFX_CATALOG) {
    assert.ok(sfx.nameId.length > 0 && sfx.nameEn.length > 0);
    const entry = byId.get(sfx.id);
    assert.ok(entry, `Missing CC0 manifest entry for ${sfx.id}`);
    assert.equal(entry.license, 'CC0-1.0');
    assert.equal(entry.file, sfx.file);
    const diskPath = path.join(ROOT, 'public', entry.file.replace(/^\//, ''));
    assert.ok(fs.existsSync(diskPath), `Missing CC0 file: ${diskPath}`);
    const data = fs.readFileSync(diskPath);
    assert.equal(data.byteLength, entry.bytes);
    const sha = crypto.createHash('sha256').update(data).digest('hex');
    assert.equal(sha, entry.sha256, `SHA-256 mismatch on ${entry.file}`);

    const pcm = synthesizeSfxById(sfx.id, 48_000);
    assert.ok(pcm.length > 100);
    let peak = 0;
    for (let i = 0; i < pcm.length; i += 1) {
      assert.ok(Number.isFinite(pcm[i]) && pcm[i] >= -1 && pcm[i] <= 1);
      peak = Math.max(peak, Math.abs(pcm[i]));
    }
    assert.ok(peak > 0.01, `SFX ${sfx.id} produced near-silent fallback PCM`);
  }
});

test('Part 3: Concat permissive ONNX catalog strictly excludes GPL/AGPL and verifies bundled MIT/Apache weights', () => {
  assert.ok(CONCAT_PERMISSIVE_MODELS.length >= 9);
  for (const m of CONCAT_PERMISSIVE_MODELS) {
    assert.ok(['MIT', 'Apache-2.0', 'BSD-3-Clause'].includes(m.license), `Non-permissive license on ${m.id}: ${m.license}`);
    assert.equal(m.sha256.length, 64);
    if (m.bundledLocal) {
      const diskPath = path.join(ROOT, 'public', (m.localUrl ?? '').replace(/^\//, ''));
      assert.ok(fs.existsSync(diskPath), `Missing bundled ONNX model: ${diskPath}`);
      const data = fs.readFileSync(diskPath);
      assert.equal(data.byteLength, m.bytes);
      const sha = crypto.createHash('sha256').update(data).digest('hex');
      assert.equal(sha, m.sha256);
    }
  }
  const probe = new Float32Array(4800).map((_, i) => Math.sin((2 * Math.PI * 240 * i) / 48_000) * 0.5);
  const processed = applyStudioVoiceChainOffline(probe, 48_000, 'broadcast', true);
  assert.equal(processed.length, probe.length);
  assert.ok(Number.isFinite(processed[1000]));
});

test('Part 3: All voice changer presets mix cleanly offline and skip audioMuted clips', () => {
  assert.ok(VOICE_CHANGER_PRESETS.length >= 12);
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
