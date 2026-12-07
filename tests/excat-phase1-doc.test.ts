import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { handleJsonRpc, type JsonRpcResponse } from '@/lib/excat/api/json-rpc';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { ExcatHistory } from '@/lib/excat/core/history';
import { runBatch, runCommand } from '@/lib/excat/core/run';
import { parseExcatProjectJson, serializeExcatProject } from '@/lib/excat/core/schema';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) deepFreeze(val);
  }
  return obj;
}

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };
const VIDEO_MEDIA: MediaAsset = {
  id: 'med_10',
  name: 'upacara.mp4',
  kind: 'video',
  fingerprint: 'upacara.mp4:12000:1700000',
  width: 1920,
  height: 1080,
  rate: { num: 30, den: 1 },
  duration: asLen(secondsToTicks(20)),
  hasAudio: true,
};

test('clipAdd, overlap rejection, split (1x/2x + keyframes), trim & ripple remove are immutable', () => {
  const doc0 = deepFreeze(createEmptyDocument(FRAME));
  const seq = doc0.sequences[doc0.activeSequenceId];
  const videoLaneId = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;

  const res1 = runBatch(doc0, [
    { op: 'mediaAdd', asset: VIDEO_MEDIA },
    { op: 'clipAdd', laneId: videoLaneId, kind: 'media', mediaId: VIDEO_MEDIA.id, start: asTick(0), length: asLen(secondsToTicks(4)) },
  ]);
  assert.equal(res1.ok, true);
  if (!res1.ok) return;
  const clipId = res1.changes.clipsAdded[0];

  const overlap = runCommand(deepFreeze(res1.doc), {
    op: 'clipAdd',
    laneId: videoLaneId,
    kind: 'media',
    mediaId: VIDEO_MEDIA.id,
    start: asTick(secondsToTicks(2)),
    length: asLen(secondsToTicks(2)),
  });
  assert.equal(overlap.ok, false);

  const styled = runBatch(res1.doc, [
    { op: 'clipSetSpeed', clipId, speed: { kind: 'constant', rate: 2 } },
    { op: 'keyframeSet', clipId, prop: 'transform.opacity', key: { at: 0, value: 0, ease: 'linear' } },
    { op: 'keyframeSet', clipId, prop: 'transform.opacity', key: { at: 1, value: 1, ease: 'linear' } },
    { op: 'clipSplit', clipIds: [clipId], at: asTick(secondsToTicks(1)) },
  ]);
  assert.equal(styled.ok, true);
  if (!styled.ok) return;

  const rightId = styled.changes.clipsAdded[0];
  const leftClip = styled.doc.sequences[styled.doc.activeSequenceId].clips[clipId];
  const rightClip = styled.doc.sequences[styled.doc.activeSequenceId].clips[rightId];
  assert.equal(leftClip.length, secondsToTicks(1));
  assert.equal(rightClip.start, secondsToTicks(1));
  assert.equal(rightClip.length, secondsToTicks(3));
  // 1s at 2x speed advances sourceIn by 2s.
  assert.equal(rightClip.sourceIn, secondsToTicks(2));
  assert.equal(leftClip.keyframes['transform.opacity'].at(-1)?.value, 0.25);
  assert.equal(rightClip.keyframes['transform.opacity'][0].value, 0.25);

  const trimmed = runCommand(styled.doc, { op: 'clipTrim', clipId: rightId, edge: 'end', to: asTick(secondsToTicks(3)) });
  assert.equal(trimmed.ok, true);
  if (!trimmed.ok) return;

  const rippled = runCommand(trimmed.doc, { op: 'clipRemove', clipIds: [clipId], ripple: true });
  assert.equal(rippled.ok, true);
  if (!rippled.ok) return;
  assert.equal(rippled.doc.sequences[rippled.doc.activeSequenceId].clips[rightId].start, 0);

  const mag = runBatch(trimmed.doc, [
    { op: 'sequenceSetLinkage', magnetic: true },
    { op: 'clipRemove', clipIds: [clipId] },
  ]);
  assert.equal(mag.ok, true);
  if (mag.ok) assert.equal(mag.doc.sequences[mag.doc.activeSequenceId].clips[rightId].start, 0);
});

test('batch is atomic, titleStyleWords merges ranges, and history coalesces within window', () => {
  const doc0 = createEmptyDocument(FRAME);
  const dispatcher = new ExcatDispatcher(doc0);
  const seq = dispatcher.getSnapshot().sequences[doc0.activeSequenceId];
  const videoLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;

  const badBatch = dispatcher.dispatchBatch([
    { op: 'laneAdd', kind: 'title', name: 'Titles' },
    { op: 'clipRemove', clipIds: ['clip_999'] },
  ]);
  assert.equal(badBatch.ok, false);
  assert.equal(dispatcher.getSnapshot(), doc0);

  const goodTitle = dispatcher.dispatchBatch([
    { op: 'laneAdd', kind: 'title', name: 'Titles' },
    {
      op: 'clipAdd',
      laneId: 'lane_4',
      kind: 'title',
      mediaId: null,
      start: asTick(0),
      length: asLen(secondsToTicks(3)),
      title: { text: 'SMPIT Thoriqul Jannah', font: 'Inter', size: 0.06, color: '#FFFFFF', align: 'center', wordStyles: [] },
    },
  ]);
  assert.equal(goodTitle.ok, true);
  if (!goodTitle.ok) return;
  const tClipId = goodTitle.changes.clipsAdded[0];

  const styledWords = dispatcher.dispatchBatch([
    { op: 'titleStyleWords', clipId: tClipId, from: 0, to: 10, style: { color: '#C79A45' } },
    { op: 'titleStyleWords', clipId: tClipId, from: 6, to: 14, style: { color: '#1B45B4', weight: 700 } },
  ]);
  assert.equal(styledWords.ok, true);
  if (!styledWords.ok) return;
  const wordStyles = styledWords.doc.sequences[doc0.activeSequenceId].clips[tClipId].title?.wordStyles ?? [];
  assert.deepEqual(wordStyles.map((w) => [w.from, w.to, w.color]), [
    [0, 6, '#C79A45'],
    [6, 14, '#1B45B4'],
  ]);

  let fakeTime = 1000;
  const history = new ExcatHistory(doc0, { coalesceMs: 350, now: () => fakeTime });
  const r1 = runCommand(doc0, { op: 'mediaAdd', asset: VIDEO_MEDIA });
  assert.equal(r1.ok, true);
  if (!r1.ok) return;
  const r2 = runCommand(r1.doc, { op: 'clipAdd', laneId: videoLane, kind: 'media', mediaId: VIDEO_MEDIA.id, start: asTick(0), length: asLen(secondsToTicks(2)) });
  assert.equal(r2.ok, true);
  if (!r2.ok) return;
  history.push(r1.doc, 'drag');
  fakeTime += 100;
  history.push(r2.doc, 'drag');
  assert.equal(history.current, r2.doc);
  assert.equal(history.undo(), doc0);
  assert.equal(history.redo(), r2.doc);
});

test('schema round-trip preserves document and JSON-RPC 2.0 handles single, batch, and error codes', () => {
  const dispatcher = new ExcatDispatcher(createEmptyDocument(FRAME));
  const ver = handleJsonRpc(dispatcher, { jsonrpc: '2.0', id: 1, method: 'version' });
  assert.deepEqual(ver, {
    jsonrpc: '2.0',
    id: 1,
    result: { name: 'EXCat', apiVersion: 1, capabilities: ['json-rpc', 'batch', 'undo'] },
  });

  const batchOut = handleJsonRpc(dispatcher, [
    { jsonrpc: '2.0', id: 2, method: 'edit.apply', params: { command: { op: 'mediaAdd', asset: VIDEO_MEDIA } } },
    { jsonrpc: '2.0', id: 3, method: 'does.not.exist' },
    { jsonrpc: '2.0', method: 'timeline.read' },
  ]);
  assert.equal(Array.isArray(batchOut), true);
  if (Array.isArray(batchOut)) {
    assert.equal(batchOut.length, 2);
    assert.equal(batchOut[0].error, undefined);
    assert.equal(batchOut[1].error?.code, -32601);
  }

  const badEdit = handleJsonRpc(dispatcher, {
    jsonrpc: '2.0',
    id: 4,
    method: 'edit.apply',
    params: { command: { op: 'clipRemove', clipIds: ['clip_99'] } },
  });
  const singleBad = (badEdit && !('length' in badEdit) ? badEdit : undefined) as JsonRpcResponse | undefined;
  assert.equal(singleBad?.error?.code, -32001);
  assert.equal((singleBad?.error?.data as { code?: string })?.code, 'notFound');

  const parseErr = handleJsonRpc(dispatcher, '{bad json');
  const singleParse = (parseErr && !('length' in parseErr) ? parseErr : undefined) as JsonRpcResponse | undefined;
  assert.equal(singleParse?.error?.code, -32700);

  const jsonStr = serializeExcatProject(dispatcher.projectGet());
  const parsed = parseExcatProjectJson(jsonStr);
  assert.equal(parsed.ok, true);
  if (parsed.ok) assert.deepEqual(parsed.doc, dispatcher.projectGet());

  const withExtra = parseExcatProjectJson(JSON.stringify({ ...dispatcher.projectGet(), legacyHint: 123 }));
  assert.equal(withExtra.ok, true);
  if (withExtra.ok) assert.equal(withExtra.notes.length, 1);

  assert.equal(parseExcatProjectJson('{"schemaVersion":99}').ok, false);
});
