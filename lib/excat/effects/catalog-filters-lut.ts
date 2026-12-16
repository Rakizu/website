// SPDX-License-Identifier: MIT

import { evalPresetFilterRgb, type ColorPresetRecipe } from './catalog-filters-looks';
import { applyLut17ToRgba, buildIdentityLut17, LUT17_BYTE_LENGTH, LUT17_SIZE } from './lut-bridge';

const BAKED_CACHE = new Map<string, Uint8Array>();

export function bakePresetFilterLut17(recipe: ColorPresetRecipe, strength: number): Uint8Array {
  const qStrength = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0.85));
  const key = `${recipe.id}:${qStrength.toFixed(2)}`;
  const hit = BAKED_CACHE.get(key);
  if (hit) return hit;

  const lut = new Uint8Array(LUT17_BYTE_LENGTH);
  const maxIdx = LUT17_SIZE - 1;
  let ptr = 0;
  for (let b = 0; b < LUT17_SIZE; b += 1) {
    const bIn = (b / maxIdx) * 255;
    for (let g = 0; g < LUT17_SIZE; g += 1) {
      const gIn = (g / maxIdx) * 255;
      for (let r = 0; r < LUT17_SIZE; r += 1) {
        const [ro, go, bo] = evalPresetFilterRgb((r / maxIdx) * 255, gIn, bIn, recipe, qStrength);
        lut[ptr++] = ro;
        lut[ptr++] = go;
        lut[ptr++] = bo;
      }
    }
  }
  if (BAKED_CACHE.size >= 64) BAKED_CACHE.clear();
  BAKED_CACHE.set(key, lut);
  return lut;
}

/** Composes zero or more baked filter LUT17s with an optional trailing user 17^3 LUT into one GPU atlas source. */
export function composeFilterAndCubeLut17(
  filterSteps: readonly { readonly recipe: ColorPresetRecipe; readonly strength: number }[],
  userLut: { readonly table: Uint8Array; readonly strength: number } | null
): { readonly key: string; readonly table: Uint8Array } | null {
  if (filterSteps.length === 0 && !userLut) return null;
  if (filterSteps.length === 1 && !userLut) {
    const f = filterSteps[0];
    return { key: `flt:${f.recipe.id}:${f.strength.toFixed(2)}`, table: bakePresetFilterLut17(f.recipe, f.strength) };
  }

  const grid = buildIdentityLut17();
  const rgba = new Uint8ClampedArray((grid.length / 3) * 4);
  for (let i = 0, p = 0; i < grid.length; i += 3, p += 4) {
    rgba[p] = grid[i]; rgba[p + 1] = grid[i + 1]; rgba[p + 2] = grid[i + 2]; rgba[p + 3] = 255;
  }
  const keyParts: string[] = [];
  for (const step of filterSteps) {
    keyParts.push(`${step.recipe.id}:${step.strength.toFixed(2)}`);
    for (let p = 0; p < rgba.length; p += 4) {
      const [ro, go, bo] = evalPresetFilterRgb(rgba[p], rgba[p + 1], rgba[p + 2], step.recipe, step.strength);
      rgba[p] = ro; rgba[p + 1] = go; rgba[p + 2] = bo;
    }
  }
  if (userLut) {
    keyParts.push(`u:${userLut.strength.toFixed(2)}`);
    applyLut17ToRgba(rgba, userLut.table, userLut.strength);
  }
  const out = new Uint8Array(grid.length);
  for (let i = 0, p = 0; i < out.length; i += 3, p += 4) {
    out[i] = rgba[p]; out[i + 1] = rgba[p + 1]; out[i + 2] = rgba[p + 2];
  }
  return { key: keyParts.join('+'), table: out };
}
