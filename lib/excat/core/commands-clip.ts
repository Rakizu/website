// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import { mapTimelineToSource } from './keyframes';
import { asLen, asTick, type Tick, type TickLen } from './ticks';
import { DEFAULT_CROP, DEFAULT_TRANSFORM, type ClipItem, type ExcatDocument, type Lane } from './types';
import type { ExcatCommand } from './command-types';
import { RefusedError, resolveClip, resolveSequence, splitKeyframesMap, updateSequence } from './command-utils';

type ClipCmd<Op extends ExcatCommand['op']> = Extract<ExcatCommand, { op: Op }>;

export function handleMediaAdd(doc: ExcatDocument, cmd: ClipCmd<'mediaAdd'>): ExcatDocument {
  return { ...doc, media: { ...doc.media, [cmd.asset.id]: cmd.asset } };
}

export function handleLaneAdd(doc: ExcatDocument, cmd: ClipCmd<'laneAdd'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const minted = mintId(doc.nextId, 'lane');
  const count = seq.laneOrder.filter((id) => seq.lanes[id]?.kind === cmd.kind).length + 1;
  const lane: Lane = {
    id: minted.id,
    kind: cmd.kind,
    name: cmd.name ?? `${cmd.kind[0].toUpperCase()}${cmd.kind.slice(1)} ${count}`,
    muted: false,
    hidden: false,
    locked: false,
  };
  return updateSequence(doc, {
    ...seq,
    laneOrder: [...seq.laneOrder, lane.id],
    lanes: { ...seq.lanes, [lane.id]: lane },
  }, minted.nextId);
}

export function handleLaneToggle(doc: ExcatDocument, cmd: ClipCmd<'laneToggle'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const lane = seq.lanes[cmd.laneId];
  if (!lane) throw new RefusedError('notFound', `Lane not found: ${cmd.laneId}`);
  return updateSequence(doc, {
    ...seq,
    lanes: { ...seq.lanes, [lane.id]: { ...lane, [cmd.field]: cmd.value } },
  });
}

export function findNonOverlappingStart(seq: ExcatDocument['sequences'][string], laneId: string, desiredStart: Tick, length: TickLen): Tick {
  const laneClips = Object.values(seq.clips).filter((c) => c.laneId === laneId).sort((a, b) => a.start - b.start);
  let candidate = Math.max(0, desiredStart);
  for (const c of laneClips) {
    if (candidate < c.start + c.length && candidate + length > c.start) candidate = c.start + c.length;
  }
  return asTick(candidate);
}

export function handleClipAdd(doc: ExcatDocument, cmd: ClipCmd<'clipAdd'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  if (!seq.lanes[cmd.laneId]) throw new RefusedError('notFound', `Lane not found: ${cmd.laneId}`);
  const minted = mintId(doc.nextId, 'clip');
  const clip: ClipItem = {
    id: minted.id,
    laneId: cmd.laneId,
    kind: cmd.kind,
    mediaId: cmd.mediaId,
    start: cmd.start,
    length: cmd.length,
    sourceIn: cmd.sourceIn ?? asTick(0),
    speed: { kind: 'constant', rate: 1 },
    reversed: false,
    transform: DEFAULT_TRANSFORM,
    crop: DEFAULT_CROP,
    blend: 'normal',
    volume: 1,
    fadeIn: asLen(0),
    fadeOut: asLen(0),
    effects: [],
    keyframes: {},
    title: cmd.title ?? null,
    linkGroup: null,
  };
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: clip } }, minted.nextId);
}

export function handleClipTrim(doc: ExcatDocument, cmd: ClipCmd<'clipTrim'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  if (cmd.edge === 'end') {
    if (cmd.to <= clip.start) throw new RefusedError('refused', 'Trim end must exceed clip start');
    const updated: ClipItem = { ...clip, length: asLen(cmd.to - clip.start) };
    return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: updated } });
  }
  const end = clip.start + clip.length;
  if (cmd.to < 0 || cmd.to >= end) throw new RefusedError('refused', 'Trim start out of range');
  const delta = cmd.to - clip.start;
  let nextSourceIn = clip.sourceIn;
  if (!clip.reversed && delta > 0) {
    nextSourceIn = mapTimelineToSource(clip, asLen(delta));
  } else if (!clip.reversed && delta < 0) {
    const backSpan = mapTimelineToSource({ ...clip, length: asLen(-delta) }, asLen(-delta)) - clip.sourceIn;
    if (clip.sourceIn < backSpan) throw new RefusedError('refused', 'Cannot trim start before media start');
    nextSourceIn = asTick(clip.sourceIn - backSpan);
  }
  const updated: ClipItem = { ...clip, start: cmd.to, length: asLen(end - cmd.to), sourceIn: nextSourceIn };
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: updated } });
}

export function handleClipSplit(doc: ExcatDocument, cmd: ClipCmd<'clipSplit'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  let nextId = doc.nextId;
  const nextClips = { ...seq.clips };

  for (const clipId of cmd.clipIds) {
    const clip = resolveClip(seq, clipId);
    if (cmd.at <= clip.start || cmd.at >= clip.start + clip.length) continue;

    const leftLen = asLen(cmd.at - clip.start);
    const rightLen = asLen(clip.start + clip.length - cmd.at);
    const frac = leftLen / clip.length;
    const { left: lKeys, right: rKeys } = splitKeyframesMap(clip.keyframes, frac);
    const splitSrc = mapTimelineToSource(clip, leftLen);
    const minted = mintId(nextId, 'clip');
    nextId = minted.nextId;

    const leftClip: ClipItem = {
      ...clip,
      length: leftLen,
      sourceIn: clip.reversed ? splitSrc : clip.sourceIn,
      keyframes: lKeys,
    };
    const rightClip: ClipItem = {
      ...clip,
      id: minted.id,
      start: cmd.at,
      length: rightLen,
      sourceIn: clip.reversed ? clip.sourceIn : splitSrc,
      keyframes: rKeys,
    };
    nextClips[leftClip.id] = leftClip;
    nextClips[rightClip.id] = rightClip;
  }

  return updateSequence(doc, { ...seq, clips: nextClips }, nextId);
}

export function handleClipMove(doc: ExcatDocument, cmd: ClipCmd<'clipMove'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  if (cmd.laneId && !seq.lanes[cmd.laneId]) throw new RefusedError('notFound', `Lane not found: ${cmd.laneId}`);
  const nextClips = { ...seq.clips };
  for (const id of cmd.clipIds) {
    const clip = resolveClip(seq, id);
    const nextStart = clip.start + cmd.delta;
    if (nextStart < 0) throw new RefusedError('refused', 'Clip cannot move before timeline start');
    nextClips[id] = { ...clip, start: asTick(nextStart), laneId: cmd.laneId ?? clip.laneId };
  }
  return updateSequence(doc, { ...seq, clips: nextClips });
}

export function handleClipRemove(doc: ExcatDocument, cmd: ClipCmd<'clipRemove'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const useRipple = Boolean(cmd.ripple) || seq.magnetic;
  const removed = cmd.clipIds.map((id) => resolveClip(seq, id));
  const nextClips = { ...seq.clips };
  for (const clip of removed) delete nextClips[clip.id];

  if (useRipple) {
    for (const r of removed) {
      for (const [id, c] of Object.entries(nextClips)) {
        if (c.laneId === r.laneId && c.start >= r.start + r.length) {
          nextClips[id] = { ...c, start: asTick(c.start - r.length) };
        }
      }
    }
  }
  return updateSequence(doc, { ...seq, clips: nextClips });
}
