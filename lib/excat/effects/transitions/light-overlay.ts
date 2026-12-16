// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const LIGHT_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.3, max: 1.5, step: 0.05, defaultValue: 0.6, unit: 'detik' },
  { kind: 'range' as const, key: 'exposure_peak', label: 'Exposure Peak', min: 0, max: 100, step: 1, defaultValue: 85, unit: '%' },
  { kind: 'range' as const, key: 'luma_softness', label: 'Luma Softness', min: 0.05, max: 0.5, step: 0.01, defaultValue: 0.2, unit: 'float' },
];

const MATTE_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.4, max: 1.5, step: 0.05, defaultValue: 0.7, unit: 'detik' },
  { kind: 'toggle' as const, key: 'matte_invert', label: 'Invert Matte', defaultValue: false, unit: 'bool' },
  { kind: 'range' as const, key: 'edge_feather', label: 'Edge Feather', min: 0, max: 50, step: 1, defaultValue: 5, unit: 'px' },
];

export const TRANSITIONS_LIGHT_OVERLAY: readonly EffectDescriptor[] = [
  { id: 'transition:exposure-flash', name: 'Exposure Flash Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dip-white', behavior: { mode: 'light_flash', easing: 'ease-in-out-quad' }, description: 'Bright cinematic stop flash across seam', params: LIGHT_TR_PARAMS },
  { id: 'transition:anamorphic-streak', name: 'Anamorphic Streak Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dip-white', behavior: { mode: 'light_streak', easing: 'ease-in-out-quad' }, description: 'Horizontal blue/gold anamorphic beam wipe', params: LIGHT_TR_PARAMS },
  { id: 'transition:paper-tear', name: 'Paper Tear / Rip Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:ink-blot', behavior: { mode: 'alpha_matte', easing: 'linear' }, description: 'Organic jagged paper tear reveal', params: MATTE_TR_PARAMS },
  { id: 'transition:ink-blot', name: 'Ink Blot / Splash Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'alpha_matte', easing: 'linear' }, description: 'Spreading liquid ink reveal mask', params: MATTE_TR_PARAMS },
  { id: 'transition:glass-shatter', name: 'Glass Shatter Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:ink-blot', behavior: { mode: 'alpha_matte', easing: 'linear' }, description: 'Fractured shard reveal matte', params: MATTE_TR_PARAMS },
  { id: 'transition:smoke-wipe', name: 'Smoke Wipe Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:ink-blot', behavior: { mode: 'alpha_matte', easing: 'ease-in-out-quad' }, description: 'Billowing smoke cloud seam transition', params: MATTE_TR_PARAMS },
];
