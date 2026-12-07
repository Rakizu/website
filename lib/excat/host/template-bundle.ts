// SPDX-License-Identifier: MIT

import { sourceSpan } from '../core/keyframes';
import { asLen, asTick, rescale } from '../core/ticks';
import type { CanvasFrameSpec, ClipItem, ExcatDocument, MediaAsset } from '../core/types';
import { validateDocument } from '../core/validator';

export interface ExcatTemplateSpec {
  readonly schemaVersion: 1;
  readonly name: string;
  readonly frame: CanvasFrameSpec;
  readonly placeholderMediaIds: readonly string[];
  readonly doc: ExcatDocument;
}

export function createTemplateFromDocument(
  name: string,
  doc: ExcatDocument,
  placeholderMediaIds: readonly string[]
): ExcatTemplateSpec {
  const placeholderSet = new Set(placeholderMediaIds);
  const nextMedia: Record<string, MediaAsset> = {};
  for (const [id, asset] of Object.entries(doc.media)) {
    nextMedia[id] = placeholderSet.has(id)
      ? { ...asset, name: 'Placeholder Slot', fingerprint: '' }
      : asset;
  }
  const activeSeq = doc.sequences[doc.activeSequenceId];
  return {
    schemaVersion: 1,
    name,
    frame: activeSeq.frame,
    placeholderMediaIds: [...placeholderSet],
    doc: { ...doc, media: nextMedia },
  };
}

function clampClipToAsset(clip: ClipItem, asset: MediaAsset): ClipItem {
  if (asset.kind !== 'video' && asset.kind !== 'audio') return clip;
  const maxDur = asset.duration;
  let nextSourceIn = asTick(Math.min(clip.sourceIn, Math.max(0, maxDur - 1)));
  let nextLength = clip.length;
  const curSpan = sourceSpan({ length: nextLength, speed: clip.speed });
  const available = Math.max(1, maxDur - nextSourceIn);

  if (curSpan > available) {
    nextSourceIn = asTick(0);
    const fullSpan = sourceSpan({ length: nextLength, speed: clip.speed });
    if (fullSpan > maxDur) {
      nextLength = asLen(Math.max(1, rescale(nextLength, maxDur, fullSpan)));
      while (nextLength > 1 && sourceSpan({ length: nextLength, speed: clip.speed }) > maxDur) {
        nextLength = asLen(nextLength - 1);
      }
    }
  }
  return { ...clip, sourceIn: nextSourceIn, length: nextLength };
}

export function instantiateTemplate(
  template: ExcatTemplateSpec,
  bindings: Readonly<Record<string, MediaAsset>>
): { readonly ok: true; readonly doc: ExcatDocument } | { readonly ok: false; readonly errors: readonly string[] } {
  const missing = template.placeholderMediaIds.filter((slotId) => !bindings[slotId]);
  if (missing.length > 0) {
    return { ok: false, errors: missing.map((id) => `Missing media binding for slot ${id}`) };
  }

  const slotSet = new Set(template.placeholderMediaIds);
  const nextMedia: Record<string, MediaAsset> = { ...template.doc.media };
  for (const slotId of slotSet) {
    nextMedia[slotId] = { ...bindings[slotId], id: slotId };
  }

  const nextSequences: Record<string, (typeof template.doc.sequences)[string]> = {};
  for (const [seqId, seq] of Object.entries(template.doc.sequences)) {
    const nextClips: Record<string, ClipItem> = {};
    for (const [clipId, clip] of Object.entries(seq.clips)) {
      if (clip.mediaId && slotSet.has(clip.mediaId)) {
        nextClips[clipId] = clampClipToAsset(clip, nextMedia[clip.mediaId]);
      } else {
        nextClips[clipId] = clip;
      }
    }
    nextSequences[seqId] = { ...seq, clips: nextClips };
  }

  const nextDoc: ExcatDocument = { ...template.doc, media: nextMedia, sequences: nextSequences };
  const errors = validateDocument(nextDoc);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, doc: nextDoc };
}
