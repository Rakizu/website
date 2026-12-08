// SPDX-License-Identifier: MIT

import type { ExcatDocument } from './types';
import type { ExcatCommand } from './command-types';
import { RefusedError } from './command-utils';
import { applyClipTransitionRipple } from './transition-clamp';
import {
  handleClipAdd,
  handleClipMove,
  handleClipRemove,
  handleClipSplit,
  handleClipTrim,
  handleLaneAdd,
  handleLaneToggle,
  handleMediaAdd,
} from './commands-clip';
import {
  handleClipSetAudio,
  handleClipSetCrop,
  handleClipSetMeta,
  handleClipSetSpeed,
  handleClipSetTransform,
  handleEffectAdd,
  handleEffectRemove,
  handleEffectUpdate,
  handleKeyframeClear,
  handleKeyframeSet,
  handleSequenceSetFrame,
  handleSequenceSetLinkage,
} from './commands-props';
import {
  handleClipDetachAudio,
  handleClipFreezeFrame,
  handleClipSetReversed,
  handleClipToggleDisabled,
  handleClipTrimRippleEdge,
} from './commands-clip-extra';
import {
  handleSequenceAdd,
  handleSequenceRemove,
  handleSequenceRename,
  handleSequenceSelect,
} from './commands-sequence';
import {
  handleCaptionsApplyStyleAll,
  handleMarkerRemove,
  handleMarkerSet,
  handleTitleSet,
  handleTitleStyleWords,
} from './commands-text';
import { diffDocument, validateDocument, type DocumentChanges } from './validator';

export type CommandResult =
  | { readonly ok: true; readonly doc: ExcatDocument; readonly changes: DocumentChanges }
  | { readonly ok: false; readonly code: 'refused' | 'invalid' | 'notFound'; readonly errors: readonly string[] };

type AnyHandler = (doc: ExcatDocument, cmd: ExcatCommand) => ExcatDocument;

const HANDLERS: Record<ExcatCommand['op'], AnyHandler> = {
  mediaAdd: handleMediaAdd as AnyHandler,
  laneAdd: handleLaneAdd as AnyHandler,
  laneToggle: handleLaneToggle as AnyHandler,
  clipAdd: handleClipAdd as AnyHandler,
  clipTrim: handleClipTrim as AnyHandler,
  clipSplit: handleClipSplit as AnyHandler,
  clipMove: handleClipMove as AnyHandler,
  clipRemove: handleClipRemove as AnyHandler,
  clipFreezeFrame: handleClipFreezeFrame as AnyHandler,
  clipDetachAudio: handleClipDetachAudio as AnyHandler,
  clipSetReversed: handleClipSetReversed as AnyHandler,
  clipToggleDisabled: handleClipToggleDisabled as AnyHandler,
  clipTrimRippleEdge: handleClipTrimRippleEdge as AnyHandler,
  clipSetTransform: handleClipSetTransform as AnyHandler,
  clipSetCrop: handleClipSetCrop as AnyHandler,
  clipSetSpeed: handleClipSetSpeed as AnyHandler,
  clipSetAudio: handleClipSetAudio as AnyHandler,
  clipSetMeta: handleClipSetMeta as AnyHandler,
  clipTransitionRipple: ((doc: ExcatDocument, cmd: Extract<ExcatCommand, { op: 'clipTransitionRipple' }>) =>
    applyClipTransitionRipple(doc, cmd)) as AnyHandler,
  keyframeSet: handleKeyframeSet as AnyHandler,
  keyframeClear: handleKeyframeClear as AnyHandler,
  effectAdd: handleEffectAdd as AnyHandler,
  effectUpdate: handleEffectUpdate as AnyHandler,
  effectRemove: handleEffectRemove as AnyHandler,
  titleSet: handleTitleSet as AnyHandler,
  titleStyleWords: handleTitleStyleWords as AnyHandler,
  captionsApplyStyleAll: handleCaptionsApplyStyleAll as AnyHandler,
  markerSet: handleMarkerSet as AnyHandler,
  markerRemove: handleMarkerRemove as AnyHandler,
  sequenceSetFrame: handleSequenceSetFrame as AnyHandler,
  sequenceSetLinkage: handleSequenceSetLinkage as AnyHandler,
  sequenceAdd: handleSequenceAdd as AnyHandler,
  sequenceSelect: handleSequenceSelect as AnyHandler,
  sequenceRename: handleSequenceRename as AnyHandler,
  sequenceRemove: handleSequenceRemove as AnyHandler,
};

export function runBatch(doc: ExcatDocument, cmds: readonly ExcatCommand[]): CommandResult {
  let draft = doc;
  try {
    for (const cmd of cmds) {
      const handler = HANDLERS[cmd.op];
      if (!handler) return { ok: false, code: 'refused', errors: [`Unknown command op: ${String((cmd as { op: unknown }).op)}`] };
      draft = handler(draft, cmd);
    }
  } catch (err) {
    if (err instanceof RefusedError) {
      return { ok: false, code: err.code, errors: [err.message] };
    }
    if (err instanceof RangeError) {
      return { ok: false, code: 'invalid', errors: [err.message] };
    }
    const msg = err instanceof Error ? err.message : 'Unexpected command error';
    return { ok: false, code: 'invalid', errors: [msg] };
  }

  const errors = validateDocument(draft);
  if (errors.length > 0) {
    return { ok: false, code: 'invalid', errors };
  }
  return { ok: true, doc: draft, changes: diffDocument(doc, draft) };
}

export function runCommand(doc: ExcatDocument, cmd: ExcatCommand): CommandResult {
  return runBatch(doc, [cmd]);
}
