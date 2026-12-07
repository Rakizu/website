// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { runBatch, runCommand } from '@/lib/excat/core/run';
import { parseExcatProjectJson, serializeExcatProject } from '@/lib/excat/core/schema';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import { createTemplateFromDocument, instantiateTemplate } from '@/lib/excat/host/template-bundle';
import type { MediaAsset } from '@/lib/excat/core/types';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('Part 6: Extended TitleSpec properties serialize cleanly and captionsApplyStyleAll updates all caption clips', () => {
  const doc0 = createEmptyDocument(FRAME);
  const res = runBatch(doc0, [
    { op: 'laneAdd', kind: 'caption', name: 'Subs' },
  ]);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  const subLane = res.changes.lanesChanged[0];
  const added = runBatch(res.doc, [
    {
      op: 'clipAdd', laneId: subLane, kind: 'caption', mediaId: null, start: asTick(0), length: asLen(secondsToTicks(2)),
      title: { text: 'Baris 1', font: 'Poppins', size: 0.06, color: '#00D4DA', align: 'center', weight: 800, italic: true, strokeColor: '#000000', strokeWidth: 4, shadowBlur: 10, bgEnabled: true, bgColor: '#0B0B0E', wordStyles: [] },
    },
    {
      op: 'clipAdd', laneId: subLane, kind: 'caption', mediaId: null, start: asTick(secondsToTicks(2)), length: asLen(secondsToTicks(2)),
      title: { text: 'Baris 2', font: 'Inter', size: 0.04, color: '#FFFFFF', align: 'left', wordStyles: [] },
    },
  ]);
  assert.equal(added.ok, true);
  if (!added.ok) return;
  const [c1, c2] = added.changes.clipsAdded;

  const styled = runCommand(added.doc, { op: 'captionsApplyStyleAll', sourceClipId: c1 });
  assert.equal(styled.ok, true);
  if (!styled.ok) return;
  const c2Title = styled.doc.sequences[styled.doc.activeSequenceId].clips[c2].title!;
  assert.equal(c2Title.font, 'Poppins');
  assert.equal(c2Title.color, '#00D4DA');
  assert.equal(c2Title.strokeWidth, 4);
  assert.equal(c2Title.bgEnabled, true);
  assert.equal(c2Title.text, 'Baris 2');

  const roundTrip = parseExcatProjectJson(serializeExcatProject(styled.doc));
  assert.equal(roundTrip.ok, true);
});

test('Part 6: Template bundle creation and FillSlot instantiation work cleanly with MediaAssets', () => {
  const doc0 = createEmptyDocument(FRAME);
  const vLane = Object.values(doc0.sequences[doc0.activeSequenceId].lanes).find((l) => l.kind === 'video')!.id;
  const a1: MediaAsset = { id: 'med_slot1', name: 'orig.mp4', kind: 'video', fingerprint: 'orig:1', width: 1920, height: 1080, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(8)), hasAudio: false };
  const a2: MediaAsset = { id: 'med_new', name: 'replacement.mp4', kind: 'video', fingerprint: 'rep:2', width: 1920, height: 1080, rate: { num: 30, den: 1 }, duration: asLen(secondsToTicks(4)), hasAudio: false };
  const init = runBatch(doc0, [
    { op: 'mediaAdd', asset: a1 },
    { op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: a1.id, start: asTick(0), length: asLen(secondsToTicks(6)) },
  ]);
  assert.equal(init.ok, true);
  if (!init.ok) return;
  const tpl = createTemplateFromDocument('School Intro', init.doc, [a1.id]);
  const filled = instantiateTemplate(tpl, { [a1.id]: a2 });
  assert.equal(filled.ok, true);
  if (!filled.ok) return;
  const clip = Object.values(filled.doc.sequences[filled.doc.activeSequenceId].clips)[0];
  assert.equal(clip.length, a2.duration);
});
