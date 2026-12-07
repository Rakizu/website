import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch } from '@/lib/excat/core/run';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { validateDocument } from '@/lib/excat/core/validator';
import { importCapCutDraftJson } from '@/lib/excat/host/capcut-importer';
import { exportProjectBundleZip, importProjectBundleZip } from '@/lib/excat/host/fs-folder-sync';
import { SingleFlightRunner } from '@/lib/excat/host/job-runner';
import { documentPath, ProjectSessionManager } from '@/lib/excat/host/project-session';
import { computeProxyDimensions, proxyCachePath } from '@/lib/excat/host/proxy-cache';
import { cuesToCaptionCommands, formatSrt, formatVtt, parseSrtOrVtt } from '@/lib/excat/host/srt-codec';
import { encodeUtf8, MemoryStorageAdapter } from '@/lib/excat/host/storage';
import { createTemplateFromDocument, instantiateTemplate } from '@/lib/excat/host/template-bundle';
import { computeWaveformPeaks, extractFilmstripTimestamps } from '@/lib/excat/host/waveform-filmstrip';
import { snapFloatFpsToFrameRate } from '@/lib/excat/media/media-probe';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('ProjectSessionManager creates, orders recents, and recovers corrupted document from .prev backup', async () => {
  const storage = new MemoryStorageAdapter();
  const manager = new ProjectSessionManager(storage);

  const p1 = await manager.createProject('Upacara Senin', FRAME);
  await new Promise((r) => setTimeout(r, 5));
  const p2 = await manager.createProject('Lomba Tahfidz', FRAME);

  const listed = await manager.listProjects();
  assert.equal(listed.length, 2);
  assert.equal(listed[0].id, p2.manifest.id);
  assert.equal(listed[1].id, p1.manifest.id);

  const laneRes = runBatch(p1.doc, [{ op: 'laneAdd', kind: 'title', name: 'Judul' }]);
  assert.equal(laneRes.ok, true);
  if (!laneRes.ok) return;

  await manager.saveProject(p1.manifest.id, 'Upacara Senin Rev', laneRes.doc);
  assert.equal(await storage.exists(`${documentPath(p1.manifest.id)}.prev`), true);

  await storage.writeBytes(documentPath(p1.manifest.id), encodeUtf8('{corrupt json!'));
  const opened = await manager.openProject(p1.manifest.id);
  assert.equal(opened.recoveredFromPrev, true);
  assert.equal(opened.doc.nextId, p1.doc.nextId);
});

test('exportProjectBundleZip and importProjectBundleZip round-trip consolidated media safely', async () => {
  const srcStorage = new MemoryStorageAdapter();
  const dstStorage = new MemoryStorageAdapter();
  const manager = new ProjectSessionManager(srcStorage);

  const created = await manager.createProject('Bundle Test', FRAME);
  const asset: MediaAsset = {
    id: 'med_99',
    name: 'clip.mp4',
    kind: 'video',
    fingerprint: 'clip.mp4:4:100',
    width: 1920,
    height: 1080,
    rate: { num: 30, den: 1 },
    duration: asLen(secondsToTicks(10)),
    hasAudio: true,
  };
  const updated = runBatch(created.doc, [{ op: 'mediaAdd', asset }]);
  assert.equal(updated.ok, true);
  if (!updated.ok) return;

  await manager.saveProject(created.manifest.id, created.manifest.name, updated.doc);
  await srcStorage.writeBytes(`projects/${created.manifest.id}/media/med_99`, new Uint8Array([1, 2, 3, 4]));

  const zipBytes = await exportProjectBundleZip(created.manifest, updated.doc, srcStorage, { includeMedia: true });
  const imported = await importProjectBundleZip(zipBytes, dstStorage);
  assert.equal(imported.mediaCount, 1);
  assert.deepEqual(imported.doc, updated.doc);
  assert.deepEqual(await dstStorage.readBytes(`projects/${created.manifest.id}/media/med_99`), new Uint8Array([1, 2, 3, 4]));

  await assert.rejects(() => importProjectBundleZip(new Uint8Array([0, 1, 2]), dstStorage));
});

test('SingleFlightRunner enforces monotonic progress, single-flight exclusivity, and AbortSignal', async () => {
  const runner = new SingleFlightRunner();
  const percents: number[] = [];

  let releaseFirst: (() => void) | undefined;
  const firstRun = runner.run('proxy', async ({ signal, report }) => {
    report(40, 'Pass 1');
    report(15, 'Backward attempt');
    assert.equal(signal.aborted, false);
    await new Promise<void>((resolve) => { releaseFirst = resolve; });
    runner.cancel('proxy');
    assert.equal(signal.aborted, true);
    return 'done';
  }, (p) => percents.push(p.percent));

  assert.equal(runner.isBusy('proxy'), true);
  await assert.rejects(() => runner.run('proxy', async () => 'dup'), /Job slot busy/);

  releaseFirst?.();
  assert.equal(await firstRun, 'done');
  assert.equal(runner.isBusy('proxy'), false);
  for (let i = 1; i < percents.length; i += 1) {
    assert.equal(percents[i] >= percents[i - 1], true);
  }
});

test('proxy dimension math, fps snapping, waveform peaks, and filmstrip timestamps work accurately', () => {
  assert.deepEqual(computeProxyDimensions(3840, 2160), { width: 960, height: 540 });
  assert.deepEqual(computeProxyDimensions(1920, 1080), { width: 960, height: 540 });
  assert.deepEqual(computeProxyDimensions(640, 360), { width: 640, height: 360 });
  const odd = computeProxyDimensions(1081, 1921);
  assert.equal(odd.width % 2, 0);
  assert.equal(odd.height % 2, 0);
  assert.ok(proxyCachePath('p1', 'vid:100:2').startsWith('projects/p1/cache/proxies/v1_'));

  assert.deepEqual(snapFloatFpsToFrameRate(23.976), { num: 24000, den: 1001 });
  assert.deepEqual(snapFloatFpsToFrameRate(29.97), { num: 30000, den: 1001 });
  assert.deepEqual(snapFloatFpsToFrameRate(59.94), { num: 60000, den: 1001 });
  assert.deepEqual(snapFloatFpsToFrameRate(30), { num: 30, den: 1 });

  const zeroPeaks = computeWaveformPeaks(new Float32Array(0), 8);
  assert.equal(zeroPeaks.length, 8);
  assert.equal(zeroPeaks[0], 0);

  const peaks = computeWaveformPeaks(new Float32Array([0.2, -0.9, 0.5, 1.5]), 2);
  assert.ok(Math.abs(peaks[0] - 0.9) < 1e-5);
  assert.equal(peaks[1], 1);
  assert.deepEqual(extractFilmstripTimestamps(10, 2), [2.5, 7.5]);
});

test('SRT/VTT codec round-trips cues cleanly and loads into Caption track', () => {
  const srtInput = '\uFEFF1\n00:00:01,000 --> 00:00:03,500\nBaris satu\n\n2\n00:00:03,000 --> 00:00:05,000\nTumpang tindih\n';
  const cues = parseSrtOrVtt(srtInput);
  assert.equal(cues.length, 2);
  assert.match(formatSrt(cues), /00:00:01,000 --> 00:00:03,500/);
  assert.match(formatVtt(cues), /^WEBVTT/);

  const dispatcher = new ExcatDispatcher(createEmptyDocument(FRAME));
  const addLane = dispatcher.dispatch({ op: 'laneAdd', kind: 'caption', name: 'Subtitle ID' });
  assert.equal(addLane.ok, true);
  if (!addLane.ok) return;
  const captionLaneId = addLane.changes.lanesChanged[0];
  const batchRes = dispatcher.dispatchBatch(cuesToCaptionCommands(captionLaneId, cues));
  assert.equal(batchRes.ok, true);
  if (!batchRes.ok) return;
  assert.equal(validateDocument(batchRes.doc).length, 0);
  assert.equal(batchRes.changes.clipsAdded.length, 2);
});

test('Template bundle fills slots cleanly, clamps shorter replacement media, and rejects missing slots', () => {
  const doc0 = createEmptyDocument(FRAME);
  const seq = doc0.sequences[doc0.activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;
  const longMedia: MediaAsset = {
    id: 'med_slot',
    name: 'master.mp4',
    kind: 'video',
    fingerprint: 'master.mp4:500:1',
    width: 1920,
    height: 1080,
    rate: { num: 30, den: 1 },
    duration: asLen(secondsToTicks(12)),
    hasAudio: true,
  };
  const built = runBatch(doc0, [
    { op: 'mediaAdd', asset: longMedia },
    { op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'med_slot', start: asTick(0), length: asLen(secondsToTicks(10)) },
  ]);
  assert.equal(built.ok, true);
  if (!built.ok) return;

  const tpl = createTemplateFromDocument('Highlight Template', built.doc, ['med_slot']);
  assert.equal(tpl.doc.media.med_slot.fingerprint, '');

  assert.equal(instantiateTemplate(tpl, {}).ok, false);

  const shortMedia: MediaAsset = { ...longMedia, name: 'short.mp4', fingerprint: 'short.mp4:100:2', duration: asLen(secondsToTicks(4)) };
  const instantiated = instantiateTemplate(tpl, { med_slot: shortMedia });
  assert.equal(instantiated.ok, true);
  if (!instantiated.ok) return;
  assert.equal(validateDocument(instantiated.doc).length, 0);
  const clip = Object.values(instantiated.doc.sequences[instantiated.doc.activeSequenceId].clips)[0];
  assert.ok(clip.length <= secondsToTicks(4));
});

test('importCapCutDraftJson imports video, audio, text, and auto-splits overlapping segments cleanly', () => {
  const syntheticDraft = JSON.stringify({
    canvas_config: { width: 1080, height: 1920 },
    fps: 29.97,
    materials: {
      videos: [
        { id: 'v1', material_name: 'pembuka.mp4', duration: 6_000_000, width: 1080, height: 1920 },
        { id: 'v2', material_name: 'broll.mp4', duration: 4_000_000, width: 1080, height: 1920 },
      ],
      audios: [{ id: 'a1', material_name: 'bgm.mp3', duration: 10_000_000 }],
      texts: [{ id: 't1', content: JSON.stringify({ text: 'Kegiatan Sekolah' }) }],
    },
    tracks: [
      {
        type: 'video',
        segments: [
          { material_id: 'v1', target_timerange: { start: 0, duration: 5_000_000 }, source_timerange: { start: 0, duration: 5_000_000 } },
          { material_id: 'v2', target_timerange: { start: 3_000_000, duration: 2_000_000 }, source_timerange: { start: 0, duration: 2_000_000 } },
        ],
      },
      { type: 'audio', segments: [{ material_id: 'a1', target_timerange: { start: 0, duration: 8_000_000 }, source_timerange: { start: 0, duration: 8_000_000 } }] },
      { type: 'text', segments: [{ material_id: 't1', target_timerange: { start: 500_000, duration: 3_000_000 } }] },
      { type: 'effect', segments: [] },
    ],
  });

  const imported = importCapCutDraftJson(syntheticDraft, 'Reels CapCut');
  assert.equal(imported.ok, true);
  if (!imported.ok) return;
  assert.equal(validateDocument(imported.doc).length, 0);
  const seq = imported.doc.sequences[imported.doc.activeSequenceId];
  assert.deepEqual(seq.frame.rate, { num: 30000, den: 1001 });
  assert.equal(Object.keys(seq.clips).length, 4);
  assert.ok(imported.notes.some((n) => n.includes('overflow lane')));
  assert.ok(imported.notes.some((n) => n.includes('effect')));
});
