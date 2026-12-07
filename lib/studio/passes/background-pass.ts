import type { StudioEditState } from '@/lib/studio/core/types';
import { renderGeometryLayer } from './geometry-pass';

export function renderBackgroundAndSubject(
  ctx: CanvasRenderingContext2D,
  sourceCanvas: HTMLCanvasElement,
  cutoutCanvas: HTMLCanvasElement | null,
  outW: number,
  outH: number,
  state: StudioEditState
): void {
  const { background, framing } = state;

  if (!cutoutCanvas || background.mode === 'original') {
    renderGeometryLayer(ctx, sourceCanvas, outW, outH, framing, {
      drawPadBackdrop: true,
    });
    return;
  }

  if (background.mode === 'solid') {
    ctx.fillStyle = background.colorHex || '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
  } else if (background.mode === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, outW, outH);
    grad.addColorStop(0, background.gradientColors[0] || '#F8F7F4');
    grad.addColorStop(1, background.gradientColors[1] || '#DCE3F0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, outW, outH);
  } else if (background.mode === 'bokeh') {
    ctx.save();
    ctx.filter = `blur(${Math.max(4, background.bokehStrength)}px)`;
    renderGeometryLayer(ctx, sourceCanvas, outW, outH, framing, {
      drawPadBackdrop: true,
    });
    ctx.restore();
  }

  // Render cutout onto an isolated canvas so shadow applies strictly to the foreground contour.
  const subjectLayer = document.createElement('canvas');
  subjectLayer.width = outW;
  subjectLayer.height = outH;
  const subjectCtx = subjectLayer.getContext('2d');
  if (!subjectCtx) return;

  renderGeometryLayer(subjectCtx, cutoutCanvas, outW, outH, framing, {
    drawPadBackdrop: false,
  });

  ctx.save();
  if (background.softShadow && background.mode !== 'transparent') {
    const blur = Math.max(8, Math.round(Math.min(outW, outH) * 0.025));
    ctx.shadowColor = 'rgba(11, 30, 77, 0.24)';
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(blur * 0.45);
  }
  ctx.drawImage(subjectLayer, 0, 0);
  ctx.restore();
}
