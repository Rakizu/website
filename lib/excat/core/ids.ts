// SPDX-License-Identifier: MIT

export type IdKind = 'seq' | 'lane' | 'clip' | 'media' | 'fx' | 'mask' | 'mark';

const VALID_KINDS = new Set<string>(['seq', 'lane', 'clip', 'media', 'fx', 'mask', 'mark']);

export function mintId(nextId: number, kind: IdKind): { readonly id: string; readonly nextId: number } {
  if (!Number.isSafeInteger(nextId) || nextId < 1) {
    throw new RangeError(`nextId must be a positive safe integer, got ${nextId}`);
  }
  return { id: `${kind}_${nextId}`, nextId: nextId + 1 };
}

export function idKind(id: string): IdKind | null {
  const idx = id.indexOf('_');
  if (idx <= 0) return null;
  const prefix = id.slice(0, idx);
  const suffix = id.slice(idx + 1);
  if (!VALID_KINDS.has(prefix) || !/^[1-9]\d*$/.test(suffix)) return null;
  return prefix as IdKind;
}
