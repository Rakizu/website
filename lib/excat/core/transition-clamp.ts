// SPDX-License-Identifier: MIT

import type { ClipItem, ExcatDocument } from './types';
import { asLen, asTick, type TickLen } from './ticks';
import { mintId } from './ids';
import { mapTimelineToSource } from './keyframes';
import { RefusedError, resolveClip, resolveSequence, updateSequence } from './command-utils';

export function clampTransitionDuration(requestedDur: number, clipALen: number, clipBLen: number): TickLen {
  const maxSafe = Math.max(1, Math.min(Math.floor(clipALen / 2), Math.floor(clipBLen / 2)));
  return asLen(Math.max(1, Math.min(Math.round(requestedDur), maxSafe)));
}

export function applyClipTransitionRipple(
  doc: ExcatDocument,
  params: {
    readonly sequenceId?: string;
    readonly effectLaneId: string;
    readonly clipAId: string;
    readonly clipBId: string;
    readonly effectId: string;
    readonly requestedDur: TickLen;
    readonly effectParams?: Readonly<Record<string, number | string | boolean>>;
  }
): ExcatDocument {
  const seq = resolveSequence(doc, params.sequenceId);
  const clipA = resolveClip(seq, params.clipAId);
  const clipB = resolveClip(seq, params.clipBId);
  if (!seq.lanes[params.effectLaneId]) throw new RefusedError('notFound', `Effect lane not found: ${params.effectLaneId}`);
  if (clipA.laneId !== clipB.laneId || clipB.start < clipA.start + clipA.length) {
    throw new RefusedError('refused', 'Transition requires ordered clips on the same lane');
  }

  const effDur = clampTransitionDuration(params.requestedDur, clipA.length, clipB.length);
  const half = Math.floor(effDur / 2);
  const seamShift = Math.max(0, effDur - half);
  const nextALen = asLen(Math.max(1, clipA.length - half));
  const nextBLen = asLen(Math.max(1, clipB.length - seamShift));
  const nextAEnd = clipA.start + nextALen;
  const rippleDelta = nextAEnd - clipB.start;

  const clips: Record<string, ClipItem> = { ...seq.clips };
  clips[clipA.id] = { ...clipA, length: nextALen, fadeOut: asLen(Math.max(clipA.fadeOut, half)) };

  const bSourceIn = clipB.reversed ? clipB.sourceIn : mapTimelineToSource(clipB, asLen(seamShift));
  clips[clipB.id] = {
    ...clipB,
    start: asTick(nextAEnd),
    length: nextBLen,
    sourceIn: bSourceIn,
    fadeIn: asLen(Math.max(clipB.fadeIn, seamShift)),
  };

  for (const [id, c] of Object.entries(clips)) {
    if (id !== clipA.id && id !== clipB.id && c.laneId === clipB.laneId && c.start >= clipB.start + clipB.length) {
      clips[id] = { ...c, start: asTick(Math.max(0, c.start + rippleDelta)) };
    }
  }

  const trMint = mintId(doc.nextId, 'clip');
  const fxMint = mintId(trMint.nextId, 'fx');
  clips[trMint.id] = {
    id: trMint.id,
    laneId: params.effectLaneId,
    kind: 'transition',
    mediaId: null,
    start: asTick(Math.max(0, nextAEnd - half)),
    length: effDur,
    sourceIn: asTick(0),
    speed: { kind: 'constant', rate: 1 },
    reversed: false,
    transform: clipA.transform,
    crop: clipA.crop,
    blend: 'normal',
    volume: 0,
    fadeIn: asLen(0),
    fadeOut: asLen(0),
    effects: [{ id: fxMint.id, effectId: params.effectId, enabled: true, params: params.effectParams ?? {} }],
    keyframes: {},
    title: null,
    linkGroup: null,
  };

  return updateSequence(doc, { ...seq, clips }, fxMint.nextId);
}
