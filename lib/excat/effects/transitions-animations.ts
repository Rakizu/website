// SPDX-License-Identifier: MIT

import { evalCameraWiggle1D } from '../core/noise-and-curves';
import { evalSpringDamped } from './animations/easing-physics';
import { evalExtendedAnimation } from './catalog-animations-ext';
import { evalExtendedTransition } from './catalog-transitions-ext';
import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import { computeRotationAwareAutoZoom } from './vfx/motion-math';

function transDesc(id: string, name: string, description: string): EffectDescriptor {
  return {
    id,
    name,
    category: 'transition',
    description,
    params: [
      {
        kind: 'select',
        key: 'edge',
        label: 'Edge',
        defaultValue: 'in',
        options: [
          { value: 'in', label: 'Intro (In)' },
          { value: 'out', label: 'Outro (Out)' },
        ],
      },
      { kind: 'range', key: 'durationSec', label: 'Duration (s)', min: 0.1, max: 5, step: 0.05, defaultValue: 0.6 },
    ],
  };
}

function animDesc(id: string, name: string, description: string): EffectDescriptor {
  return {
    id,
    name,
    category: 'animation',
    description,
    params: [
      { kind: 'range', key: 'durationSec', label: 'Duration (s)', min: 0.1, max: 5, step: 0.05, defaultValue: 0.6 },
      { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.05, defaultValue: 0.8 },
    ],
  };
}

export const MOTION_EFFECT_DESCRIPTORS: readonly EffectDescriptor[] = [
  transDesc('transition:dissolve', 'Cross Dissolve', 'Smooth opacity fade transition'),
  transDesc('transition:dip-black', 'Dip to Black', 'Fade through black frame'),
  transDesc('transition:dip-white', 'Dip to White', 'Fade through white flash'),
  transDesc('transition:slide-left', 'Slide Left', 'Horizontal push from right edge'),
  transDesc('transition:slide-right', 'Slide Right', 'Horizontal push from left edge'),
  transDesc('transition:wipe-left', 'Wipe Left', 'Clean left-to-right reveal wipe'),
  transDesc('transition:zoom-in', 'Zoom Transition', 'Dynamic focal scale punch'),
  animDesc('anim:fade-in', 'Fade In', 'Soft clip entrance opacity'),
  animDesc('anim:fade-out', 'Fade Out', 'Soft clip exit opacity'),
  animDesc('anim:slide-up', 'Slide Up', 'Vertical rise into frame'),
  animDesc('anim:pop-in', 'Pop In', 'Elastic scale pop entrance'),
  animDesc('anim:zoom-pulse', 'Zoom Pulse', 'Looping rhythmic pulse scale'),
  animDesc('anim:float-loop', 'Gentle Float', 'Continuous vertical hover loop'),
];

export interface MotionModifier {
  readonly opacityMul: number;
  readonly dx: number;
  readonly dy: number;
  readonly scaleMul: number;
  readonly rotationDelta: number;
  readonly wipeLeft: number;
  readonly dipColor: string | null;
  readonly dipAmount: number;
}

function smooth(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
}

export function evaluateClipMotion(
  tInClipSec: number,
  clipDurationSec: number,
  effects: readonly ResolvedEffect[]
): MotionModifier {
  let opacityMul = 1;
  let dx = 0;
  let dy = 0;
  let scaleMul = 1;
  let rotationDelta = 0;
  let wipeLeft = 0;
  let dipColor: string | null = null;
  let dipAmount = 0;

  for (const fx of effects) {
    const dur = Math.max(0.05, Number(fx.params.durationSec ?? 0.6));
    const intensity = Number(fx.params.intensity ?? 0.8);
    const edge = String(fx.params.edge ?? 'in');

    const inU = Math.min(1, Math.max(0, tInClipSec / dur));
    const outU = Math.min(1, Math.max(0, (clipDurationSec - tInClipSec) / dur));
    const tProgress = edge === 'out' ? outU : inU;
    const inv = 1 - tProgress;

    if (fx.effectId === 'transition:dissolve') {
      opacityMul *= edge === 'out' && fx.params._paired ? 1 : tProgress;
    } else if (fx.effectId === 'transition:dip-black' || fx.effectId === 'transition:dip-white') {
      const amount = Math.max(0, inv);
      if (amount > dipAmount) {
        dipAmount = amount;
        dipColor = fx.effectId === 'transition:dip-white' ? '#FFFFFF' : '#000000';
      }
    } else if (fx.effectId === 'transition:slide-left') {
      dx += (edge === 'out' ? -inv : inv) * 0.5;
    } else if (fx.effectId === 'transition:slide-right') {
      dx += (edge === 'out' ? inv : -inv) * 0.5;
    } else if (fx.effectId === 'transition:wipe-left') {
      wipeLeft = Math.max(wipeLeft, inv);
    } else if (fx.effectId === 'transition:zoom-in') {
      scaleMul *= 1 + (1 - smooth(tProgress)) * 0.45;
      opacityMul *= smooth(tProgress);
    } else if (fx.effectId === 'anim:fade-in') {
      opacityMul *= inU;
    } else if (fx.effectId === 'anim:fade-out') {
      opacityMul *= outU;
    } else if (fx.effectId === 'anim:slide-up') {
      dy += (1 - smooth(inU)) * 0.25 * intensity;
      opacityMul *= smooth(inU);
    } else if (fx.effectId === 'anim:pop-in') {
      const s = evalSpringDamped(inU, 0.38, 14);
      scaleMul *= Math.max(0.05, 0.65 + 0.35 * s);
      opacityMul *= Math.min(1, inU * 2.5);
    } else if (fx.effectId === 'anim:zoom-pulse') {
      scaleMul *= 1 + Math.sin(tInClipSec * 4) * 0.06 * intensity;
    } else if (fx.effectId === 'anim:float-loop') {
      dy += Math.sin(tInClipSec * 2.5) * 0.035 * intensity;
      rotationDelta += Math.cos(tInClipSec * 2.5) * 1.5 * intensity;
    } else if (fx.effectId === 'vfx:camera-shake-pro' || fx.effectId === 'vfx:rebound-swing') {
      const ampPct = Number(fx.params.range_amplitude ?? 15);
      const freq = Math.max(0.4, Number(fx.params.speed_hz ?? 25) * 0.14);
      dx += evalCameraWiggle1D(tInClipSec, (ampPct / 100) * 0.06, freq, 17);
      dy += evalCameraWiggle1D(tInClipSec, (ampPct / 100) * 0.045, freq, 53);
      const rotDeg = evalCameraWiggle1D(tInClipSec, (ampPct / 100) * 6, freq * 0.75, 97);
      rotationDelta += rotDeg;
      scaleMul *= Math.max(Number(fx.params.auto_zoom ?? 1.02), computeRotationAwareAutoZoom(ampPct, (rotDeg * Math.PI) / 180, 16, 9));
    } else {
      const ext: Partial<MotionModifier> | null = evalExtendedTransition(fx, tProgress) ?? evalExtendedAnimation(fx, tInClipSec, inU, outU, intensity);
      if (ext) {
        if (ext.opacityMul !== undefined) opacityMul *= ext.opacityMul;
        if (ext.dx !== undefined) dx += ext.dx;
        if (ext.dy !== undefined) dy += ext.dy;
        if (ext.scaleMul !== undefined) scaleMul *= ext.scaleMul;
        if (ext.rotationDelta !== undefined) rotationDelta += ext.rotationDelta;
        if (ext.wipeLeft !== undefined) wipeLeft = Math.max(wipeLeft, ext.wipeLeft);
        if (ext.dipAmount !== undefined && ext.dipAmount > dipAmount) {
          dipAmount = ext.dipAmount;
          dipColor = ext.dipColor ?? '#000000';
        }
      }
    }
  }

  return { opacityMul, dx, dy, scaleMul, rotationDelta, wipeLeft, dipColor, dipAmount };
}
