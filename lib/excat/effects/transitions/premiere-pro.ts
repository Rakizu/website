// SPDX-License-Identifier: MIT

import type { EffectDescriptor, EffectParamSpec } from '../effect-registry';

const BASE_PR: readonly EffectParamSpec[] = [
  { kind: 'range', key: 'durationSec', label: 'Duration', min: 0.15, max: 3.0, step: 0.05, defaultValue: 0.65, unit: 's' },
  { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 100, step: 1, defaultValue: 80, unit: '%' },
  { kind: 'range', key: 'feather', label: 'Feather', min: 0.01, max: 0.4, step: 0.01, defaultValue: 0.08 },
];

const BAND_PR: readonly EffectParamSpec[] = [
  ...BASE_PR,
  { kind: 'range', key: 'bands', label: 'Bands', min: 2, max: 16, step: 1, defaultValue: 6 },
];

const MOBIUS_PR: readonly EffectParamSpec[] = [
  ...BASE_PR,
  { kind: 'range', key: 'twist', label: 'Mobius Twist', min: 0.1, max: 4.0, step: 0.1, defaultValue: 1.5 },
];

export const PREMIERE_PRO_TRANSITIONS: readonly EffectDescriptor[] = [
  { id: 'transition:film-dissolve', name: 'Film Dissolve (Linear)', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ambience', behavior: { mode: 'linear_light_dissolve', easing: 'ease-in-out-sine' }, description: 'Premiere linear-light gamma 2.2 optical film crossfade', params: BASE_PR },
  { id: 'transition:additive-dissolve', name: 'Additive Dissolve', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'cinematic', behavior: { mode: 'additive_dissolve', easing: 'linear' }, description: 'Piecewise additive luminance buildup across cut seam', params: BASE_PR },
  { id: 'transition:non-additive-dissolve', name: 'Non-Additive Dissolve', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ambience', behavior: { mode: 'non_additive_luma', easing: 'ease-in-out-quad' }, description: 'Highlight-first luminance threshold crossfade reveal', params: BASE_PR },
  { id: 'transition:morph-cut', name: 'Morph Cut (Flow)', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:mix-blur', recommendedSfxSubcat: 'transition', behavior: { mode: 'optical_flow_morph', easing: 'ease-in-out-sine' }, description: 'Bidirectional optical-flow seamless jump-cut bridge', params: BASE_PR },
  { id: 'transition:push-up', name: 'Push Up', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'kinematic_push', easing: 'ease-in-out-cubic' }, description: '100% seamless upward slide push with velocity motion blur', params: BASE_PR },
  { id: 'transition:push-down', name: 'Push Down', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'kinematic_push', easing: 'ease-in-out-cubic' }, description: '100% seamless downward slide push with velocity motion blur', params: BASE_PR },
  { id: 'transition:barn-doors-v', name: 'Barn Doors Vertical', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ui', behavior: { mode: 'barn_doors_vertical', easing: 'ease-in-out-cubic' }, description: 'Symmetric vertical dual-leaf barn door split reveal', params: BASE_PR },
  { id: 'transition:iris-diamond', name: 'Iris Diamond', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ui', behavior: { mode: 'sdf_iris_diamond', easing: 'ease-out-quart' }, description: 'Aspect-corrected L1-norm diamond iris reveal', params: BASE_PR },
  { id: 'transition:iris-round', name: 'Iris Round', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ui', behavior: { mode: 'sdf_iris_round', easing: 'ease-out-quart' }, description: 'True pixel-circular Euclidean SDF iris wipe', params: BASE_PR },
  { id: 'transition:band-slide', name: 'Band Slide', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'alternating_band_slide', easing: 'ease-in-out-cubic' }, description: 'Alternating even/odd horizontal Venetian strip slide', params: BAND_PR },
  { id: 'transition:vr-chroma-leaks', name: 'VR Chroma Leaks', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:chromatic-zoom', recommendedSfxSubcat: 'scifi', behavior: { mode: 'vr_spectral_chroma', easing: 'ease-in-out-quad' }, description: 'Radial spectral RGB dispersion flare crossover', params: BASE_PR },
  { id: 'transition:vr-mobius-zoom', name: 'VR Mobius Zoom', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'cinematic', behavior: { mode: 'log_polar_mobius', easing: 'ease-in-out-expo' }, description: 'Log-polar Droste spiral Mobius hyperspace zoom', params: MOBIUS_PR },
];
