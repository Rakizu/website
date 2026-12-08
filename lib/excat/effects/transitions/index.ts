// SPDX-License-Identifier: MIT

import { TRANSITIONS_BASIC_CAMERA } from './basic-camera';
import { TRANSITIONS_GLITCH_3D_MASK } from './glitch-3d-mask';
import { TRANSITIONS_LIGHT_OVERLAY } from './light-overlay';

export const ALL_TRANSITION_SPEC_DESCRIPTORS = [
  ...TRANSITIONS_BASIC_CAMERA,
  ...TRANSITIONS_LIGHT_OVERLAY,
  ...TRANSITIONS_GLITCH_3D_MASK,
] as const;
