// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const CAM_TR_PARAMS = [
  { kind: 'range' as const, key: 'duration', label: 'Duration', min: 0.15, max: 1.2, step: 0.05, defaultValue: 0.35, unit: 'detik' },
  { kind: 'range' as const, key: 'motion_blur', label: 'Motion Blur', min: 0, max: 100, step: 1, defaultValue: 80, unit: '%' },
  { kind: 'range' as const, key: 'zoom_factor', label: 'Zoom Factor', min: 1.5, max: 4.0, step: 0.1, defaultValue: 2.5, unit: 'x' },
  {
    kind: 'select' as const,
    key: 'direction',
    label: 'Direction',
    options: [{ value: 'L', label: 'Left' }, { value: 'R', label: 'Right' }, { value: 'U', label: 'Up' }, { value: 'D', label: 'Down' }],
    defaultValue: 'L',
    unit: 'enum',
  },
];

export const TRANSITIONS_BASIC_CAMERA: readonly EffectDescriptor[] = [
  { id: 'transition:pull-in', name: 'Pull In', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-in', behavior: { mode: 'camera_zoom', easing: 'ease-in-out-expo' }, description: 'Optical inward speed pull with blur peak at seam', params: CAM_TR_PARAMS },
  { id: 'transition:pull-out', name: 'Pull Out', category: 'transition', tier: 'free', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-out', behavior: { mode: 'camera_zoom', easing: 'ease-in-out-expo' }, description: 'Fast backward pull reveal transition', params: CAM_TR_PARAMS },
  { id: 'transition:hyperzoom', name: 'Hyperzoom Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-in', behavior: { mode: 'camera_zoom', easing: 'ease-in-out-expo' }, description: 'Multi-x deep hyperlapse optical dive', params: CAM_TR_PARAMS },
  { id: 'transition:crash-zoom', name: 'Crash Zoom Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-in', behavior: { mode: 'camera_zoom', easing: 'ease-in-out-expo' }, description: 'Hard impact punch zoom with directional smear', params: CAM_TR_PARAMS },
  { id: 'transition:dolly-zoom', name: 'Dolly Zoom Pro', category: 'transition', tier: 'pro', trackType: 'transition', supportsKeyframe: false, aliasOf: 'transition:zoom-in', behavior: { mode: 'camera_zoom', easing: 'ease-in-out-sine' }, description: 'Vertigo FOV counterpoint zoom transition', params: CAM_TR_PARAMS },
];
