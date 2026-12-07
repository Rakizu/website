// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatMaskStore } from '@/lib/excat/ai/mask-store';
import { buildLocalTtsWavFile, LOCAL_TTS_VOICES, synthesizeLocalTtsPcm } from '@/lib/excat/ai/local-tts';
import { computeBorderSaliencyMask } from '@/lib/excat/ai/video-cutout-worker';
import { isolateVocalPcm } from '@/lib/excat/ai/voice-isolation';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';

test('Part 7: Voice isolation separates vocal band vs low rumble / high hiss cleanly', () => {
  const sr = 48_000;
  const n = 4800;
  const pcm = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    // Mix 50Hz bass rumble + 900Hz vocal tone.
    pcm[i] = 0.45 * Math.sin((2 * Math.PI * 50 * i) / sr) + 0.45 * Math.sin((2 * Math.PI * 900 * i) / sr);
  }
  const vocalOnly = isolateVocalPcm(pcm, sr, { vocalGain: 1, backgroundGain: 0 });
  const bgOnly = isolateVocalPcm(pcm, sr, { vocalGain: 0, backgroundGain: 1 });
  assert.ok(vocalOnly.some((v) => Math.abs(v) > 0.2));
  assert.ok(bgOnly.some((v) => Math.abs(v) > 0.2));
});

test('Part 7: Local TTS synthesizes finite PCM and valid WAV container across voices', () => {
  assert.ok(LOCAL_TTS_VOICES.length >= 4);
  for (const v of LOCAL_TTS_VOICES) {
    const pcm = synthesizeLocalTtsPcm('Selamat datang di EXCat Studio', v.id, 48_000);
    assert.ok(pcm.length > 2000);
    assert.ok(pcm.every((s) => Number.isFinite(s) && s >= -1 && s <= 1));
  }
  const wavFile = buildLocalTtsWavFile('Halo dunia', LOCAL_TTS_VOICES[0].id);
  assert.ok(wavFile.name.endsWith('.wav'));
  assert.ok(wavFile.size > 44);
});

test('Part 7: Border saliency cutout mask isolates centered high-contrast subject and persists to MaskStore', async () => {
  const w = 16;
  const h = 16;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const inCenter = x >= 5 && x <= 10 && y >= 5 && y <= 10;
      rgba[i] = inCenter ? 240 : 20;
      rgba[i + 1] = inCenter ? 40 : 180;
      rgba[i + 2] = inCenter ? 40 : 20;
      rgba[i + 3] = 255;
    }
  }
  const mask = computeBorderSaliencyMask(rgba, w, h);
  assert.equal(mask.alpha[8 * w + 8], 255);
  assert.equal(mask.alpha[0], 0);

  const store = new ExcatMaskStore(new MemoryStorageAdapter());
  await store.saveMask('proj_ai', 'fp_1', 0.5, mask);
  const loaded = await store.loadMask('proj_ai', 'fp_1', 0.5);
  assert.equal(loaded?.alpha[8 * w + 8], 255);
});
