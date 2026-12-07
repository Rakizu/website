import { ASPECT_OPTIONS } from '@/lib/studio/core/presets';
import type { AspectPresetId, CropRect, FramingSpec } from '@/lib/studio/core/types';

export function resolveAspectRatio(
  presetId: AspectPresetId,
  srcW: number,
  srcH: number
): number | null {
  if (presetId === 'free') return null;
  const matched = ASPECT_OPTIONS.find((item) => item.id === presetId);
  if (matched?.ratio) return matched.ratio;
  return srcH > 0 ? srcW / srcH : 1;
}

export function computeCropRectForAspect(
  aspectPreset: AspectPresetId,
  srcW: number,
  srcH: number
): CropRect {
  const ratio = resolveAspectRatio(aspectPreset, srcW, srcH);
  if (!ratio || srcW <= 0 || srcH <= 0) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }

  const srcRatio = srcW / srcH;
  if (Math.abs(srcRatio - ratio) < 0.01) {
    return { x: 0, y: 0, w: 1, h: 1 };
  }

  if (srcRatio > ratio) {
    const w = Math.max(0.1, Math.min(1, ratio / srcRatio));
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }

  const h = Math.max(0.1, Math.min(1, srcRatio / ratio));
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

export function getOrientedSourceSize(
  srcW: number,
  srcH: number,
  rotation: FramingSpec['rotation']
): { w: number; h: number } {
  if (rotation === 90 || rotation === 270) {
    return { w: Math.max(1, srcH), h: Math.max(1, srcW) };
  }
  return { w: Math.max(1, srcW), h: Math.max(1, srcH) };
}

export function computeOutputDimensions(
  srcW: number,
  srcH: number,
  framing: FramingSpec,
  maxEdgePx: number
): { width: number; height: number } {
  const oriented = getOrientedSourceSize(srcW, srcH, framing.rotation);
  const safeMax = Math.max(256, maxEdgePx);

  let targetRatio: number;
  if (framing.frameMode === 'pad') {
    targetRatio =
      resolveAspectRatio(framing.aspectPreset, oriented.w, oriented.h) ||
      oriented.w / oriented.h;
  } else {
    const cropW = Math.max(0.05, framing.cropRect.w) * oriented.w;
    const cropH = Math.max(0.05, framing.cropRect.h) * oriented.h;
    targetRatio = cropW / cropH;
  }

  let width: number;
  let height: number;
  if (framing.frameMode === 'pad') {
    const baseLong = Math.min(safeMax, Math.max(oriented.w, oriented.h, 1080));
    if (targetRatio >= 1) {
      width = baseLong;
      height = Math.round(baseLong / targetRatio);
    } else {
      height = baseLong;
      width = Math.round(baseLong * targetRatio);
    }
  } else {
    const rawW = Math.round(Math.max(0.05, framing.cropRect.w) * oriented.w);
    const rawH = Math.round(Math.max(0.05, framing.cropRect.h) * oriented.h);
    const longest = Math.max(rawW, rawH);
    const scale = longest > safeMax ? safeMax / longest : 1;
    width = Math.max(16, Math.round(rawW * scale));
    height = Math.max(16, Math.round(rawH * scale));
  }

  return { width: Math.max(16, width), height: Math.max(16, height) };
}

function drawRotatedSource(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  framing: FramingSpec
): void {
  const rad = (framing.rotation * Math.PI) / 180;
  const straightenRad = (framing.straightenDeg * Math.PI) / 180;
  const scaleX = framing.flipH ? -1 : 1;
  const scaleY = framing.flipV ? -1 : 1;
  const oriented = getOrientedSourceSize(source.width, source.height, framing.rotation);

  ctx.save();
  ctx.translate(oriented.w / 2, oriented.h / 2);
  ctx.rotate(rad + straightenRad);
  ctx.scale(scaleX * framing.zoom, scaleY * framing.zoom);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  ctx.restore();
}

export function renderGeometryLayer(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  outW: number,
  outH: number,
  framing: FramingSpec,
  options?: { drawPadBackdrop?: boolean }
): void {
  const oriented = getOrientedSourceSize(source.width, source.height, framing.rotation);
  const stage = document.createElement('canvas');
  stage.width = oriented.w;
  stage.height = oriented.h;
  const stageCtx = stage.getContext('2d');
  if (!stageCtx) return;

  drawRotatedSource(stageCtx, source, framing);

  if (framing.frameMode === 'pad') {
    const fitScale = Math.min(outW / oriented.w, outH / oriented.h);
    const drawW = oriented.w * fitScale;
    const drawH = oriented.h * fitScale;
    const dx = (outW - drawW) / 2;
    const dy = (outH - drawH) / 2;

    if (options?.drawPadBackdrop !== false) {
      if (framing.padBlurBackdrop) {
        const coverScale = Math.max(outW / oriented.w, outH / oriented.h) * 1.08;
        const bw = oriented.w * coverScale;
        const bh = oriented.h * coverScale;
        ctx.save();
        ctx.filter = 'blur(26px) brightness(0.86)';
        ctx.drawImage(stage, (outW - bw) / 2, (outH - bh) / 2, bw, bh);
        ctx.restore();
      } else {
        ctx.fillStyle = framing.padColor || '#F8F7F4';
        ctx.fillRect(0, 0, outW, outH);
      }
    }

    ctx.drawImage(stage, dx, dy, drawW, drawH);
    return;
  }

  const sx = Math.max(0, Math.min(0.95, framing.cropRect.x)) * oriented.w;
  const sy = Math.max(0, Math.min(0.95, framing.cropRect.y)) * oriented.h;
  const sw = Math.max(0.05, Math.min(1 - framing.cropRect.x, framing.cropRect.w)) * oriented.w;
  const sh = Math.max(0.05, Math.min(1 - framing.cropRect.y, framing.cropRect.h)) * oriented.h;
  ctx.drawImage(stage, sx, sy, sw, sh, 0, 0, outW, outH);
}
