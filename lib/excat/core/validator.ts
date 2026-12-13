// SPDX-License-Identifier: MIT

import { sourceSpan } from './keyframes';
import { assertAcyclicSequenceDag, SUBCOMP_PREFIX } from './sequence-dag';
import type { ClipItem, ExcatDocument, Sequence } from './types';

export interface DocumentChanges {
  readonly clipsAdded: readonly string[];
  readonly clipsRemoved: readonly string[];
  readonly clipsChanged: readonly string[];
  readonly lanesChanged: readonly string[];
  readonly mediaChanged: readonly string[];
}

function validateClip(doc: ExcatDocument, seq: Sequence, clip: ClipItem, errors: string[]): void {
  if (!Number.isSafeInteger(clip.start) || clip.start < 0) errors.push(`Clip ${clip.id}: invalid start`);
  if (!Number.isSafeInteger(clip.length) || clip.length <= 0) errors.push(`Clip ${clip.id}: length must be > 0`);
  if (!Number.isSafeInteger(clip.sourceIn) || clip.sourceIn < 0) errors.push(`Clip ${clip.id}: invalid sourceIn`);
  if (!seq.lanes[clip.laneId]) errors.push(`Clip ${clip.id}: missing lane ${clip.laneId}`);
  if (clip.transform.opacity < 0 || clip.transform.opacity > 1) errors.push(`Clip ${clip.id}: opacity out of [0,1]`);

  const rates = clip.speed.kind === 'constant' ? [clip.speed.rate] : clip.speed.points.map((p) => p.rate);
  if (rates.length === 0 || rates.some((r) => r < 0.1 || r > 100)) {
    errors.push(`Clip ${clip.id}: speed rate must be within [0.1, 100]`);
  }

  for (const [prop, keys] of Object.entries(clip.keyframes)) {
    for (let i = 0; i < keys.length; i += 1) {
      if (keys[i].at < 0 || keys[i].at > 1) errors.push(`Clip ${clip.id}: keyframe ${prop} out of [0,1]`);
      if (i > 0 && keys[i].at <= keys[i - 1].at) errors.push(`Clip ${clip.id}: keyframe ${prop} not ascending`);
    }
  }

  const wantsTitle = clip.kind === 'title' || clip.kind === 'caption';
  if (wantsTitle && !clip.title) errors.push(`Clip ${clip.id}: title/caption requires title payload`);
  if (!wantsTitle && clip.title) errors.push(`Clip ${clip.id}: non-title clip cannot hold title payload`);

  if (clip.kind === 'media') {
    if (clip.mediaId?.startsWith(SUBCOMP_PREFIX)) {
      const subId = clip.mediaId.slice(SUBCOMP_PREFIX.length);
      if (!doc.sequences[subId]) errors.push(`Clip ${clip.id}: missing nested sequence ${subId}`);
    } else {
      const asset = clip.mediaId ? doc.media[clip.mediaId] : undefined;
      if (!asset) {
        errors.push(`Clip ${clip.id}: missing media ${clip.mediaId ?? 'null'}`);
      } else if ((asset.kind === 'video' || asset.kind === 'audio') && clip.sourceIn + sourceSpan(clip) > asset.duration) {
        errors.push(`Clip ${clip.id}: source range exceeds media duration`);
      }
    }
  }
}

export function validateDocument(doc: ExcatDocument): string[] {
  const errors: string[] = [];
  if (!doc.sequences[doc.activeSequenceId]) errors.push(`Missing active sequence ${doc.activeSequenceId}`);
  errors.push(...assertAcyclicSequenceDag(doc));

  for (const seqId of doc.sequenceOrder) {
    const seq = doc.sequences[seqId];
    if (!seq) {
      errors.push(`Sequence ${seqId} in sequenceOrder missing from map`);
      continue;
    }
    for (const laneId of seq.laneOrder) {
      if (!seq.lanes[laneId]) errors.push(`Lane ${laneId} missing from sequence ${seq.id}`);
    }
    const byLane = new Map<string, ClipItem[]>();
    for (const clip of Object.values(seq.clips)) {
      validateClip(doc, seq, clip, errors);
      const list = byLane.get(clip.laneId) ?? [];
      list.push(clip);
      byLane.set(clip.laneId, list);
    }
    for (const [laneId, clips] of byLane.entries()) {
      clips.sort((a, b) => a.start - b.start);
      for (let i = 1; i < clips.length; i += 1) {
        if (clips[i].start < clips[i - 1].start + clips[i - 1].length) {
          errors.push(`Lane ${laneId}: overlapping clips ${clips[i - 1].id} and ${clips[i].id}`);
        }
      }
    }
  }
  return errors;
}

export function diffDocument(prev: ExcatDocument, next: ExcatDocument): DocumentChanges {
  const prevClips: Record<string, ClipItem> = {};
  const nextClips: Record<string, ClipItem> = {};
  for (const seq of Object.values(prev.sequences)) Object.assign(prevClips, seq.clips);
  for (const seq of Object.values(next.sequences)) Object.assign(nextClips, seq.clips);

  const clipsAdded: string[] = [];
  const clipsChanged: string[] = [];
  const clipsRemoved: string[] = [];
  for (const id of Object.keys(nextClips)) {
    if (!prevClips[id]) clipsAdded.push(id);
    else if (prevClips[id] !== nextClips[id]) clipsChanged.push(id);
  }
  for (const id of Object.keys(prevClips)) {
    if (!nextClips[id]) clipsRemoved.push(id);
  }

  const lanesChanged: string[] = [];
  for (const seqId of new Set([...Object.keys(prev.sequences), ...Object.keys(next.sequences)])) {
    const pLanes = prev.sequences[seqId]?.lanes ?? {};
    const nLanes = next.sequences[seqId]?.lanes ?? {};
    for (const id of new Set([...Object.keys(pLanes), ...Object.keys(nLanes)])) {
      if (pLanes[id] !== nLanes[id]) lanesChanged.push(id);
    }
  }

  const mediaChanged: string[] = [];
  for (const id of new Set([...Object.keys(prev.media), ...Object.keys(next.media)])) {
    if (prev.media[id] !== next.media[id]) mediaChanged.push(id);
  }

  return { clipsAdded, clipsRemoved, clipsChanged, lanesChanged, mediaChanged };
}
