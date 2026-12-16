// SPDX-License-Identifier: MIT

import { EXTENDED_ANIMATION_DESCRIPTORS } from './catalog-animations-ext';
import { EXTENDED_FILTER_DESCRIPTORS } from './catalog-filters-looks';
import { EXTENDED_STYLIZE_DESCRIPTORS } from './catalog-flash-glitch';
import { EXTENDED_TRANSITION_DESCRIPTORS } from './catalog-transitions-ext';
import { registerEffects } from './effect-registry';
import { COLOR_EFFECT_DESCRIPTORS } from './filters-color';
import { STYLIZE_EFFECT_DESCRIPTORS } from './filters-stylize';
import { MASK_EFFECT_DESCRIPTORS } from './mask-math';
import { ALL_TRANSITION_SPEC_DESCRIPTORS } from './transitions/index';
import { MOTION_EFFECT_DESCRIPTORS } from './transitions-animations';
import { ALL_VFX_SPEC_DESCRIPTORS } from './vfx/index';

registerEffects([
  ...COLOR_EFFECT_DESCRIPTORS,
  ...STYLIZE_EFFECT_DESCRIPTORS,
  ...MOTION_EFFECT_DESCRIPTORS,
  ...MASK_EFFECT_DESCRIPTORS,
  ...EXTENDED_FILTER_DESCRIPTORS,
  ...EXTENDED_STYLIZE_DESCRIPTORS,
  ...EXTENDED_TRANSITION_DESCRIPTORS,
  ...EXTENDED_ANIMATION_DESCRIPTORS,
  ...ALL_VFX_SPEC_DESCRIPTORS,
  ...ALL_TRANSITION_SPEC_DESCRIPTORS,
]);

export {
  getEffectDescriptor,
  listEffects,
  listVisibleEffects,
  registerEffects,
  resolveAliasedEffect,
  resolveEffectParams,
  type EffectCategory,
  type EffectDescriptor,
  type EffectParamSpec,
  type ResolvedEffect,
} from './effect-registry';
export { toCanonicalEffectSchemaJson, type CanonicalEffectSchemaJson } from './effect-schema-json';
export { computeRotationAwareAutoZoom, easeOutCubic } from './vfx/index';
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
