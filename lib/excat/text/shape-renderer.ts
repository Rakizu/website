// SPDX-License-Identifier: MIT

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
}

export const BUILTIN_STICKER_SHAPES: readonly { readonly id: string; readonly name: string; readonly spec: ShapeSpec }[] = [
  {
    id: 'shape:lower-third',
    name: 'Lower-Third Plate',
    spec: { shape: 'rounded-rect', fill: '#0B1E4D', fillEnd: '#1B45B4', stroke: '#C79A45', strokeWidth: 3, widthFrac: 0.72, heightFrac: 0.14, cornerRadius: 12, shadowBlur: 10 },
  },
  {
    id: 'shape:spotlight-circle',
    name: 'Spotlight Circle',
    spec: { shape: 'circle', fill: '#1B45B4', fillEnd: '#0B1E4D', stroke: '#FDFCFA', strokeWidth: 4, widthFrac: 0.28, heightFrac: 0.28, cornerRadius: 0, shadowBlur: 12 },
  },
  {
    id: 'shape:gold-star',
    name: 'Gold Star Badge',
    spec: { shape: 'star', fill: '#C79A45', fillEnd: '#F59E0B', stroke: '#0B1E4D', strokeWidth: 3, widthFrac: 0.22, heightFrac: 0.22, cornerRadius: 0, shadowBlur: 8 },
  },
  {
    id: 'shape:callout-arrow',
    name: 'Callout Arrow',
    spec: { shape: 'arrow', fill: '#C79A45', stroke: '#0B1E4D', strokeWidth: 3, widthFrac: 0.26, heightFrac: 0.14, cornerRadius: 0, shadowBlur: 6 },
  },
  {
    id: 'shape:pill-tag',
    name: 'Pill Tag',
    spec: { shape: 'pill', fill: '#0B1E4D', stroke: '#C79A45', strokeWidth: 2, widthFrac: 0.34, heightFrac: 0.08, cornerRadius: 999, shadowBlur: 6 },
  },
  {
    id: 'shape:frame-border',
    name: 'Frame Border',
    spec: { shape: 'rect', fill: 'transparent', stroke: '#C79A45', strokeWidth: 6, widthFrac: 0.9, heightFrac: 0.85, cornerRadius: 0, shadowBlur: 0 },
  },
];

export function computeShapeBounds(
  spec: ShapeSpec,
  frameW: number,
  frameH: number
): { readonly width: number; readonly height: number; readonly overscan: number } {
  const width = Math.max(8, Math.round(spec.widthFrac * frameW));
  const height = Math.max(8, Math.round(spec.heightFrac * frameH));
  const overscan = Math.ceil(spec.strokeWidth + spec.shadowBlur * 1.5);
  return { width, height, overscan };
}

function buildStarPath(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, rOut: number): void {
  const spikes = 5;
  const rIn = rOut * 0.45;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const r = i % 2 === 0 ? rOut : rIn;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function renderShapeCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  spec: ShapeSpec,
  frameW: number,
  frameH: number
): void {
  const { width: w, height: h } = computeShapeBounds(spec, frameW, frameH);
  ctx.save();
  if (spec.shadowBlur > 0) {
    ctx.shadowColor = 'rgba(4, 10, 26, 0.35)';
    ctx.shadowBlur = spec.shadowBlur;
    ctx.shadowOffsetY = 3;
  }

  ctx.beginPath();
  if (spec.shape === 'circle') {
    ctx.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
  } else if (spec.shape === 'star') {
    buildStarPath(ctx, Math.min(w, h) * 0.5);
  } else if (spec.shape === 'arrow') {
    ctx.moveTo(-w * 0.5, -h * 0.22);
    ctx.lineTo(w * 0.12, -h * 0.22);
    ctx.lineTo(w * 0.12, -h * 0.5);
    ctx.lineTo(w * 0.5, 0);
    ctx.lineTo(w * 0.12, h * 0.5);
    ctx.lineTo(w * 0.12, h * 0.22);
    ctx.lineTo(-w * 0.5, h * 0.22);
    ctx.closePath();
  } else if (spec.shape === 'rounded-rect' || spec.shape === 'pill') {
    const rad = spec.shape === 'pill' ? h * 0.5 : Math.min(spec.cornerRadius, Math.min(w, h) * 0.5);
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, rad);
  } else {
    ctx.rect(-w * 0.5, -h * 0.5, w, h);
  }

  if (spec.fill !== 'transparent') {
    if (spec.fillEnd) {
      const grad = ctx.createLinearGradient(-w * 0.5, 0, w * 0.5, 0);
      grad.addColorStop(0, spec.fill);
      grad.addColorStop(1, spec.fillEnd);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = spec.fill;
    }
    ctx.fill();
  }

  if (spec.strokeWidth > 0 && spec.stroke !== 'transparent') {
    ctx.shadowBlur = 0;
    ctx.lineWidth = spec.strokeWidth;
    ctx.strokeStyle = spec.stroke;
    ctx.stroke();
  }
  ctx.restore();
}
