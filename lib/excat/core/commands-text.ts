// SPDX-License-Identifier: MIT

import { mintId } from './ids';
import type { ExcatDocument, Marker, WordStyleRange } from './types';
import type { ExcatCommand } from './command-types';
import { RefusedError, resolveClip, resolveSequence, updateSequence } from './command-utils';

type TextCmd<Op extends ExcatCommand['op']> = Extract<ExcatCommand, { op: Op }>;

export function handleTitleSet(doc: ExcatDocument, cmd: TextCmd<'titleSet'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  if (!clip.title) throw new RefusedError('refused', `Clip ${clip.id} has no title payload`);
  return updateSequence(doc, {
    ...seq,
    clips: { ...seq.clips, [clip.id]: { ...clip, title: { ...clip.title, ...cmd.patch } } },
  });
}

function mergeWordStyles(
  existing: readonly WordStyleRange[],
  nextRange: WordStyleRange
): WordStyleRange[] {
  const result: WordStyleRange[] = [];
  for (const r of existing) {
    if (r.to <= nextRange.from || r.from >= nextRange.to) {
      result.push(r);
      continue;
    }
    if (r.from < nextRange.from) result.push({ ...r, to: nextRange.from });
    if (r.to > nextRange.to) result.push({ ...r, from: nextRange.to });
  }
  result.push(nextRange);
  return result.sort((a, b) => a.from - b.from);
}

export function handleTitleStyleWords(doc: ExcatDocument, cmd: TextCmd<'titleStyleWords'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const clip = resolveClip(seq, cmd.clipId);
  if (!clip.title) throw new RefusedError('refused', `Clip ${clip.id} has no title payload`);
  const len = clip.title.text.length;
  const from = Math.max(0, Math.min(len, cmd.from));
  const to = Math.max(0, Math.min(len, cmd.to));
  if (from >= to) throw new RefusedError('refused', 'Word style range must have from < to within text');

  const merged = mergeWordStyles(clip.title.wordStyles, { from, to, ...cmd.style });
  return updateSequence(doc, {
    ...seq,
    clips: { ...seq.clips, [clip.id]: { ...clip, title: { ...clip.title, wordStyles: merged } } },
  });
}

export function handleCaptionsApplyStyleAll(doc: ExcatDocument, cmd: TextCmd<'captionsApplyStyleAll'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const src = resolveClip(seq, cmd.sourceClipId);
  if (!src.title) throw new RefusedError('refused', `Clip ${src.id} has no title style payload`);
  const { font, size, color, align, weight, italic, letterSpacing, strokeColor, strokeWidth, shadowColor, shadowBlur, bgColor, bgEnabled } = src.title;
  const nextClips = { ...seq.clips };
  for (const [id, c] of Object.entries(nextClips)) {
    if (c.kind === 'caption' && c.title) {
      nextClips[id] = {
        ...c,
        title: {
          ...c.title,
          font,
          size,
          color,
          align,
          weight,
          italic,
          letterSpacing,
          strokeColor,
          strokeWidth,
          shadowColor,
          shadowBlur,
          bgColor,
          bgEnabled,
        },
      };
    }
  }
  return updateSequence(doc, { ...seq, clips: nextClips });
}

export function handleMarkerSet(doc: ExcatDocument, cmd: TextCmd<'markerSet'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const minted = mintId(doc.nextId, 'mark');
  const nextMark: Marker = { id: minted.id, at: cmd.at, label: cmd.label, kind: cmd.kind };
  const markers = [...seq.markers.filter((m) => m.at !== cmd.at), nextMark].sort((a, b) => a.at - b.at);
  return updateSequence(doc, { ...seq, markers }, minted.nextId);
}

export function handleMarkerRemove(doc: ExcatDocument, cmd: TextCmd<'markerRemove'>): ExcatDocument {
  const seq = resolveSequence(doc, cmd.sequenceId);
  const markers = seq.markers.filter((m) => m.id !== cmd.markerId);
  return updateSequence(doc, { ...seq, markers });
}
