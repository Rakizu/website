// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const OPENING_PARAMS = [
  { kind: 'range' as const, key: 'blur_radius', label: 'Blur Radius', min: 0, max: 100, step: 1, defaultValue: 65, unit: 'px' },
  { kind: 'range' as const, key: 'speed', label: 'Speed', min: 0, max: 100, step: 1, defaultValue: 35, unit: '%' },
  { kind: 'range' as const, key: 'intensity', label: 'Intensity', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
];

const LENS_PARAMS = [
  { kind: 'range' as const, key: 'sharpen', label: 'Sharpen', min: 0, max: 100, step: 1, defaultValue: 25, unit: '%' },
  { kind: 'range' as const, key: 'blur', label: 'Blur', min: 0, max: 100, step: 1, defaultValue: 15, unit: '%' },
  { kind: 'range' as const, key: 'filter_strength', label: 'Filter Strength', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'threshold', label: 'Threshold', min: 0, max: 100, step: 1, defaultValue: 70, unit: '%' },
];

export const VFX_OPENING_LENS: readonly EffectDescriptor[] = [
  { id: 'vfx:halo-blur', name: 'Halo Blur', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'progressive', easing: 'ease_out_cubic' }, description: 'Progressive circular opening blur', params: OPENING_PARAMS },
  { id: 'vfx:diamond-zoom', name: 'Diamond Zoom', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'progressive', easing: 'ease_out_cubic' }, description: 'Geometric diamond aperture intro', params: OPENING_PARAMS },
  { id: 'vfx:oblique-blur', name: 'Oblique Blur', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'progressive', easing: 'ease_out_cubic' }, description: 'Angled directional blur settle', params: OPENING_PARAMS },
  { id: 'vfx:smart-sharpen', name: 'Smart Sharpen', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'stylize:sharpen', behavior: { mode: 'kernel_sharpen' }, description: 'Threshold-guarded edge clarity (safe 15-35%)', params: LENS_PARAMS },
  { id: 'vfx:anamorphic-flare', name: 'Anamorphic Flare', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_bloom' }, description: 'Wide cinema horizontal streak flare', params: LENS_PARAMS },
  { id: 'vfx:rack-focus', name: 'Rack Focus', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'progressive', easing: 'ease_in_out' }, description: 'Shifting optical focal plane', params: LENS_PARAMS },
  { id: 'vfx:edge-glow', name: 'Edge Glow', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_edge' }, description: 'Luminous high-contrast edge halo', params: LENS_PARAMS },
  { id: 'vfx:ai-dof', name: 'AI Depth of Field', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:tilt-shift', behavior: { mode: 'depth_blur' }, description: 'Foreground sharp subject bokeh blur', params: LENS_PARAMS },
];
