import assert from 'node:assert/strict';
import test from 'node:test';
import { EXCAT_AGENT_TOOLS, handleAgentMessage } from '@/lib/excat/api/agent-bridge';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { JsonRpcResponse } from '@/lib/excat/api/json-rpc';
import { beatsToMarkerCommands, detectAudioBeats } from '@/lib/excat/ai/beat-detector';
import { applyFractionalStrokesToMask, ExcatMaskStore, sampleIndexForTime } from '@/lib/excat/ai/mask-store';
import { estimateBlockShift, smoothCameraTrajectory } from '@/lib/excat/ai/motion-stabilizer';
import { layoutWordsIntoCaptionCues } from '@/lib/excat/ai/whisper-captions';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import { encodeStereoWav16, exportCaptionTrackSubtitle } from '@/lib/excat/export/export-apart';
import {
  estimateVideoBitrateBps,
  probeSupportedExportCodecs,
  resolveResolutionForAspect,
} from '@/lib/excat/export/export-capabilities';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('resolveResolutionForAspect, bitrate estimator, computeSequenceDuration & probeSupportedExportCodecs work cleanly', async () => {
  assert.deepEqual(resolveResolutionForAspect(3840, 16, 9), { width: 3840, height: 2160 });
  assert.deepEqual(resolveResolutionForAspect(1920, 9, 16), { width: 1080, height: 1920 });
  const sq = resolveResolutionForAspect(1081, 1, 1);
  assert.equal(sq.width % 2, 0);
  assert.equal(sq.height % 2, 0);

  const vbrLow = estimateVideoBitrateBps({
    container: 'mp4', codec: 'avc', width: 1280, height: 720, fps: { num: 30, den: 1 },
    quality: 'draft', rateMode: 'vbr', bitrateMbps: 10, includeAudio: true,
  });
  const vbrHigh = estimateVideoBitrateBps({
    container: 'mp4', codec: 'avc', width: 1920, height: 1080, fps: { num: 60, den: 1 },
    quality: 'master', rateMode: 'vbr', bitrateMbps: 10, includeAudio: true,
  });
  assert.ok(vbrHigh > vbrLow);
  assert.equal(estimateVideoBitrateBps({
    container: 'mp4', codec: 'avc', width: 1920, height: 1080, fps: { num: 30, den: 1 },
    quality: 'high', rateMode: 'cbr', bitrateMbps: 12, includeAudio: true,
  }), 12_000_000);

  const doc = createEmptyDocument(FRAME);
  assert.ok(computeSequenceDuration(doc) > 0);
  const probed = await probeSupportedExportCodecs(1920, 1080, 30);
  assert.deepEqual(probed, { avc: false, hevc: false, vp9: false, av1: false });
});

test('encodeStereoWav16 writes valid RIFF/WAVE header and exportCaptionTrackSubtitle outputs SRT/VTT', () => {
  const wav = encodeStereoWav16(new Float32Array([0, 0.5, -0.5]), new Float32Array([0, -0.25, 0.25]), 48_000);
  assert.equal(wav.byteLength, 44 + 3 * 4);
  assert.equal(String.fromCharCode(wav[0], wav[1], wav[2], wav[3]), 'RIFF');
  assert.equal(String.fromCharCode(wav[8], wav[9], wav[10], wav[11]), 'WAVE');
  const view = new DataView(wav.buffer);
  assert.equal(view.getInt16(48, true) > 0, true);
  assert.equal(view.getInt16(50, true) < 0, true);

  const built = runBatch(createEmptyDocument(FRAME), [
    { op: 'laneAdd', kind: 'caption', name: 'Sub' },
    {
      op: 'clipAdd', laneId: 'lane_4', kind: 'caption', mediaId: null,
      start: asTick(secondsToTicks(1)), length: asLen(secondsToTicks(2)),
      title: { text: 'Halo Sekolah', font: 'Inter', size: 0.05, color: '#FFFFFF', align: 'center', wordStyles: [] },
    },
  ]);
  assert.equal(built.ok, true);
  if (!built.ok) return;
  assert.match(exportCaptionTrackSubtitle(built.doc, 'srt'), /00:00:01,000 --> 00:00:03,000/);
  assert.match(exportCaptionTrackSubtitle(built.doc, 'vtt'), /^WEBVTT/);
});

test('ExcatMaskStore persists 10fps binary masks and applyFractionalStrokesToMask paints 0..1 strokes', async () => {
  const storage = new MemoryStorageAdapter();
  const store = new ExcatMaskStore(storage);
  assert.equal(sampleIndexForTime(1.24), 12);

  const mask = { width: 10, height: 10, alpha: new Uint8Array(100) };
  const painted = applyFractionalStrokesToMask(mask, [{ mode: 'add', points: [{ u: 0.5, v: 0.5 }], radius: 0.25 }]);
  assert.equal(painted.alpha[5 * 10 + 5], 255);
  assert.equal(painted.alpha[0], 0);

  await store.saveMask('proj_1', 'fp_abc', 1.2, painted);
  const loaded = await store.loadMask('proj_1', 'fp_abc', 1.25);
  assert.ok(loaded);
  assert.equal(loaded.alpha[55], 255);

  const erased = applyFractionalStrokesToMask(loaded, [{ mode: 'erase', points: [{ u: 0.5, v: 0.5 }], radius: 0.3 }]);
  assert.equal(erased.alpha[55], 0);
});

test('estimateBlockShift detects pixel translation and smoothCameraTrajectory reduces shake variance', () => {
  const w = 32;
  const h = 32;
  const f0 = new Uint8Array(w * h);
  const f1 = new Uint8Array(w * h);
  for (let y = 10; y < 20; y += 1) {
    for (let x = 10; x < 20; x += 1) {
      f0[y * w + x] = 200;
      f1[(y + 2) * w + (x + 3)] = 200;
    }
  }
  assert.deepEqual(estimateBlockShift(f0, f1, w, h, 6), { dx: 3, dy: 2 });

  const shaky = Array.from({ length: 20 }, (_, i) => ({
    timeSec: i * 0.033,
    dx: (i % 2 === 0 ? 1 : -1) * 0.04,
    dy: (i % 2 === 0 ? -1 : 1) * 0.03,
  }));
  const stabilized = smoothCameraTrajectory(shaky, 4, 0.08);
  assert.equal(stabilized.length, 20);
  assert.ok(stabilized[0].autoZoom >= 1);
  assert.ok(Math.abs(stabilized[5].offsetX) > 0);
});

test('detectAudioBeats identifies 120 BPM impulses and emits beat markers', () => {
  const sr = 8_000;
  const pcm = new Float32Array(sr * 4);
  for (const tSec of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5]) {
    const center = Math.round(tSec * sr);
    for (let k = 0; k < 200; k += 1) {
      if (center + k < pcm.length) pcm[center + k] = Math.sin(k * 0.4) * 0.9;
    }
  }
  const beats = detectAudioBeats(pcm, sr, { minGapSec: 0.25, sensitivity: 0.7 });
  assert.ok(beats.length >= 6);
  assert.ok(Math.abs(beats[0].timeSec - 0.5) < 0.04);

  const dispatcher = new ExcatDispatcher(createEmptyDocument(FRAME));
  const res = dispatcher.dispatchBatch(beatsToMarkerCommands(beats));
  assert.equal(res.ok, true);
  if (res.ok) assert.ok(res.doc.sequences[res.doc.activeSequenceId].markers.length >= 6);
});

test('layoutWordsIntoCaptionCues wraps words cleanly and handleAgentMessage supports MCP tools/list & tools/call', () => {
  const words = [
    { word: 'Assalamualaikum', startSec: 0.0, endSec: 0.6 },
    { word: 'warahmatullahi', startSec: 0.6, endSec: 1.2 },
    { word: 'wabarakatuh', startSec: 1.2, endSec: 1.8 },
    { word: 'selamat', startSec: 1.9, endSec: 2.3 },
    { word: 'datang', startSec: 2.3, endSec: 2.7 },
  ];
  const cues = layoutWordsIntoCaptionCues(words, { maxCharsPerLine: 28, maxDurationSec: 2.0 });
  assert.ok(cues.length >= 2);
  assert.ok(cues[0].text.length <= 36);

  const dispatcher = new ExcatDispatcher(createEmptyDocument(FRAME));
  const listRes = handleAgentMessage(dispatcher, { jsonrpc: '2.0', id: 1, method: 'tools/list' }) as JsonRpcResponse;
  assert.deepEqual((listRes.result as { tools: unknown }).tools, EXCAT_AGENT_TOOLS);

  const callRes = handleAgentMessage(dispatcher, {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'edit.apply',
      arguments: { command: { op: 'laneAdd', kind: 'caption', name: 'Auto Caption' } },
    },
  }) as JsonRpcResponse;
  assert.equal(callRes.error, undefined);
  assert.equal(dispatcher.timelineRead().lanes.length, 3);
});
