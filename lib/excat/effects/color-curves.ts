// SPDX-License-Identifier: MIT

import { buildMonotoneCurveLut256 } from '../core/noise-and-curves';
import type { EffectDescriptor } from './effect-registry';

export const COLOR_CURVES_DESCRIPTOR: EffectDescriptor = {
  id: 'color:curves',
  name: 'RGB Curves',
  category: 'color',
  tier: 'pro',
  description: 'Monotone Cubic Hermite Spline S-curve tone control',
  params: [
    { kind: 'range', key: 'midtone', label: 'Midtone Lift', min: -0.35, max: 0.35, step: 0.01, defaultValue: 0 },
    { kind: 'range', key: 'contrast', label: 'S-Curve Slope', min: -0.3, max: 0.3, step: 0.01, defaultValue: 0.08 },
  ],
};

export function buildColorCurveLutFromParams(params: Readonly<Record<string, number | string | boolean>>): Uint8Array {
  const midRaw = typeof params.midtone === 'number' && Number.isFinite(params.midtone) ? params.midtone : 0;
  const scRaw = typeof params.contrast === 'number' && Number.isFinite(params.contrast) ? params.contrast : 0.08;
  const mid = Math.max(0.1, Math.min(0.9, 0.5 + midRaw));
  const sc = Math.max(-0.3, Math.min(0.3, scRaw));
  return buildMonotoneCurveLut256([
    { x: 0, y: 0 },
    { x: 0.25, y: Math.max(0.02, Math.min(0.98, 0.25 - sc * 0.4)) },
    { x: 0.5, y: mid },
    { x: 0.75, y: Math.max(0.02, Math.min(0.98, 0.75 + sc * 0.4)) },
    { x: 1, y: 1 },
  ]);
}

export function applyColorCurvesToRgba(rgba: Uint8ClampedArray, params: Readonly<Record<string, number | string | boolean>>): void {
  const curve = buildColorCurveLutFromParams(params);
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = curve[rgba[i]];
    rgba[i + 1] = curve[rgba[i + 1]];
    rgba[i + 2] = curve[rgba[i + 2]];
  }
}
