// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import type { MotionModifier } from './transitions-animations';

const EXT_TRANSITIONS: readonly [string, string, string][] = [
  ['transition:luma-wipe', 'Luma Wipe', 'Crisp gradient sweep transition'],
  ['transition:doors-open', 'Doors Open', 'Horizontal center split reveal'],
  ['transition:doors-close', 'Doors Close', 'Closing gate transition'],
  ['transition:blinds-h', 'Venetian Blinds', 'Horizontal blind strip wipe'],
  ['transition:blinds-v', 'Vertical Blinds', 'Vertical curtain blind wipe'],
  ['transition:mosaic', 'Mosaic Cut', 'Pixel reveal cut transition'],
  ['transition:spin-cw', 'Spin Clockwise', 'Dynamic clockwise whirl entry'],
  ['transition:spin-ccw', 'Spin Counter', 'Counter-clockwise whirl transition'],
  ['transition:whip-left', 'Whip Pan Left', 'Rapid lateral camera whip left'],
  ['transition:whip-right', 'Whip Pan Right', 'Rapid lateral camera whip right'],
  ['transition:glitch-cut', 'Glitch Cut', 'Fast digital offset jump'],
  ['transition:flash-white', 'White Flash Cut', 'Bright strobe punch cut'],
  ['transition:flash-black', 'Black Flash Cut', 'Dark beat dip cut'],
  ['transition:burn', 'Film Burn', 'Warm exposure fade crossover'],
  ['transition:iris', 'Iris Reveal', 'Centered zoom iris expansion'],
  ['transition:curtain', 'Curtain Drop', 'Vertical downward cover drop'],
  ['transition:page-slide', 'Page Slide', 'Clean editorial slide reveal'],
  ['transition:zoom-out', 'Zoom Out', 'Wide pull-back lens transition'],
  ['transition:shake-cut', 'Impact Shake', 'Kinetic impact bump cut'],
  ['transition:light-sweep', 'Light Sweep', 'Bright diagonal highlight pass'],
];

export const EXTENDED_TRANSITION_DESCRIPTORS: readonly EffectDescriptor[] = EXT_TRANSITIONS.map(([id, name, description]) => ({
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
      options: [{ value: 'in', label: 'Intro (In)' }, { value: 'out', label: 'Outro (Out)' }],
    },
    { kind: 'range', key: 'durationSec', label: 'Duration (s)', min: 0.1, max: 5, step: 0.05, defaultValue: 0.6 },
  ],
}));

export function evalExtendedTransition(fx: ResolvedEffect, tProgress: number): Partial<MotionModifier> | null {
  if (!fx.effectId.startsWith('transition:')) return null;
  const inv = 1 - tProgress;
  const smooth = tProgress * tProgress * (3 - 2 * tProgress);
  const invSmooth = 1 - smooth;

  switch (fx.effectId) {
    case 'transition:luma-wipe':
    case 'transition:blinds-h':
    case 'transition:blinds-v':
    case 'transition:curtain':
      return { wipeLeft: invSmooth };
    case 'transition:spin-cw':
      return { rotationDelta: invSmooth * 180, scaleMul: 0.5 + 0.5 * smooth, opacityMul: smooth };
    case 'transition:spin-ccw':
      return { rotationDelta: -invSmooth * 180, scaleMul: 0.5 + 0.5 * smooth, opacityMul: smooth };
    case 'transition:whip-left':
    case 'transition:page-slide':
      return { dx: invSmooth * 0.65, opacityMul: Math.min(1, tProgress * 1.6) };
    case 'transition:whip-right':
      return { dx: -invSmooth * 0.65, opacityMul: Math.min(1, tProgress * 1.6) };
    case 'transition:flash-white':
    case 'transition:light-sweep':
    case 'transition:burn':
      return { dipColor: '#FFFFFF', dipAmount: inv * 0.85 };
    case 'transition:flash-black':
      return { dipColor: '#000000', dipAmount: inv * 0.9 };
    case 'transition:zoom-out':
    case 'transition:iris':
      return { scaleMul: 1 + invSmooth * 0.6, opacityMul: smooth };
    case 'transition:doors-open':
    case 'transition:doors-close':
      return { scaleMul: 0.25 + 0.75 * smooth, opacityMul: smooth };
    case 'transition:glitch-cut':
    case 'transition:mosaic':
    case 'transition:shake-cut':
      return { dx: Math.sin(inv * 26) * 0.045 * inv, opacityMul: Math.min(1, tProgress * 1.8) };
    default:
      return null;
  }
}
