// SPDX-License-Identifier: MIT

import type { EffectDescriptor, EffectParamSpec } from '../effect-registry';

const BASE_AE: readonly EffectParamSpec[] = [
  { kind: 'range', key: 'durationSec', label: 'Duration', min: 0.15, max: 3.0, step: 0.05, defaultValue: 0.65, unit: 's' },
  { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 100, step: 1, defaultValue: 80, unit: '%' },
  { kind: 'range', key: 'feather', label: 'Feather', min: 0.01, max: 0.4, step: 0.01, defaultValue: 0.08 },
];

const ANGLE_AE: readonly EffectParamSpec[] = [
  ...BASE_AE,
  { kind: 'range', key: 'angleDeg', label: 'Wipe Angle', min: 0, max: 360, step: 5, defaultValue: 35, unit: 'deg' },
];

const GRID_AE: readonly EffectParamSpec[] = [
  ...BASE_AE,
  { kind: 'range', key: 'cols', label: 'Grid Cols', min: 2, max: 12, step: 1, defaultValue: 5 },
  { kind: 'range', key: 'rows', label: 'Grid Rows', min: 2, max: 10, step: 1, defaultValue: 4 },
];

const JAWS_AE: readonly EffectParamSpec[] = [
  ...BASE_AE,
  { kind: 'range', key: 'teeth', label: 'Teeth Count', min: 3, max: 20, step: 1, defaultValue: 8 },
];

export const AFTER_EFFECTS_TRANSITIONS: readonly EffectDescriptor[] = [
  { id: 'transition:ae-optics-comp', name: 'AE Optics Compensation', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'brown_conrady_optics', easing: 'ease-in-out-expo' }, description: 'Wide-angle pincushion/barrel Brown-Conrady lens pull', params: BASE_AE },
  { id: 'transition:ae-cc-light-wipe', name: 'AE CC Light Wipe', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'cinematic', behavior: { mode: 'light_edge_wipe', easing: 'ease-in-out-cubic' }, description: 'Directional wipe with glowing Gaussian seam emission', params: ANGLE_AE },
  { id: 'transition:ae-cc-scale-wipe', name: 'AE CC Scale Wipe', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'edge_clamp_stretch', easing: 'ease-in-out-expo' }, description: '1D directional pixel stretch wipe along cut line', params: ANGLE_AE },
  { id: 'transition:ae-cc-jaws', name: 'AE CC Jaws', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'action', behavior: { mode: 'serrated_jaws_sdf', easing: 'ease-in-out-cubic' }, description: 'Serrated triangular sawtooth jaw chomp wipe', params: JAWS_AE },
  { id: 'transition:ae-cc-grid-wipe', name: 'AE CC Grid Wipe', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:mosaic', recommendedSfxSubcat: 'ui', behavior: { mode: 'staggered_grid_wipe', easing: 'ease-out-quart' }, description: 'Staggered M x N cell scale mosaic reveal', params: GRID_AE },
  { id: 'transition:ae-cc-radial-scale', name: 'AE CC Radial ScaleWipe', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-in', recommendedSfxSubcat: 'cinematic', behavior: { mode: 'polar_radial_stretch', easing: 'ease-in-out-expo' }, description: 'Centrifugal polar stretch opening from frame center', params: BASE_AE },
  { id: 'transition:ae-cc-twister', name: 'AE CC Twister', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'transition', behavior: { mode: 'helical_twist_3d', easing: 'ease-in-out-cubic' }, description: 'Row-lagged helical 3D ribbon twist reveal to Clip B', params: BASE_AE },
  { id: 'transition:ae-turbulent-dissolve', name: 'AE Turbulent Dissolve', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:ink-blot', recommendedSfxSubcat: 'horror', behavior: { mode: 'fbm_turbulent_dissolve', easing: 'ease-in-out-sine' }, description: '3D fBm simplex turbulence distortion dissolve', params: BASE_AE },
  { id: 'transition:ae-card-wipe', name: 'AE Card Wipe 3D', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:mosaic', recommendedSfxSubcat: 'ui', behavior: { mode: 'perspective_card_wipe', easing: 'ease-in-out-cubic' }, description: 'M x N 3D perspective flipping tiles with front A / back B', params: GRID_AE },
  { id: 'transition:ae-linear-wipe', name: 'AE Linear Wipe (Angle)', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:wipe-left', recommendedSfxSubcat: 'transition', behavior: { mode: 'sdf_linear_angle', easing: 'ease-in-out-quad' }, description: 'Arbitrary theta angle directional wipe with smooth feather', params: ANGLE_AE },
  { id: 'transition:ae-dir-blur-cut', name: 'AE Directional Blur Cut', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:mix-blur', recommendedSfxSubcat: 'transition', behavior: { mode: 'directional_blur_seam', easing: 'ease-in-out-expo' }, description: 'Oriented directional motion blur peaking smoothly at cut', params: ANGLE_AE },
  { id: 'transition:ae-shatter-poly', name: 'AE Shatter / Voronoi', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, recommendedSfxSubcat: 'impact', behavior: { mode: 'voronoi_gravity_shatter', easing: 'ease-out-quart' }, description: 'Deterministic Voronoi glass shard drop revealing Clip B', params: GRID_AE },
];
