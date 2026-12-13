// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import { applyGeometryStylizeToRgba, GEO_STYLIZE_DESCRIPTORS } from './stylize-geometry';
import { applyOpticStylizeToRgba, OPTIC_STYLIZE_DESCRIPTORS } from './stylize-optics';
import { applyRetroRhythmToRgba, RETRO_STYLIZE_DESCRIPTORS } from './stylize-retro-rhythm';
import { applyPhysicsVfxToRgba } from './vfx/optics-physics';

export const EXTENDED_STYLIZE_DESCRIPTORS: readonly EffectDescriptor[] = [
  ...OPTIC_STYLIZE_DESCRIPTORS,
  ...GEO_STYLIZE_DESCRIPTORS,
  ...RETRO_STYLIZE_DESCRIPTORS,
];

export function applyCatalogStylizeToRgba(
  rgba: Uint8ClampedArray,
  w: number,
  h: number,
  fx: ResolvedEffect
): boolean {
  if (fx.effectId.startsWith('vfx:')) return applyPhysicsVfxToRgba(rgba, w, h, fx);
  if (!fx.effectId.startsWith('fx:')) return false;
  if (applyOpticStylizeToRgba(rgba, w, h, fx)) return true;
  if (applyGeometryStylizeToRgba(rgba, w, h, fx)) return true;
  return applyRetroRhythmToRgba(rgba, w, h, fx);
}
