// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import { mapTimelineToSource } from './keyframes';
import { asLen, asTick, secondsToTicks } from './ticks';
import { DEFAULT_CROP, DEFAULT_TRANSFORM, type ClipItem, type ExcatDocument } from './types';
import type { ExcatCommand } from './command-types';
import { RefusedError, resolveClip, resolveSequence, splitKeyframesMap, updateSequence } from './command-utils';

type SeqCmd<Op extends ExcatCommand['op']> = Extract<ExcatCommand, { op: Op }>;

function shiftLaneClipsFrom(clips: Record<string, ClipItem>, laneId: string, fromTick: number, delta: number, skipId?: string): void {
  for (const [id, c] of Object.entries(clips)) {
    if (id !== skipId && c.laneId === laneId && c.start >= fromTick) {
      clips[id] = { ...c, start: asTick(Math.max(0, c.start + delta)) };
    }
  }
}

export function handleClipFreezeFrame(doc: ExcatDocument, cmd: SeqCmd<'clipFreezeFrame'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  if (clip.kind !== 'media' || !clip.mediaId) throw new RefusedError('refused', 'Freeze frame requires a media clip');
  const freezeLen = cmd.duration ?? asLen(secondsToTicks(3));
  const clips = { ...seq.clips };
  let nextId = doc.nextId;

  const end = clip.start + clip.length;
  const inside = cmd.at > clip.start && cmd.at < end;
  const insertAt = inside ? cmd.at : end;
  const srcAt = inside ? mapTimelineToSource(clip, asLen(cmd.at - clip.start)) : clip.sourceIn;
  shiftLaneClipsFrom(clips, clip.laneId, end, freezeLen, clip.id);

  if (inside) {
    const leftLen = asLen(cmd.at - clip.start);
    const rightLen = asLen(end - cmd.at);
    const { left: lk, right: rk } = splitKeyframesMap(clip.keyframes, leftLen / clip.length);
    const rightMint = mintId(nextId, 'clip');
    nextId = rightMint.nextId;
    clips[clip.id] = { ...clip, length: leftLen, keyframes: lk };
    clips[rightMint.id] = {
      ...clip,
      id: rightMint.id,
      start: asTick(cmd.at + freezeLen),
      length: rightLen,
      sourceIn: clip.reversed ? clip.sourceIn : srcAt,
      keyframes: rk,
    };
  }

  const freezeMint = mintId(nextId, 'clip');
  nextId = freezeMint.nextId;
  clips[freezeMint.id] = {
    ...clip,
    id: freezeMint.id,
    start: asTick(insertAt),
    length: freezeLen,
    sourceIn: srcAt,
    freezeFrame: true,
    volume: 0,
    audioMuted: true,
    keyframes: {},
    linkGroup: null,
  };

  return updateSequence(doc, { ...seq, clips }, nextId);
}

export function handleClipDetachAudio(doc: ExcatDocument, cmd: SeqCmd<'clipDetachAudio'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  if (clip.kind !== 'media' || !clip.mediaId) throw new RefusedError('refused', 'Detach audio requires a media clip');
  if (clip.audioMuted) throw new RefusedError('refused', 'Clip audio is already detached or muted');

  const end = clip.start + clip.length;
  let audioLaneId = seq.laneOrder.find((lid) => {
    const lane = seq.lanes[lid];
    if (!lane || lane.kind !== 'audio') return false;
    return !Object.values(seq.clips).some((c) => c.laneId === lid && c.start < end && c.start + c.length > clip.start);
  });

  let nextId = doc.nextId;
  const lanes = { ...seq.lanes };
  let laneOrder = [...seq.laneOrder];
  if (!audioLaneId) {
    const laneMint = mintId(nextId, 'lane');
    nextId = laneMint.nextId;
    audioLaneId = laneMint.id;
    const count = laneOrder.filter((id) => lanes[id]?.kind === 'audio').length + 1;
    lanes[audioLaneId] = { id: audioLaneId, kind: 'audio', name: `Audio ${count}`, muted: false, hidden: false, locked: false };
    laneOrder = [audioLaneId, ...laneOrder];
  }

  const clipMint = mintId(nextId, 'clip');
  nextId = clipMint.nextId;
  const group = clip.linkGroup ?? `grp_${clip.id}`;

  const audioClip: ClipItem = {
    id: clipMint.id,
    laneId: audioLaneId,
    kind: 'media',
    mediaId: clip.mediaId,
    start: clip.start,
    length: clip.length,
    sourceIn: clip.sourceIn,
    speed: clip.speed,
    reversed: clip.reversed,
    transform: DEFAULT_TRANSFORM,
    crop: DEFAULT_CROP,
    blend: 'normal',
    volume: clip.volume,
    fadeIn: clip.fadeIn,
    fadeOut: clip.fadeOut,
    effects: [],
    keyframes: {},
    title: null,
    linkGroup: group,
  };

  const nextClips = {
    ...seq.clips,
    [clip.id]: { ...clip, audioMuted: true, volume: 0, linkGroup: group },
    [audioClip.id]: audioClip,
  };
  return updateSequence(doc, { ...seq, laneOrder, lanes, clips: nextClips }, nextId);
}

export function handleClipSetReversed(doc: ExcatDocument, cmd: SeqCmd<'clipSetReversed'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: { ...clip, reversed: cmd.reversed } } });
}

export function handleClipToggleDisabled(doc: ExcatDocument, cmd: SeqCmd<'clipToggleDisabled'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: { ...clip, disabled: cmd.disabled } } });
}

export function handleClipTrimRippleEdge(doc: ExcatDocument, cmd: SeqCmd<'clipTrimRippleEdge'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const end = clip.start + clip.length;
  if (cmd.at <= clip.start || cmd.at >= end) throw new RefusedError('refused', 'Playhead must fall strictly inside clip');

  const clips = { ...seq.clips };
  const useRipple = Boolean(cmd.ripple) || seq.magnetic;

  if (cmd.edge === 'left') {
    const removed = asLen(cmd.at - clip.start);
    const nextSourceIn = clip.reversed ? clip.sourceIn : mapTimelineToSource(clip, removed);
    const nextLen = asLen(end - cmd.at);
    clips[clip.id] = { ...clip, start: useRipple ? clip.start : cmd.at, length: nextLen, sourceIn: nextSourceIn };
    if (useRipple) shiftLaneClipsFrom(clips, clip.laneId, end, -removed, clip.id);
  } else {
    const removed = asLen(end - cmd.at);
    clips[clip.id] = { ...clip, length: asLen(cmd.at - clip.start) };
    if (useRipple) shiftLaneClipsFrom(clips, clip.laneId, end, -removed, clip.id);
  }
  return updateSequence(doc, { ...seq, clips });
}
