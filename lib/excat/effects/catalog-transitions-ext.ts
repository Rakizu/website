// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import type { MotionModifier } from './transitions-animations';
import { evalGaussianFlashEnvelope, evalSeamlessZoomScale } from './transitions/transitions-physics';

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
  ['transition:whip-up', 'Whip Pan Up', 'Fast upward vertical whip cut'],
  ['transition:whip-down', 'Whip Pan Down', 'Fast downward vertical whip cut'],
  ['transition:blur-dissolve', 'Blur Dissolve', 'Soft optical defocus cross-blend'],
  ['transition:flash-glare', '2-Frame Glare', 'Crisp CapCut bright flare bridge'],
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

const EXT_ALIAS: Readonly<Record<string, string>> = {
  'transition:blur-dissolve': 'transition:mix-blur',
  'transition:flash-glare': 'transition:dip-white',
  'transition:flash-white': 'transition:dip-white',
  'transition:flash-black': 'transition:dip-black',
  'transition:burn': 'transition:dip-white',
  'transition:iris': 'transition:zoom-in',
  'transition:page-slide': 'transition:slide-left',
  'transition:shake-cut': 'transition:glitch-cut',
  'transition:light-sweep': 'transition:dip-white',
};

export const EXTENDED_TRANSITION_DESCRIPTORS: readonly EffectDescriptor[] = EXT_TRANSITIONS.map(([id, name, description]) => ({
  id,
  name,
  category: 'transition',
  description,
  ...(EXT_ALIAS[id] ? { aliasOf: EXT_ALIAS[id] } : {}),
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
  const edge = String(fx.params.edge ?? 'in');

  switch (fx.effectId) {
    case 'transition:luma-wipe':
    case 'transition:blinds-h':
    case 'transition:blinds-v':
    case 'transition:curtain':
      return edge === 'out' ? {} : { wipeLeft: invSmooth };
    case 'transition:spin-cw':
      return { rotationDelta: invSmooth * (edge === 'out' ? -180 : 180), scaleMul: 0.5 + 0.5 * smooth, opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:spin-ccw':
      return { rotationDelta: invSmooth * (edge === 'out' ? 180 : -180), scaleMul: 0.5 + 0.5 * smooth, opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:whip-left':
    case 'transition:page-slide':
      return { dx: invSmooth * (edge === 'out' ? -0.65 : 0.65), opacityMul: edge === 'out' ? 1 : Math.min(1, tProgress * 1.6) };
    case 'transition:whip-right':
      return { dx: invSmooth * (edge === 'out' ? 0.65 : -0.65), opacityMul: edge === 'out' ? 1 : Math.min(1, tProgress * 1.6) };
    case 'transition:whip-up':
      return { dy: invSmooth * (edge === 'out' ? -0.6 : 0.6), opacityMul: edge === 'out' ? 1 : Math.min(1, tProgress * 1.6) };
    case 'transition:whip-down':
      return { dy: invSmooth * (edge === 'out' ? 0.6 : -0.6), opacityMul: edge === 'out' ? 1 : Math.min(1, tProgress * 1.6) };
    case 'transition:flash-white':
    case 'transition:flash-glare':
    case 'transition:light-sweep':
    case 'transition:burn':
      return { dipColor: '#FFFFFF', dipAmount: evalGaussianFlashEnvelope(tProgress, fx.effectId === 'transition:flash-glare' ? 0.95 : 0.8, 0.22) };
    case 'transition:flash-black':
      return { dipColor: '#000000', dipAmount: evalGaussianFlashEnvelope(tProgress, 0.9, 0.22) };
    case 'transition:blur-dissolve':
      return { scaleMul: 1 + invSmooth * 0.12, opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:zoom-out':
    case 'transition:iris':
      return { scaleMul: 1 + invSmooth * (edge === 'out' ? -0.35 : 0.6), opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:doors-open':
    case 'transition:doors-close':
      return { scaleMul: 0.25 + 0.75 * smooth, opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:glitch-cut':
    case 'transition:mosaic':
    case 'transition:shake-cut':
    case 'transition:pixel-melt':
    case 'transition:tv-shutoff':
      return { dx: Math.sin(inv * 26) * 0.045 * inv, scaleMul: fx.effectId === 'transition:tv-shutoff' ? Math.max(0.05, smooth) : 1, opacityMul: edge === 'out' ? 1 : Math.min(1, tProgress * 1.8) };
    case 'transition:pull-in':
    case 'transition:hyperzoom':
    case 'transition:crash-zoom':
    case 'transition:dolly-zoom': {
      const zf = Math.max(0.4, Math.log(Math.max(1.2, Number(fx.params.zoom_factor ?? 2.5))));
      return { scaleMul: evalSeamlessZoomScale(smooth, zf, edge === 'out' ? 'out' : 'in'), opacityMul: edge === 'out' ? 1 : smooth };
    }
    case 'transition:pull-out':
    case 'transition:liquid-warp':
    case 'transition:elastic-bounce':
      return { scaleMul: evalSeamlessZoomScale(smooth, 0.85, edge === 'out' ? 'in' : 'out'), opacityMul: edge === 'out' ? 1 : smooth };
    case 'transition:exposure-flash':
    case 'transition:anamorphic-streak':
      return { dipColor: '#FFFFFF', dipAmount: evalGaussianFlashEnvelope(tProgress, Math.min(1, Number(fx.params.exposure_peak ?? 85) / 100), 0.18) };
    case 'transition:paper-tear':
    case 'transition:ink-blot':
    case 'transition:glass-shatter':
    case 'transition:smoke-wipe':
    case 'transition:clock-wipe':
    case 'transition:heart-mask':
    case 'transition:star-mask':
      return edge === 'out' ? {} : { wipeLeft: invSmooth };
    case 'transition:3d-cube':
    case 'transition:3d-flip':
    case 'transition:page-curl':
      return { rotationDelta: invSmooth * (edge === 'out' ? -25 : 25), scaleMul: 0.65 + 0.35 * smooth, opacityMul: edge === 'out' ? 1 : smooth };
    default:
      return null;
  }
}
