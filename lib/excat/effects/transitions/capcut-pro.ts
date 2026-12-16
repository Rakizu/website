// SPDX-License-Identifier: MIT

import type { EffectDescriptor, EffectParamSpec } from '../effect-registry';

const BASE_TR: readonly EffectParamSpec[] = [
  { kind: 'range', key: 'durationSec', label: 'Duration', min: 0.15, max: 3.0, step: 0.05, defaultValue: 0.5, unit: 's' },
  { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 100, step: 1, defaultValue: 75, unit: '%' },
  { kind: 'range', key: 'feather', label: 'Feather', min: 0.01, max: 0.4, step: 0.01, defaultValue: 0.08 },
];

const SHUTTER_TR: readonly EffectParamSpec[] = [
  ...BASE_TR,
  { kind: 'range', key: 'blades', label: 'Shutter Blades', min: 4, max: 12, step: 1, defaultValue: 6 },
];

const FILM_ROLL_TR: readonly EffectParamSpec[] = [
  ...BASE_TR,
  { kind: 'range', key: 'rolls', label: 'Film Rolls', min: 1, max: 5, step: 1, defaultValue: 2 },
];

export const CAPCUT_PRO_TRANSITIONS: readonly EffectDescriptor[] = [
  { id: 'transition:mix-blur', name: 'Mix Blur Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'optical_blur_mix', easing: 'ease-in-out-sine' }, description: 'Optical lens defocus cross-dissolve peaking at cut seam', params: BASE_TR },
  { id: 'transition:black-fade-pro', name: 'Black Fade Cine', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dip-black', recommendedSfxSubcat: 'cinematic', behavior: { mode: 'asymmetric_dip_black', easing: 'ease-in-out-quad' }, description: 'Cinematic asymmetric dip through deep shadow black', params: BASE_TR },
  { id: 'transition:white-flash-pro', name: 'White Strobe Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dip-white', recommendedSfxSubcat: 'impact', behavior: { mode: 'gaussian_flash', easing: 'ease-in-out-expo' }, description: 'Gaussian overexposure strobe punch centered at seam', params: BASE_TR },
  { id: 'transition:camera-shutter', name: 'Camera Shutter Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ui', behavior: { mode: 'polygon_shutter_iris', easing: 'ease-in-out-expo' }, description: 'Mechanical N-blade camera aperture close and snap open', params: SHUTTER_TR },
  { id: 'transition:pull-left', name: 'Pull Left Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:slide-left', recommendedSfxSubcat: 'transition', behavior: { mode: 'kinematic_whip', easing: 'ease-in-out-expo' }, description: 'High-velocity leftward camera pull with directional smear', params: BASE_TR },
  { id: 'transition:pull-right', name: 'Pull Right Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:slide-right', recommendedSfxSubcat: 'transition', behavior: { mode: 'kinematic_whip', easing: 'ease-in-out-expo' }, description: 'High-velocity rightward camera pull with directional smear', params: BASE_TR },
  { id: 'transition:rotate-zoom', name: 'Rotate Zoom Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:spin-cw', recommendedSfxSubcat: 'transition', behavior: { mode: 'exp_zoom_spin', easing: 'ease-in-out-expo' }, description: 'Exponential perceptual zoom paired with clockwise camera twist', params: BASE_TR },
  { id: 'transition:chromatic-zoom', name: 'Chromatic Zoom Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'scifi', behavior: { mode: 'radial_rgb_zoom', easing: 'ease-in-out-expo' }, description: 'Radial Brown-Conrady chromatic RGB dispersion zoom', params: BASE_TR },
  { id: 'transition:film-roll', name: '35mm Film Roll Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'shutter_roll', easing: 'ease-in-out-cubic' }, description: 'Vertical 35mm projector gate roll with black shutter bar', params: FILM_ROLL_TR },
  { id: 'transition:split-quad', name: '4-Split Quad Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'ui', behavior: { mode: 'quad_sliding_split', easing: 'ease-out-quart' }, description: 'Four-quadrant symmetric sliding frame reveal', params: BASE_TR },
  { id: 'transition:glitch-rgb-tear', name: 'RGB Glitch Tear Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:glitch-cut', recommendedSfxSubcat: 'scifi', behavior: { mode: 'hash_glitch_tear', easing: 'ease-in-out-back' }, description: 'Deterministic scan-band tearing with RGB channel shear', params: BASE_TR },
  { id: 'transition:ripple-dissolve', name: 'Ripple Dissolve Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'foley', behavior: { mode: 'damped_ripple', easing: 'ease-in-out-sine' }, description: 'Concentric damped liquid wavefront displacement dissolve', params: BASE_TR },
];
