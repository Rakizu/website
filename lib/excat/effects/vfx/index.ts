// SPDX-License-Identifier: MIT

import { VFX_BODY_AI } from './body-catalog';
import { VFX_LIGHT_MOTION } from './light-motion';
import { VFX_OPENING_LENS } from './opening-lens';
import { VFX_RETRO_GLITCH } from './retro-glitch';
import { VFX_STYLE_PARTICLES } from './style-split-relight';

export const ALL_VFX_SPEC_DESCRIPTORS = [
  ...VFX_OPENING_LENS,
  ...VFX_RETRO_GLITCH,
  ...VFX_LIGHT_MOTION,
  ...VFX_STYLE_PARTICLES,
  ...VFX_BODY_AI,
] as const;

export { computeRotationAwareAutoZoom, easeOutCubic } from './motion-math';
