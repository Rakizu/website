// SPDX-License-Identifier: MIT

import type { CropRect, Transform2D } from '../core/types';
import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

function maskCommonParams(): EffectDescriptor['params'] {
  return [
    { kind: 'range', key: 'cx', label: 'Center X', min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
    { kind: 'range', key: 'cy', label: 'Center Y', min: 0, max: 1, step: 0.01, defaultValue: 0.5 },
    { kind: 'range', key: 'feather', label: 'Feather', min: 0, max: 1, step: 0.02, defaultValue: 0.1 },
    { kind: 'toggle', key: 'invert', label: 'Invert Mask', defaultValue: false },
  ];
}

export const MASK_EFFECT_DESCRIPTORS: readonly EffectDescriptor[] = [
  {
    id: 'mask:rect',
    name: 'Rectangle Mask',
    category: 'mask',
    description: 'Rectangular reveal or cutout in source coordinates',
    params: [
      ...maskCommonParams(),
      { kind: 'range', key: 'width', label: 'Width', min: 0.02, max: 1, step: 0.01, defaultValue: 0.6 },
      { kind: 'range', key: 'height', label: 'Height', min: 0.02, max: 1, step: 0.01, defaultValue: 0.6 },
    ],
  },
  {
    id: 'mask:circle',
    name: 'Circle / Ellipse Mask',
    category: 'mask',
    description: 'Circular spotlight mask in source coordinates',
    params: [
      ...maskCommonParams(),
      { kind: 'range', key: 'radius', label: 'Radius', min: 0.02, max: 1, step: 0.01, defaultValue: 0.35 },
    ],
  },
  {
    id: 'mask:linear',
    name: 'Linear Split Mask',
    category: 'mask',
    description: 'Directional half-plane split mask',
    params: [
      ...maskCommonParams(),
      { kind: 'range', key: 'angle', label: 'Angle', min: -180, max: 180, step: 1, defaultValue: 0 },
    ],
  },
];

export function mapFrameToSourceUv(
  fx: number,
  fy: number,
  transform: Transform2D,
  crop: CropRect
): { readonly u: number; readonly v: number; readonly inside: boolean } {
  const tx = fx - 0.5 - transform.x;
  const ty = fy - 0.5 - transform.y;
  const rad = (-transform.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const invScale = 1 / Math.max(1e-4, transform.scale);

  let dx = (tx * cos - ty * sin) * invScale;
  let dy = (tx * sin + ty * cos) * invScale;
  if (transform.flipX) dx = -dx;
  if (transform.flipY) dy = -dy;

  const cu = dx + 0.5;
  const cv = dy + 0.5;
  const u = crop.left + cu * (crop.right - crop.left);
  const v = crop.top + cv * (crop.bottom - crop.top);
  const inside = cu >= 0 && cu <= 1 && cv >= 0 && cv <= 1 && u >= 0 && u <= 1 && v >= 0 && v <= 1;
  return { u, v, inside };
}

function smoothFeather(signedDist: number, feather: number): number {
  const edge = Math.max(0.001, feather * 0.25);
  if (signedDist <= -edge) return 1;
  if (signedDist >= edge) return 0;
  const t = (edge - signedDist) / (2 * edge);
  return t * t * (3 - 2 * t);
}

export function evaluateMaskStackAlpha(u: number, v: number, masks: readonly ResolvedEffect[]): number {
  let alpha = 1;
  for (const m of masks) {
    const cx = Number(m.params.cx ?? 0.5);
    const cy = Number(m.params.cy ?? 0.5);
    const feather = Number(m.params.feather ?? 0.1);
    const invert = Boolean(m.params.invert);

    let signedDist = 0;
    if (m.effectId === 'mask:circle') {
      const r = Number(m.params.radius ?? 0.35);
      signedDist = Math.hypot(u - cx, v - cy) - r;
    } else if (m.effectId === 'mask:rect') {
      const hw = Number(m.params.width ?? 0.6) * 0.5;
      const hh = Number(m.params.height ?? 0.6) * 0.5;
      signedDist = Math.max(Math.abs(u - cx) - hw, Math.abs(v - cy) - hh);
    } else if (m.effectId === 'mask:linear') {
      const ang = (Number(m.params.angle ?? 0) * Math.PI) / 180;
      signedDist = (u - cx) * Math.cos(ang) + (v - cy) * Math.sin(ang);
    }

    let local = smoothFeather(signedDist, feather);
    if (invert) local = 1 - local;
    alpha *= local;
  }
  return alpha;
}

export function applyMasksToRgba(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  masks: readonly ResolvedEffect[]
): void {
  if (masks.length === 0) return;
  const wDen = Math.max(1, width - 1);
  const hDen = Math.max(1, height - 1);
  for (let y = 0; y < height; y += 1) {
    const v = y / hDen;
    for (let x = 0; x < width; x += 1) {
      const u = x / wDen;
      const i = (y * width + x) * 4 + 3;
      rgba[i] = Math.round(rgba[i] * evaluateMaskStackAlpha(u, v, masks));
    }
  }
}
