// SPDX-License-Identifier: MIT

import { applyPresetFilterToRgba } from './catalog-filters-looks';
import { applyColorCurvesToRgba, COLOR_CURVES_DESCRIPTOR } from './color-curves';
import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import { applyLut17ToRgba, decodeLut17Base64 } from './lut-bridge';

export const COLOR_EFFECT_DESCRIPTORS: readonly EffectDescriptor[] = [
  {
    id: 'color:adjust',
    name: 'Color Adjust',
    category: 'color',
    description: 'Exposure, contrast, saturation, white balance, and tonal recovery',
    params: [
      { kind: 'range', key: 'exposure', label: 'Exposure', min: -2, max: 2, step: 0.05, defaultValue: 0 },
      { kind: 'range', key: 'contrast', label: 'Contrast', min: -1, max: 1, step: 0.02, defaultValue: 0 },
      { kind: 'range', key: 'saturation', label: 'Saturation', min: -1, max: 1, step: 0.02, defaultValue: 0 },
      { kind: 'range', key: 'temperature', label: 'Temperature', min: -1, max: 1, step: 0.02, defaultValue: 0 },
      { kind: 'range', key: 'highlights', label: 'Highlights', min: -1, max: 1, step: 0.02, defaultValue: 0 },
      { kind: 'range', key: 'shadows', label: 'Shadows', min: -1, max: 1, step: 0.02, defaultValue: 0 },
    ],
  },
  {
    id: 'color:vignette',
    name: 'Vignette',
    category: 'color',
    description: 'Smooth radial corner darkening',
    params: [
      { kind: 'range', key: 'amount', label: 'Amount', min: 0, max: 1, step: 0.02, defaultValue: 0.35 },
      { kind: 'range', key: 'radius', label: 'Radius', min: 0.2, max: 1, step: 0.02, defaultValue: 0.72 },
      { kind: 'range', key: 'softness', label: 'Softness', min: 0.1, max: 1, step: 0.02, defaultValue: 0.45 },
    ],
  },
  {
    id: 'color:mono',
    name: 'Monochrome',
    category: 'color',
    description: 'Clean luminance black-and-white grade',
    params: [
      { kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.02, defaultValue: 1 },
      { kind: 'range', key: 'contrast', label: 'Contrast', min: -0.5, max: 0.5, step: 0.02, defaultValue: 0.1 },
    ],
  },
  {
    id: 'color:cinematic',
    name: 'Cinematic Look',
    category: 'color',
    description: 'Preset filmic grading curves',
    params: [
      {
        kind: 'select',
        key: 'look',
        label: 'Look',
        defaultValue: 'warm-film',
        options: [
          { value: 'warm-film', label: 'Warm Film' },
          { value: 'teal-orange', label: 'Teal & Orange' },
          { value: 'matte-vintage', label: 'Matte Vintage' },
          { value: 'crisp-daylight', label: 'Crisp Daylight' },
        ],
      },
      { kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.02, defaultValue: 0.75 },
    ],
  },
  {
    id: 'lut:cube17',
    name: '3D LUT Grade',
    category: 'lut',
    description: 'Apply compact 17x17x17 3D LUT',
    params: [
      { kind: 'text', key: 'name', label: 'LUT Name', defaultValue: 'Custom LUT' },
      { kind: 'text', key: 'lutBase64', label: 'LUT Payload', defaultValue: '' },
      { kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.02, defaultValue: 1 },
    ],
  },
  COLOR_CURVES_DESCRIPTOR,
];

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function num(p: Readonly<Record<string, number | string | boolean>>, key: string, def = 0): number {
  const v = p[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : def;
}

function applyAdjust(rgba: Uint8ClampedArray, p: Readonly<Record<string, number | string | boolean>>): void {
  const gain = Math.pow(2, num(p, 'exposure'));
  const contrast = 1 + num(p, 'contrast') * 0.85;
  const sat = 1 + num(p, 'saturation');
  const temp = num(p, 'temperature') * 24;
  const hi = num(p, 'highlights') * 28;
  const sh = num(p, 'shadows') * 28;

  for (let i = 0; i < rgba.length; i += 4) {
    let r = rgba[i] * gain + temp;
    let g = rgba[i + 1] * gain;
    let b = rgba[i + 2] * gain - temp;
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const lift = sh * Math.max(0, 1 - lum * 2) + hi * Math.max(0, lum * 2 - 1);
    r = (r + lift - 127.5) * contrast + 127.5;
    g = (g + lift - 127.5) * contrast + 127.5;
    b = (b + lift - 127.5) * contrast + 127.5;
    const avg = 0.299 * r + 0.587 * g + 0.114 * b;
    rgba[i] = clamp255(avg + (r - avg) * sat);
    rgba[i + 1] = clamp255(avg + (g - avg) * sat);
    rgba[i + 2] = clamp255(avg + (b - avg) * sat);
  }
}

export function applyColorEffectsToRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  effects: readonly ResolvedEffect[]
): void {
  for (const fx of effects) {
    if (fx.effectId === 'color:adjust') {
      applyAdjust(rgba, fx.params);
    } else if (fx.effectId === 'color:mono') {
      const str = num(fx.params, 'strength', 1);
      const con = 1 + num(fx.params, 'contrast', 0.1);
      for (let i = 0; i < rgba.length; i += 4) {
        const y = ((0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) - 127.5) * con + 127.5;
        rgba[i] = clamp255(rgba[i] + (y - rgba[i]) * str);
        rgba[i + 1] = clamp255(rgba[i + 1] + (y - rgba[i + 1]) * str);
        rgba[i + 2] = clamp255(rgba[i + 2] + (y - rgba[i + 2]) * str);
      }
    } else if (fx.effectId === 'color:cinematic') {
      const look = String(fx.params.look ?? 'warm-film');
      const s = num(fx.params, 'strength', 0.75);
      const rMul = look === 'teal-orange' ? 1.08 : look === 'warm-film' ? 1.07 : 1.02;
      const bMul = look === 'teal-orange' ? 0.94 : look === 'crisp-daylight' ? 1.06 : 0.95;
      const floorLift = look === 'matte-vintage' ? 14 * s : 0;
      for (let i = 0; i < rgba.length; i += 4) {
        rgba[i] = clamp255(rgba[i] * (1 + (rMul - 1) * s) + floorLift);
        rgba[i + 1] = clamp255(rgba[i + 1] + floorLift * 0.8);
        rgba[i + 2] = clamp255(rgba[i + 2] * (1 + (bMul - 1) * s) + floorLift);
      }
    } else if (fx.effectId === 'color:vignette') {
      const amount = num(fx.params, 'amount', 0.35);
      const radius = num(fx.params, 'radius', 0.72);
      const soft = Math.max(0.05, num(fx.params, 'softness', 0.45));
      for (let y = 0; y < height; y += 1) {
        const ny = (y / Math.max(1, height - 1)) * 2 - 1;
        for (let x = 0; x < width; x += 1) {
          const nx = (x / Math.max(1, width - 1)) * 2 - 1;
          const dist = Math.hypot(nx, ny) * 0.7071;
          const t = Math.max(0, Math.min(1, (dist - radius) / soft));
          const mul = 1 - amount * (t * t * (3 - 2 * t));
          const idx = (y * width + x) * 4;
          rgba[idx] = clamp255(rgba[idx] * mul);
          rgba[idx + 1] = clamp255(rgba[idx + 1] * mul);
          rgba[idx + 2] = clamp255(rgba[idx + 2] * mul);
        }
      }
    } else if (fx.effectId === 'lut:cube17') {
      const table = decodeLut17Base64(String(fx.params.lutBase64 ?? ''));
      if (table) applyLut17ToRgba(rgba, table, num(fx.params, 'strength', 1));
    } else if (fx.effectId === 'color:curves') {
      applyColorCurvesToRgba(rgba, fx.params);
    } else {
      applyPresetFilterToRgba(rgba, fx);
    }
  }
}
