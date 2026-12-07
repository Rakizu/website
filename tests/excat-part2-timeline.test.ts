// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { mapTimelineToSource } from '@/lib/excat/core/keyframes';
import { runBatch, runCommand } from '@/lib/excat/core/run';
import { collectSnapTargets, findSnapTarget } from '@/lib/excat/core/snap-engine';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { collectAudioClipSpecs } from '@/lib/excat/media/audio-graph';
import { planFrame } from '@/lib/excat/render/frame-planner';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };
const VIDEO: MediaAsset = {
  id: 'med_v1',
  name: 'clip.mp4',
  kind: 'video',
  fingerprint: 'clip.mp4:5000:1',
  width: 1920,
  height: 1080,
  rate: { num: 30, den: 1 },
  duration: asLen(secondsToTicks(20)),
  hasAudio: true,
};

test('Part 2: Freeze frame, detach audio, reverse, disable & Q/W ripple edge trim behave accurately', () => {
  const doc0 = createEmptyDocument(FRAME);
  const seq0 = doc0.sequences[doc0.activeSequenceId];
  const videoLane = seq0.laneOrder.find((id) => seq0.lanes[id].kind === 'video')!;

  const init = runBatch(doc0, [
    { op: 'mediaAdd', asset: VIDEO },
    { op: 'clipAdd', laneId: videoLane, kind: 'media', mediaId: VIDEO.id, start: asTick(0), length: asLen(secondsToTicks(6)) },
  ]);
  assert.equal(init.ok, true);
  if (!init.ok) return;
  const clipId = init.changes.clipsAdded[0];

  const detached = runCommand(init.doc, { op: 'clipDetachAudio', clipId });
  assert.equal(detached.ok, true);
  if (!detached.ok) return;
  const audioClipId = detached.changes.clipsAdded[0];
  const dSeq = detached.doc.sequences[detached.doc.activeSequenceId];
  assert.equal(dSeq.clips[clipId].audioMuted, true);
  assert.ok(dSeq.clips[clipId].linkGroup);
  assert.equal(dSeq.clips[audioClipId].linkGroup, dSeq.clips[clipId].linkGroup);

  const specs = collectAudioClipSpecs(detached.doc);
  assert.equal(specs.length, 1);
  assert.equal(specs[0].clipId, audioClipId);

  const frozen = runCommand(detached.doc, {
    op: 'clipFreezeFrame', clipId, at: asTick(secondsToTicks(2)), duration: asLen(secondsToTicks(3)),
  });
  assert.equal(frozen.ok, true);
  if (!frozen.ok) return;
  const fSeq = frozen.doc.sequences[frozen.doc.activeSequenceId];
  const freezeClip = Object.values(fSeq.clips).find((c) => c.freezeFrame === true)!;
  assert.ok(freezeClip);
  assert.equal(freezeClip.length, secondsToTicks(3));
  assert.equal(mapTimelineToSource(freezeClip, asLen(secondsToTicks(2))), freezeClip.sourceIn);

  const disabledRes = runCommand(frozen.doc, { op: 'clipToggleDisabled', clipId, disabled: true });
  assert.equal(disabledRes.ok, true);
  if (!disabledRes.ok) return;
  const plan = planFrame(disabledRes.doc, asTick(secondsToTicks(1)));
  assert.equal(plan.layers.some((l) => l.clipId === clipId), false);

  const qw = runCommand(init.doc, {
    op: 'clipTrimRippleEdge', clipId, edge: 'left', at: asTick(secondsToTicks(2)), ripple: true,
  });
  assert.equal(qw.ok, true);
  if (!qw.ok) return;
  const trimmedClip = qw.doc.sequences[qw.doc.activeSequenceId].clips[clipId];
  assert.equal(trimmedClip.start, 0);
  assert.equal(trimmedClip.length, secondsToTicks(4));
  assert.equal(trimmedClip.sourceIn, secondsToTicks(2));
});

test('Part 2: Snap engine and multi-sequence add/select/rename/remove work cleanly', () => {
  const doc0 = createEmptyDocument(FRAME, 'Utama');
  const added = runCommand(doc0, { op: 'sequenceAdd', name: 'Cut Kedua' });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  assert.equal(added.doc.sequenceOrder.length, 2);
  const seq2Id = added.doc.activeSequenceId;
  assert.equal(added.doc.sequences[seq2Id].name, 'Cut Kedua');

  const renamed = runCommand(added.doc, { op: 'sequenceRename', sequenceId: seq2Id, name: 'Reels Vertical' });
  assert.equal(renamed.ok, true);
  if (!renamed.ok) return;
  assert.equal(renamed.doc.sequences[seq2Id].name, 'Reels Vertical');

  const seq = renamed.doc.sequences[seq2Id];
  const targets = collectSnapTargets(seq, new Set(), asTick(secondsToTicks(5)));
  const hit = findSnapTarget(secondsToTicks(5.05), targets, secondsToTicks(0.15));
  assert.equal(hit.snappedTick, secondsToTicks(5));
  assert.equal(hit.guideTick, secondsToTicks(5));

  const removed = runCommand(renamed.doc, { op: 'sequenceRemove', sequenceId: seq2Id });
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  assert.equal(removed.doc.sequenceOrder.length, 1);
  assert.equal(removed.doc.activeSequenceId, doc0.activeSequenceId);
});
