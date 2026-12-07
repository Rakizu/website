import type { PrivacyBox, WatermarkSpec } from '@/lib/studio/core/types';

export function applyPrivacyRegions(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  regions: PrivacyBox[]
): void {
  if (!regions.length) return;

  for (const box of regions) {
    const px = Math.round(box.x * outW);
    const py = Math.round(box.y * outH);
    const pw = Math.max(8, Math.round(box.w * outW));
    const ph = Math.max(8, Math.round(box.h * outH));

    if (box.style === 'mosaic') {
      const blocksX = Math.max(4, Math.min(20, Math.round(pw / 14)));
      const blocksY = Math.max(4, Math.min(20, Math.round(ph / 14)));
      const tiny = document.createElement('canvas');
      tiny.width = blocksX;
      tiny.height = blocksY;
      const tinyCtx = tiny.getContext('2d');
      if (!tinyCtx) continue;

      tinyCtx.drawImage(ctx.canvas, px, py, pw, ph, 0, 0, blocksX, blocksY);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(tiny, 0, 0, blocksX, blocksY, px, py, pw, ph);
      ctx.restore();
    } else {
      const snapshot = document.createElement('canvas');
      snapshot.width = pw;
      snapshot.height = ph;
      const snapCtx = snapshot.getContext('2d');
      if (!snapCtx) continue;
      snapCtx.drawImage(ctx.canvas, px, py, pw, ph, 0, 0, pw, ph);

      ctx.save();
      ctx.beginPath();
      ctx.rect(px, py, pw, ph);
      ctx.clip();
      ctx.filter = 'blur(12px)';
      ctx.drawImage(snapshot, px, py);
      ctx.restore();
    }
  }
}

export function applySchoolWatermark(
  ctx: CanvasRenderingContext2D,
  outW: number,
  outH: number,
  logoImage: HTMLImageElement | null,
  watermark: WatermarkSpec
): void {
  if (!watermark.enabled || !logoImage || !logoImage.naturalWidth) return;

  const shortSide = Math.min(outW, outH);
  const logoHeight = Math.max(32, Math.min(104, Math.round(shortSide * 0.085)));
  const logoWidth = Math.round(
    logoHeight * (logoImage.naturalWidth / Math.max(1, logoImage.naturalHeight))
  );
  const pad = Math.max(14, Math.round(shortSide * 0.032));

  let dx = outW - logoWidth - pad;
  let dy = outH - logoHeight - pad;

  if (watermark.position === 'bottom-left') {
    dx = pad;
    dy = outH - logoHeight - pad;
  } else if (watermark.position === 'top-right') {
    dx = outW - logoWidth - pad;
    dy = pad;
  } else if (watermark.position === 'top-left') {
    dx = pad;
    dy = pad;
  }

  ctx.save();
  ctx.globalAlpha = Math.max(0.2, Math.min(0.95, watermark.opacity));
  ctx.shadowColor = 'rgba(4, 10, 26, 0.25)';
  ctx.shadowBlur = 8;
  ctx.drawImage(logoImage, dx, dy, logoWidth, logoHeight);
  ctx.restore();
}
