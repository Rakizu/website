// SPDX-License-Identifier: MIT

import { evaluateKeyframes } from './keyframes';
import type { ClipItem, ExcatDocument, Keyframe, Sequence } from './types';

export class RefusedError extends Error {
  readonly code: 'notFound' | 'refused';
  constructor(code: 'notFound' | 'refused', message: string) {
    super(message);
    this.code = code;
  }
}

export function resolveSequence(doc: ExcatDocument, sequenceId?: string): Sequence {
  const id = sequenceId ?? doc.activeSequenceId;
  const seq = doc.sequences[id];
  if (!seq) throw new RefusedError('notFound', `Sequence not found: ${id}`);
  return seq;
}

export function resolveClip(seq: Sequence, clipId: string): ClipItem {
  const clip = seq.clips[clipId];
  if (!clip) throw new RefusedError('notFound', `Clip not found: ${clipId}`);
  return clip;
}

export function updateSequence(doc: ExcatDocument, seq: Sequence, nextId = doc.nextId): ExcatDocument {
  return {
    ...doc,
    nextId,
    sequences: { ...doc.sequences, [seq.id]: seq },
  };
}

export function splitKeyframesMap(
  keyframes: Readonly<Record<string, readonly Keyframe[]>>,
  frac: number
): { left: Record<string, readonly Keyframe[]>; right: Record<string, readonly Keyframe[]> } {
  const left: Record<string, readonly Keyframe[]> = {};
  const right: Record<string, readonly Keyframe[]> = {};

  for (const [prop, list] of Object.entries(keyframes)) {
    if (list.length === 0) continue;
    const boundaryVal = evaluateKeyframes(list, frac, list[0].value);
    const lKeys: Keyframe[] = [];
    const rKeys: Keyframe[] = [];

    for (const k of list) {
      if (k.at < frac) {
        lKeys.push({ ...k, at: k.at / frac });
      } else if (k.at === frac) {
        lKeys.push({ ...k, at: 1 });
        rKeys.push({ ...k, at: 0 });
      } else {
        rKeys.push({ ...k, at: (k.at - frac) / (1 - frac) });
      }
    }

    if (lKeys.length > 0 && lKeys[lKeys.length - 1].at < 1) {
      lKeys.push({ at: 1, value: boundaryVal, ease: 'linear' });
    }
    if (rKeys.length > 0 && rKeys[0].at > 0) {
      rKeys.unshift({ at: 0, value: boundaryVal, ease: lKeys[lKeys.length - 1]?.ease ?? 'linear' });
    }
    if (lKeys.length > 0) left[prop] = lKeys;
    if (rKeys.length > 0) right[prop] = rKeys;
  }

  return { left, right };
}
