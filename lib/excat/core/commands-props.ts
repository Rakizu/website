// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import type { ExcatDocument } from './types';
import type { ExcatCommand } from './command-types';
import { resolveClip, resolveSequence, updateSequence } from './command-utils';

type PropCmd<Op extends ExcatCommand['op']> = Extract<ExcatCommand, { op: Op }>;

export function handleClipSetTransform(doc: ExcatDocument, cmd: PropCmd<'clipSetTransform'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, {
    ...seq,
    clips: {
      ...seq.clips,
      [clip.id]: { ...clip, transform: { ...clip.transform, ...cmd.patch }, blend: cmd.blend ?? clip.blend },
    },
  });
}

export function handleClipSetCrop(doc: ExcatDocument, cmd: PropCmd<'clipSetCrop'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, {
    ...seq,
    clips: { ...seq.clips, [clip.id]: { ...clip, crop: { ...clip.crop, ...cmd.patch } } },
  });
}

export function handleClipSetSpeed(doc: ExcatDocument, cmd: PropCmd<'clipSetSpeed'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  // Keep clip timeline duration fixed and adjust source consumption proportionally.
  return updateSequence(doc, {
    ...seq,
    clips: { ...seq.clips, [clip.id]: { ...clip, speed: cmd.speed } },
  });
}

export function handleClipSetAudio(doc: ExcatDocument, cmd: PropCmd<'clipSetAudio'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, {
    ...seq,
    clips: {
      ...seq.clips,
      [clip.id]: {
        ...clip,
        volume: cmd.volume ?? clip.volume,
        pan: cmd.pan !== undefined ? Math.max(-1, Math.min(1, cmd.pan)) : clip.pan,
        loop: cmd.loop !== undefined ? cmd.loop : clip.loop,
        cachedLufsGainDb: cmd.cachedLufsGainDb !== undefined ? cmd.cachedLufsGainDb : clip.cachedLufsGainDb,
        fadeIn: cmd.fadeIn ?? clip.fadeIn,
        fadeOut: cmd.fadeOut ?? clip.fadeOut,
      },
    },
  });
}

export function handleClipSetMeta(doc: ExcatDocument, cmd: PropCmd<'clipSetMeta'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  return updateSequence(doc, {
    ...seq,
    clips: {
      ...seq.clips,
      [clip.id]: {
        ...clip,
        targetClipId: cmd.targetClipId !== undefined ? cmd.targetClipId : clip.targetClipId,
        stickerMotion: cmd.stickerMotion ?? clip.stickerMotion,
      },
    },
  });
}

export function handleKeyframeSet(doc: ExcatDocument, cmd: PropCmd<'keyframeSet'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const existing = clip.keyframes[cmd.prop] ?? [];
  const filtered = existing.filter((k) => Math.abs(k.at - cmd.key.at) > 1e-6);
  const sorted = [...filtered, cmd.key].sort((a, b) => a.at - b.at);
  return updateSequence(doc, {
    ...seq,
    clips: { ...seq.clips, [clip.id]: { ...clip, keyframes: { ...clip.keyframes, [cmd.prop]: sorted } } },
  });
}

export function handleKeyframeClear(doc: ExcatDocument, cmd: PropCmd<'keyframeClear'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const nextKeys = { ...clip.keyframes };
  if (cmd.at === undefined) {
    delete nextKeys[cmd.prop];
  } else {
    const remaining = (nextKeys[cmd.prop] ?? []).filter((k) => Math.abs(k.at - cmd.at!) > 1e-6);
    if (remaining.length > 0) nextKeys[cmd.prop] = remaining;
    else delete nextKeys[cmd.prop];
  }
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: { ...clip, keyframes: nextKeys } } });
}

export function handleEffectAdd(doc: ExcatDocument, cmd: PropCmd<'effectAdd'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const minted = mintId(doc.nextId, 'fx');
  const updated = {
    ...clip,
    effects: [...clip.effects, { id: minted.id, effectId: cmd.effectId, enabled: true, params: cmd.params }],
  };
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: updated } }, minted.nextId);
}

export function handleEffectUpdate(doc: ExcatDocument, cmd: PropCmd<'effectUpdate'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const effects = clip.effects.map((fx) =>
    fx.id === cmd.fxId
      ? { ...fx, enabled: cmd.enabled ?? fx.enabled, params: cmd.params ? { ...fx.params, ...cmd.params } : fx.params }
      : fx
  );
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: { ...clip, effects } } });
}

export function handleEffectRemove(doc: ExcatDocument, cmd: PropCmd<'effectRemove'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  const effects = clip.effects.filter((fx) => fx.id !== cmd.fxId);
  return updateSequence(doc, { ...seq, clips: { ...seq.clips, [clip.id]: { ...clip, effects } } });
}

export function handleSequenceSetFrame(doc: ExcatDocument, cmd: PropCmd<'sequenceSetFrame'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  return updateSequence(doc, { ...seq, frame: { ...seq.frame, ...cmd.frame } });
}

export function handleSequenceSetLinkage(doc: ExcatDocument, cmd: PropCmd<'sequenceSetLinkage'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  return updateSequence(doc, {
    ...seq,
    magnetic: cmd.magnetic ?? seq.magnetic,
    linkedAudio: cmd.linkedAudio ?? seq.linkedAudio,
  });
}
