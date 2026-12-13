// SPDX-License-Identifier: MIT

import type { ExcatDocument } from './types';

export const SUBCOMP_PREFIX = 'seq:';
export const MAX_SUBCOMP_DEPTH = 8;

/** Validates that nested sequence references (Pre-Compose) form an acyclic DAG within MAX_SUBCOMP_DEPTH. */
export function assertAcyclicSequenceDag(doc: ExcatDocument): string[] {
  const errors: string[] = [];
  const state = new Map<string, 0 | 1 | 2>();

  const visit = (seqId: string, stack: string[]) => {
    if (stack.length > MAX_SUBCOMP_DEPTH) {
      errors.push(`Nested sequence depth exceeds ${MAX_SUBCOMP_DEPTH}: ${stack.join(' -> ')}`);
      return;
    }
    const s = state.get(seqId) ?? 0;
    if (s === 2) return;
    if (s === 1) {
      errors.push(`Circular nested sequence reference: ${[...stack, seqId].join(' -> ')}`);
      return;
    }
    state.set(seqId, 1);
    const seq = doc.sequences[seqId];
    if (seq) {
      for (const clip of Object.values(seq.clips)) {
        if (clip.mediaId?.startsWith(SUBCOMP_PREFIX)) {
          const childSeqId = clip.mediaId.slice(SUBCOMP_PREFIX.length);
          if (doc.sequences[childSeqId]) visit(childSeqId, [...stack, seqId]);
        }
      }
    }
    state.set(seqId, 2);
  };

  for (const seqId of doc.sequenceOrder) {
    if ((state.get(seqId) ?? 0) === 0) visit(seqId, []);
  }
  return errors;
}

/** Topological bottom-up sequence order so shared diamond sub-comps evaluate once per frame. */
export function collectSequenceDagOrder(doc: ExcatDocument, rootSeqId?: string, maxDepth = MAX_SUBCOMP_DEPTH): string[] {
  const order: string[] = [];
  const seen = new Set<string>();
  const visiting = new Set<string>();

  const walk = (seqId: string, depth: number) => {
    if (depth > maxDepth || seen.has(seqId) || visiting.has(seqId)) return;
    visiting.add(seqId);
    const seq = doc.sequences[seqId];
    if (seq) {
      for (const clip of Object.values(seq.clips)) {
        if (clip.mediaId?.startsWith(SUBCOMP_PREFIX)) {
          const childSeqId = clip.mediaId.slice(SUBCOMP_PREFIX.length);
          if (doc.sequences[childSeqId]) walk(childSeqId, depth + 1);
        }
      }
      order.push(seqId);
    }
    visiting.delete(seqId);
    seen.add(seqId);
  };

  walk(rootSeqId ?? doc.activeSequenceId, 0);
  return order;
}
