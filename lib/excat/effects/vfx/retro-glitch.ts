// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const RETRO_PARAMS = [
  { kind: 'range' as const, key: 'noise_grain', label: 'Noise Grain', min: 0, max: 100, step: 1, defaultValue: 30, unit: '%' },
  { kind: 'range' as const, key: 'texture_opacity', label: 'Texture Opacity', min: 0, max: 100, step: 1, defaultValue: 45, unit: '%' },
  { kind: 'range' as const, key: 'flicker_speed', label: 'Flicker Speed', min: 0, max: 100, step: 1, defaultValue: 20, unit: '%' },
  { kind: 'range' as const, key: 'color_filter', label: 'Color Filter', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
];

export const VFX_RETRO_GLITCH: readonly EffectDescriptor[] = [
  { id: 'vfx:film-burn', name: 'Film Burn', category: 'stylize', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_burn' }, description: 'Organic amber light burn streaks', params: RETRO_PARAMS },
];
