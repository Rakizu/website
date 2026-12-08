// SPDX-License-Identifier: MIT

import { STICKERS_CTA_WORD_UI, type ExtendedStickerEntry } from './stickers/cta-word-ui';
import { STICKERS_MOOD_AESTHETIC_CENSOR } from './stickers/mood-aesthetic-censor';

export type ShapeKind = 'rect' | 'rounded-rect' | 'circle' | 'star' | 'arrow' | 'pill';

export interface ShapeSpec {
  readonly shape: ShapeKind;
  readonly fill: string;
  readonly fillEnd?: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly widthFrac: number;
  readonly heightFrac: number;
  readonly cornerRadius: number;
  readonly shadowBlur: number;
  readonly labelText?: string;
}

export const BUILTIN_STICKER_SHAPES: readonly { readonly id: string; readonly name: string; readonly spec: ShapeSpec; readonly category?: string; readonly tier?: 'free' | 'pro' }[] = [
  { id: 'shape:lower-third', name: 'Lower-Third Plate', category: 'cta', tier: 'free', spec: { shape: 'rounded-rect', fill: '#0B1E4D', fillEnd: '#1B45B4', stroke: '#C79A45', strokeWidth: 3, widthFrac: 0.72, heightFrac: 0.14, cornerRadius: 12, shadowBlur: 10 } },
  { id: 'shape:spotlight-circle', name: 'Spotlight Circle', category: 'mood', tier: 'free', spec: { shape: 'circle', fill: '#1B45B4', fillEnd: '#0B1E4D', stroke: '#FDFCFA', strokeWidth: 4, widthFrac: 0.28, heightFrac: 0.28, cornerRadius: 0, shadowBlur: 12 } },
  { id: 'shape:gold-star', name: 'Gold Star Badge', category: 'doodle', tier: 'free', spec: { shape: 'star', fill: '#C79A45', fillEnd: '#F59E0B', stroke: '#0B1E4D', strokeWidth: 3, widthFrac: 0.22, heightFrac: 0.22, cornerRadius: 0, shadowBlur: 8 } },
  { id: 'shape:callout-arrow', name: 'Callout Arrow', category: 'mood', tier: 'free', spec: { shape: 'arrow', fill: '#C79A45', stroke: '#0B1E4D', strokeWidth: 3, widthFrac: 0.26, heightFrac: 0.14, cornerRadius: 0, shadowBlur: 6 } },
  { id: 'shape:pill-tag', name: 'Pill Tag', category: 'cta', tier: 'free', spec: { shape: 'pill', fill: '#0B1E4D', stroke: '#C79A45', strokeWidth: 2, widthFrac: 0.34, heightFrac: 0.08, cornerRadius: 999, shadowBlur: 6 } },
  { id: 'shape:frame-border', name: 'Frame Border', category: 'aesthetic', tier: 'free', spec: { shape: 'rect', fill: 'transparent', stroke: '#C79A45', strokeWidth: 6, widthFrac: 0.9, heightFrac: 0.85, cornerRadius: 0, shadowBlur: 0 } },
];

function mapExtSticker(s: ExtendedStickerEntry) {
  return {
    id: s.id,
    name: s.name,
    category: s.category,
    tier: s.tier,
    spec: {
      shape: 'pill' as const,
      fill: s.bg,
      stroke: s.accent,
      strokeWidth: 2,
      widthFrac: s.category === 'censor' ? 0.36 : 0.28,
      heightFrac: s.category === 'censor' ? 0.1 : 0.09,
      cornerRadius: 10,
      shadowBlur: 6,
      labelText: s.labelText,
    },
  };
}

export const BUILTIN_STICKER_SHAPES_ALL = [
  ...BUILTIN_STICKER_SHAPES,
  ...STICKERS_CTA_WORD_UI.map(mapExtSticker),
  ...STICKERS_MOOD_AESTHETIC_CENSOR.map(mapExtSticker),
] as const;

export function findStickerEntry(id: string | null | undefined) {
  return BUILTIN_STICKER_SHAPES_ALL.find((s) => s.id === id) ?? BUILTIN_STICKER_SHAPES[0];
}

export function computeShapeBounds(spec: ShapeSpec, frameW: number, frameH: number): { readonly width: number; readonly height: number; readonly overscan: number } {
  const width = Math.max(8, Math.round(spec.widthFrac * frameW));
  const height = Math.max(8, Math.round(spec.heightFrac * frameH));
  return { width, height, overscan: Math.ceil(spec.strokeWidth + spec.shadowBlur * 1.5) };
}

function buildStarPath(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, rOut: number): void {
  const rIn = rOut * 0.45;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? rOut : rIn;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
}

export function renderShapeCanvas2D(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, spec: ShapeSpec, frameW: number, frameH: number): void {
  const { width: w, height: h } = computeShapeBounds(spec, frameW, frameH);
  ctx.save();
  if (spec.shadowBlur > 0) {
    ctx.shadowColor = 'rgba(4, 10, 26, 0.35)';
    ctx.shadowBlur = spec.shadowBlur;
    ctx.shadowOffsetY = 3;
  }
  ctx.beginPath();
  if (spec.shape === 'circle') ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  else if (spec.shape === 'star') buildStarPath(ctx, Math.min(w, h) * 0.5);
  else if (spec.shape === 'arrow') {
    ctx.moveTo(-w * 0.5, -h * 0.22); ctx.lineTo(w * 0.12, -h * 0.22); ctx.lineTo(w * 0.12, -h * 0.5);
    ctx.lineTo(w * 0.5, 0); ctx.lineTo(w * 0.12, h * 0.5); ctx.lineTo(w * 0.12, h * 0.22); ctx.lineTo(-w * 0.5, h * 0.22);
    ctx.closePath();
  } else if (spec.shape === 'rounded-rect' || spec.shape === 'pill') {
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, spec.shape === 'pill' ? Math.min(spec.cornerRadius, h * 0.5) : spec.cornerRadius);
  } else ctx.rect(-w * 0.5, -h * 0.5, w, h);

  if (spec.fill !== 'transparent') {
    if (spec.fillEnd) {
      const grad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, spec.fill); grad.addColorStop(1, spec.fillEnd);
      ctx.fillStyle = grad;
    } else ctx.fillStyle = spec.fill;
    ctx.fill();
  }
  if (spec.strokeWidth > 0 && spec.stroke !== 'transparent') {
    ctx.shadowBlur = 0; ctx.lineWidth = spec.strokeWidth; ctx.strokeStyle = spec.stroke; ctx.stroke();
  }
  if (spec.labelText) {
    ctx.shadowBlur = 0; ctx.fillStyle = spec.stroke === '#000000' ? '#FFFFFF' : spec.stroke;
    ctx.font = `800 ${Math.max(12, Math.round(h * 0.42))}px Inter, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(spec.labelText, 0, 0);
  }
  ctx.restore();
}
