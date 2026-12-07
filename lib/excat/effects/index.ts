// SPDX-License-Identifier: MIT

import { registerEffects } from './effect-registry';
import { COLOR_EFFECT_DESCRIPTORS } from './filters-color';
import { STYLIZE_EFFECT_DESCRIPTORS } from './filters-stylize';
import { MASK_EFFECT_DESCRIPTORS } from './mask-math';
import { MOTION_EFFECT_DESCRIPTORS } from './transitions-animations';

registerEffects([
  ...COLOR_EFFECT_DESCRIPTORS,
  ...STYLIZE_EFFECT_DESCRIPTORS,
  ...MOTION_EFFECT_DESCRIPTORS,
  ...MASK_EFFECT_DESCRIPTORS,
]);

export {
  getEffectDescriptor,
  listEffects,
  registerEffects,
  resolveEffectParams,
  type EffectCategory,
  type EffectDescriptor,
  type EffectParamSpec,
  type ResolvedEffect,
} from './effect-registry';
export { applyColorEffectsToRgba, COLOR_EFFECT_DESCRIPTORS } from './filters-color';
export { applyChromaKeyToRgba, applyStylizeEffectsToRgba, STYLIZE_EFFECT_DESCRIPTORS } from './filters-stylize';
export { applyMasksToRgba, evaluateMaskStackAlpha, mapFrameToSourceUv, MASK_EFFECT_DESCRIPTORS } from './mask-math';
export { evaluateClipMotion, MOTION_EFFECT_DESCRIPTORS, type MotionModifier } from './transitions-animations';
export {
  applyLut17ToRgba,
  buildIdentityLut17,
  buildLut17Atlas2D,
  decodeLut17Base64,
  encodeLut17Base64,
  LUT17_BYTE_LENGTH,
  LUT17_SIZE,
} from './lut-bridge';
