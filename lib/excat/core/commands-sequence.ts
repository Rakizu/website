// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import type { ExcatDocument, Lane, Sequence } from './types';
import type { ExcatCommand } from './command-types';
import { RefusedError, resolveSequence, updateSequence } from './command-utils';

type SeqCmd<Op extends ExcatCommand['op']> = Extract<ExcatCommand, { op: Op }>;

export function handleSequenceAdd(doc: ExcatDocument, cmd: SeqCmd<'sequenceAdd'>): ExcatDocument {
  const cur = resolveSequence(doc);
  const sMint = mintId(doc.nextId, 'seq');
  const vMint = mintId(sMint.nextId, 'lane');
  const aMint = mintId(vMint.nextId, 'lane');
  const vLane: Lane = { id: vMint.id, kind: 'video', name: 'Video 1', muted: false, hidden: false, locked: false };
  const aLane: Lane = { id: aMint.id, kind: 'audio', name: 'Audio 1', muted: false, hidden: false, locked: false };
  const seq: Sequence = {
    id: sMint.id,
    name: cmd.name?.trim() || `Timeline ${doc.sequenceOrder.length + 1}`,
    frame: cur.frame,
    laneOrder: [aLane.id, vLane.id],
    lanes: { [aLane.id]: aLane, [vLane.id]: vLane },
    clips: {},
    markers: [],
    magnetic: cur.magnetic,
    linkedAudio: cur.linkedAudio,
  };
  return {
    ...doc,
    nextId: aMint.nextId,
    activeSequenceId: seq.id,
    sequenceOrder: [...doc.sequenceOrder, seq.id],
    sequences: { ...doc.sequences, [seq.id]: seq },
  };
}

export function handleSequenceSelect(doc: ExcatDocument, cmd: SeqCmd<'sequenceSelect'>): ExcatDocument {
  if (!doc.sequences[cmd.sequenceId]) throw new RefusedError('notFound', `Sequence not found: ${cmd.sequenceId}`);
  return { ...doc, activeSequenceId: cmd.sequenceId };
}

export function handleSequenceRename(doc: ExcatDocument, cmd: SeqCmd<'sequenceRename'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  return updateSequence(doc, { ...seq, name: cmd.name.trim() || seq.name });
}

export function handleSequenceRemove(doc: ExcatDocument, cmd: SeqCmd<'sequenceRemove'>): ExcatDocument {
  if (doc.sequenceOrder.length <= 1) throw new RefusedError('refused', 'Cannot remove the only remaining sequence');
  if (!doc.sequences[cmd.sequenceId]) throw new RefusedError('notFound', `Sequence not found: ${cmd.sequenceId}`);
  const nextOrder = doc.sequenceOrder.filter((id) => id !== cmd.sequenceId);
  const nextSeqs = { ...doc.sequences };
  delete nextSeqs[cmd.sequenceId];
  const nextActive = doc.activeSequenceId === cmd.sequenceId ? nextOrder[0] : doc.activeSequenceId;
  return { ...doc, activeSequenceId: nextActive, sequenceOrder: nextOrder, sequences: nextSeqs };
}
