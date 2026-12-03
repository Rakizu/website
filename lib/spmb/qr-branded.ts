'use client';

import type { WaPelayananItem } from '@/lib/spmb/constants';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function renderBrandedQrDataUrl(params: {
  url: string;
  logoUrl?: string;
  sizePx?: number;
  fgColor?: string;
  bgColor?: string;
}): Promise<string> {
  const sizePx = params.sizePx ?? 1200;
  const fgColor = params.fgColor ?? '#0B1E4D';
  const bgColor = params.bgColor ?? '#FFFFFF';
  const logoUrl = params.logoUrl ?? '/uploads/school-logo.png';

  const QRCodeMod = await import('qrcode');
  const qr = QRCodeMod.create(params.url, { errorCorrectionLevel: 'H' });
  const modules = qr.modules;
  const n = modules.size;
  const quiet = 4;
  const totalModules = n + quiet * 2;
  const cell = sizePx / totalModules;

  const canvas = document.createElement('canvas');
  canvas.width = sizePx;
  canvas.height = sizePx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung kanvas gambar QR.');
  }

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, sizePx, sizePx);

  ctx.fillStyle = fgColor;
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      if (modules.get(row, col)) {
        const x = Math.floor((col + quiet) * cell);
        const y = Math.floor((row + quiet) * cell);
        const nextX = Math.ceil((col + quiet + 1) * cell);
        const nextY = Math.ceil((row + quiet + 1) * cell);
        ctx.fillRect(x, y, nextX - x, nextY - y);
      }
    }
  }

  const logoImg = await loadImage(logoUrl);
  if (logoImg && logoImg.naturalWidth > 0) {
    // Shield covers ~21% of QR module width, staying comfortably within ECC-H (30%) tolerance.
    const qrAreaPx = n * cell;
    const shieldSize = Math.round(qrAreaPx * 0.23);
    const shieldX = Math.round((sizePx - shieldSize) / 2);
    const shieldY = Math.round((sizePx - shieldSize) / 2);
    const shieldRadius = Math.round(shieldSize * 0.18);

    ctx.save();
    drawRoundedRectPath(ctx, shieldX, shieldY, shieldSize, shieldSize, shieldRadius);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(sizePx * 0.003));
    ctx.strokeStyle = fgColor === '#111827' ? 'rgba(17, 24, 39, 0.22)' : 'rgba(11, 30, 77, 0.22)';
    ctx.stroke();

    const innerPad = Math.round(shieldSize * 0.14);
    const maxW = shieldSize - innerPad * 2;
    const maxH = shieldSize - innerPad * 2;
    const scale = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight);
    const drawW = Math.round(logoImg.naturalWidth * scale);
    const drawH = Math.round(logoImg.naturalHeight * scale);
    const drawX = Math.round((sizePx - drawW) / 2);
    const drawY = Math.round((sizePx - drawH) / 2);
    ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

export async function renderSpmbQrPosterDataUrl(params: {
  url: string;
  displayUrl: string;
  schoolName: string;
  yayasanName: string;
  academicYearCode: string;
  waveSummaryText: string;
  waContacts: WaPelayananItem[];
  fgColor?: string;
  schoolLogoUrl?: string;
  yayasanLogoUrl?: string;
}): Promise<string> {
  const W = 1240;
  const H = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung kanvas poster QR.');
  }

  // Warm paper base
  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, 0, W, H);

  // Outer Navy frame + inner gold accent border
  ctx.strokeStyle = '#0B1E4D';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = '#c79a45';
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, W - 104, H - 104);

  // Header band
  ctx.fillStyle = '#0B1E4D';
  ctx.fillRect(52, 52, W - 104, 240);
  ctx.fillStyle = '#c79a45';
  ctx.fillRect(52, 292, W - 104, 8);

  const [yayasanImg, schoolImg, qrDataUrl] = await Promise.all([
    loadImage(params.yayasanLogoUrl || '/uploads/yayasan-logo.png'),
    loadImage(params.schoolLogoUrl || '/uploads/school-logo.png'),
    renderBrandedQrDataUrl({
      url: params.url,
      logoUrl: params.schoolLogoUrl || '/uploads/school-logo.png',
      sizePx: 820,
      fgColor: params.fgColor || '#0B1E4D',
    }),
  ]);

  if (yayasanImg && yayasanImg.naturalWidth > 0) {
    const s = Math.min(130 / yayasanImg.naturalWidth, 130 / yayasanImg.naturalHeight);
    ctx.drawImage(
      yayasanImg,
      96,
      106 + Math.round((130 - yayasanImg.naturalHeight * s) / 2),
      Math.round(yayasanImg.naturalWidth * s),
      Math.round(yayasanImg.naturalHeight * s)
    );
  }
  if (schoolImg && schoolImg.naturalWidth > 0) {
    const s = Math.min(130 / schoolImg.naturalWidth, 130 / schoolImg.naturalHeight);
    const dw = Math.round(schoolImg.naturalWidth * s);
    ctx.drawImage(
      schoolImg,
      W - 96 - dw,
      106 + Math.round((130 - schoolImg.naturalHeight * s) / 2),
      dw,
      Math.round(schoolImg.naturalHeight * s)
    );
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#e3c179';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(params.yayasanName.toUpperCase(), W / 2, 130);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(params.schoolName.toUpperCase(), W / 2, 192);

  ctx.fillStyle = '#E6EAF2';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(`PORTAL RESMI PENERIMAAN MURID BARU TA ${params.academicYearCode}`, W / 2, 242);

  // Title section
  ctx.fillStyle = '#0B1E4D';
  ctx.font = 'bold 48px sans-serif';
  ctx.fillText('PINDAI QR UNTUK MENDAFTAR', W / 2, 392);

  ctx.fillStyle = '#4D5B7C';
  ctx.font = '600 26px sans-serif';
  ctx.fillText(params.waveSummaryText, W / 2, 442);

  // QR Card Stage
  const cardW = 860;
  const cardH = 860;
  const cardX = Math.round((W - cardW) / 2);
  const cardY = 490;
  drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 32);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#c79a45';
  ctx.stroke();

  const qrImg = await loadImage(qrDataUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, cardX + 35, cardY + 35, cardW - 70, cardH - 70);
  }

  // URL Pill
  const pillW = 860;
  const pillH = 92;
  const pillX = Math.round((W - pillW) / 2);
  const pillY = 1400;
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 20);
  ctx.fillStyle = '#0B1E4D';
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(params.displayUrl, W / 2, pillY + 58);

  // Instructions + WA Footer
  ctx.fillStyle = '#141D33';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(
    'Arahkan kamera ponsel atau Google Lens ke kode QR di atas untuk membuka formulir.',
    W / 2,
    1550
  );

  const waLine = params.waContacts
    .slice(0, 2)
    .map((w) => `${w.nama} (${w.nomor})`)
    .join('   |   ');
  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText(`Info WA Pelayanan: ${waLine || 'Panitia SPMB'}`, W / 2, 1618);

  return canvas.toDataURL('image/png');
}

export function openSpmbQrPosterPrintWindow(posterDataUrl: string, title = 'Poster QR SPMB'): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=900,height=1100');
  if (!win) return false;

  const safeTitle = title.replace(/[<>&"]/g, '');
  const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>${safeTitle}</title><style>@page{size:A4 portrait;margin:8mm;}*{box-sizing:border-box;}body{margin:0;padding:0;background:#E2E8F0;font-family:Arial,sans-serif;text-align:center;}.toolbar{position:sticky;top:0;padding:10px 16px;background:#0B1E4D;color:#FFFFFF;border-bottom:2px solid #c79a45;display:flex;align-items:center;justify-content:space-between;gap:12px;}.btn{padding:10px 18px;border:none;border-radius:8px;background:#c79a45;color:#141D33;font-weight:bold;font-size:14px;cursor:pointer;}.sheet{padding:16px;}img{max-width:190mm;max-height:275mm;width:auto;height:auto;background:#FFFFFF;box-shadow:0 8px 24px rgba(15,23,42,0.16);}@media print{body{background:#FFFFFF;}.toolbar{display:none!important;}.sheet{padding:0;}img{max-width:100%;max-height:278mm;box-shadow:none;}}</style></head><body><div class="toolbar"><button type="button" class="btn" onclick="window.print()">Cetak Poster QR Sekarang</button><span style="font-size:12px;color:#e3c179;">Siap Cetak Kertas A4 / F4</span></div><div class="sheet"><img src="${posterDataUrl}" alt="${safeTitle}"></div></body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}
