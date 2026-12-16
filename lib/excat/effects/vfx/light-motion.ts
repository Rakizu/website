// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const LIGHT_PARAMS = [
  { kind: 'range' as const, key: 'glow_intensity', label: 'Glow Intensity', min: 0, max: 100, step: 1, defaultValue: 45, unit: '%' },
  { kind: 'range' as const, key: 'range_radius', label: 'Range Radius', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'speed', label: 'Speed', min: 0, max: 100, step: 1, defaultValue: 30, unit: '%' },
  { kind: 'range' as const, key: 'atmosphere', label: 'Atmosphere', min: 0, max: 100, step: 1, defaultValue: 25, unit: '%' },
];

const SHAKE_PARAMS = [
  { kind: 'range' as const, key: 'range_amplitude', label: 'Range Amplitude', min: 0, max: 100, step: 1, defaultValue: 15, unit: '%' },
  { kind: 'range' as const, key: 'speed_hz', label: 'Speed Hz', min: 0, max: 100, step: 1, defaultValue: 25, unit: '%' },
  { kind: 'range' as const, key: 'motion_blur', label: 'Motion Blur', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'auto_zoom', label: 'Auto Zoom', min: 1.0, max: 1.3, step: 0.01, defaultValue: 1.08, unit: 'x' },
];

export const VFX_LIGHT_MOTION: readonly EffectDescriptor[] = [
  { id: 'vfx:sunbeam', name: 'Sunbeam / God Rays', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_rays' }, description: 'Volumetric directional light shafts', params: LIGHT_PARAMS },
  { id: 'vfx:aura-glow', name: 'Aura Glow', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_glow' }, description: 'Soft luminous highlight aura', params: LIGHT_PARAMS },
  { id: 'vfx:camera-shake-pro', name: 'Camera Shake Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'oscillation', easing: 'sine_wave', autoCropCompensation: true }, description: 'Auto-zoom compensated organic handheld shake', params: SHAKE_PARAMS },
  { id: 'vfx:rebound-swing', name: 'Rebound Swing Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'oscillation', easing: 'sine_wave', autoCropCompensation: true }, description: 'Elastic pendulum sway with edge protection', params: SHAKE_PARAMS },
  { id: 'vfx:turbulent-displace', name: 'Turbulent Displace Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'warp', autoCropCompensation: true }, description: 'Organic heat-wave and water distortion', params: SHAKE_PARAMS },
  { id: 'vfx:liquid-warp', name: 'Liquid Warp Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'warp', autoCropCompensation: true }, description: 'Smooth viscous ripple displacement', params: SHAKE_PARAMS },
  { id: 'vfx:glass-ripple', name: 'Glass Ripple Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'refraction' }, description: 'Fluted crystal refraction bars', params: LIGHT_PARAMS },
  { id: 'vfx:party-strobe', name: 'Party Strobe', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:strobe', behavior: { mode: 'pulse_flash' }, description: 'Club strobe light bursts', params: LIGHT_PARAMS },
];
