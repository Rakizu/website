// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const MATTE_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.4, max: 1.5, step: 0.05, defaultValue: 0.7, unit: 'detik' },
  { kind: 'toggle' as const, key: 'matte_invert', label: 'Invert Matte', defaultValue: false, unit: 'bool' },
  { kind: 'range' as const, key: 'edge_feather', label: 'Edge Feather', min: 0, max: 50, step: 1, defaultValue: 5, unit: 'px' },
];

export const TRANSITIONS_LIGHT_OVERLAY: readonly EffectDescriptor[] = [
  { id: 'transition:ink-blot', name: 'Ink Splash', category: 'transition', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'alpha_matte', easing: 'linear' }, description: 'Spreading liquid ink reveal mask', params: MATTE_TR_PARAMS },
];
