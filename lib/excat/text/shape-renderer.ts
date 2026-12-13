// SPDX-License-Identifier: MIT

export type ShapeKind = 'rect' | 'rounded-rect' | 'pill';

export interface ShapeSpec {
  readonly shape: ShapeKind;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly widthFrac: number;
  readonly heightFrac: number;
  readonly cornerRadius: number;
  readonly shadowBlur: number;
  readonly labelText?: string;
}

export interface FunctionalOverlayShape {
  readonly id: string;
  readonly name: string;
  readonly category: 'censor' | 'vlog_ui';
  readonly tier: 'free' | 'pro';
  readonly spec: ShapeSpec;
}

export const FUNCTIONAL_OVERLAY_SHAPES: readonly FunctionalOverlayShape[] = [
  { id: 'stk:blur-box', name: 'Privacy Blur Box', category: 'censor', tier: 'free', spec: { shape: 'pill', fill: 'rgba(24,24,27,0.82)', stroke: '#A1A1AA', strokeWidth: 2, widthFrac: 0.36, heightFrac: 0.1, cornerRadius: 10, shadowBlur: 6, labelText: 'BLUR' } },
  { id: 'stk:pixel-bar', name: 'Pixel Censor Bar', category: 'censor', tier: 'free', spec: { shape: 'pill', fill: '#18181B', stroke: '#71717A', strokeWidth: 2, widthFrac: 0.36, heightFrac: 0.1, cornerRadius: 10, shadowBlur: 6, labelText: '▓▓▓' } },
  { id: 'stk:audio-spectrum', name: 'Audio Spectrum Reactive Pro', category: 'vlog_ui', tier: 'pro', spec: { shape: 'pill', fill: 'rgba(11,11,14,0.68)', stroke: '#00D4DA', strokeWidth: 2, widthFrac: 0.28, heightFrac: 0.09, cornerRadius: 10, shadowBlur: 6, labelText: 'SPECTRUM' } },
];

export function findFunctionalOverlay(id: string | null | undefined): FunctionalOverlayShape {
  return FUNCTIONAL_OVERLAY_SHAPES.find((s) => s.id === id) ?? FUNCTIONAL_OVERLAY_SHAPES[0];
}

export const findStickerEntry = findFunctionalOverlay;

export function computeShapeBounds(spec: ShapeSpec, frameW: number, frameH: number): { readonly width: number; readonly height: number; readonly overscan: number } {
  const width = Math.max(8, Math.round(spec.widthFrac * frameW));
  const height = Math.max(8, Math.round(spec.heightFrac * frameH));
  return { width, height, overscan: Math.ceil(spec.strokeWidth + spec.shadowBlur * 1.5) };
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
  if (spec.shape === 'rounded-rect' || spec.shape === 'pill') {
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, spec.shape === 'pill' ? Math.min(spec.cornerRadius, h * 0.5) : spec.cornerRadius);
  } else {
    ctx.rect(-w * 0.5, -h * 0.5, w, h);
  }
  if (spec.fill !== 'transparent') { ctx.fillStyle = spec.fill; ctx.fill(); }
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
