// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const GLITCH_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.15, max: 0.8, step: 0.05, defaultValue: 0.3, unit: 'detik' },
  { kind: 'range' as const, key: 'glitch_intensity', label: 'Glitch Intensity', min: 0, max: 100, step: 1, defaultValue: 75, unit: '%' },
  { kind: 'range' as const, key: 'rgb_shift', label: 'RGB Shift', min: 0, max: 100, step: 1, defaultValue: 60, unit: '%' },
];

const WARP_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.4, max: 1.5, step: 0.05, defaultValue: 0.7, unit: 'detik' },
  { kind: 'range' as const, key: 'perspective_fov', label: 'Perspective FOV', min: 30, max: 90, step: 1, defaultValue: 60, unit: 'derajat' },
  { kind: 'range' as const, key: 'warp_strength', label: 'Warp Strength', min: 0, max: 100, step: 1, defaultValue: 70, unit: '%' },
];

const MASK_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.2, max: 1.5, step: 0.05, defaultValue: 0.5, unit: 'detik' },
  { kind: 'range' as const, key: 'angle', label: 'Angle', min: 0, max: 360, step: 5, defaultValue: 0, unit: 'derajat' },
  { kind: 'range' as const, key: 'feather', label: 'Feather', min: 0, max: 50, step: 1, defaultValue: 0, unit: 'px' },
];

export const TRANSITIONS_GLITCH_3D_MASK: readonly EffectDescriptor[] = [
  { id: 'transition:pixel-melt', name: 'Pixel Melt Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:glitch-cut', behavior: { mode: 'glitch_melt', easing: 'ease-in-out-back' }, description: 'Vertical melting block glitch cut', params: GLITCH_TR_PARAMS },
  { id: 'transition:tv-shutoff', name: 'TV Shut Off Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dip-black', behavior: { mode: 'crt_collapse', easing: 'ease-in-out-expo' }, description: 'CRT horizontal collapse scan dot', params: GLITCH_TR_PARAMS },
  { id: 'transition:liquid-warp', name: 'Liquid Warp Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:ripple-dissolve', behavior: { mode: 'warp_3d', easing: 'ease-in-out-cubic' }, description: 'Viscous optical morph wave across cut', params: WARP_TR_PARAMS },
  { id: 'transition:3d-cube', name: '3D Cube Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:3d-flip', behavior: { mode: 'rotate_3d', easing: 'ease-in-out-cubic' }, description: '90-degree 3D cube face turn', params: WARP_TR_PARAMS },
  { id: 'transition:3d-flip', name: '3D Card Flip Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'flip_3d', easing: 'ease-in-out-cubic' }, description: 'Perspective Y-axis card flip cut', params: WARP_TR_PARAMS },
  { id: 'transition:page-curl', name: 'Page Curl Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:3d-flip', behavior: { mode: 'curl_3d', easing: 'ease-in-out-cubic' }, description: 'Corner curling book page peel', params: WARP_TR_PARAMS },
  { id: 'transition:elastic-bounce', name: 'Elastic Bounce Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:dissolve', behavior: { mode: 'slide_bounce', easing: 'ease-in-out-back' }, description: 'Overshoot bounce transition reveal', params: WARP_TR_PARAMS },
  { id: 'transition:clock-wipe', name: 'Clock Wipe', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'radial_wipe', easing: 'ease-out-quart' }, description: '360-degree clockwise angular sweep', params: MASK_TR_PARAMS },
  { id: 'transition:heart-mask', name: 'Heart Reveal', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'shape_mask', easing: 'ease-out-quart' }, description: 'Expanding center heart cutout', params: MASK_TR_PARAMS },
  { id: 'transition:star-mask', name: 'Star Reveal', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, behavior: { mode: 'shape_mask', easing: 'ease-out-quart' }, description: 'Expanding 5-point star wipe', params: MASK_TR_PARAMS },
];
