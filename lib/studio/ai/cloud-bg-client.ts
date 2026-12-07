'use client';

import type { MonotonicProgressController } from './progress-tracker';

const MAX_CLOUD_UPLOAD_EDGE = 2048;

export interface CloudCutoutResult {
  baseAlpha: Uint8ClampedArray;
  preCleanedRgba: Uint8ClampedArray;
}

async function encodeCompactUploadBlob(sourceCanvas: HTMLCanvasElement): Promise<Blob> {
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  const maxEdge = Math.max(sw, sh);
  const scale = maxEdge > MAX_CLOUD_UPLOAD_EDGE ? MAX_CLOUD_UPLOAD_EDGE / maxEdge : 1;

  const uploadCanvas = document.createElement('canvas');
  uploadCanvas.width = Math.max(1, Math.round(sw * scale));
  uploadCanvas.height = Math.max(1, Math.round(sh * scale));
  const ctx = uploadCanvas.getContext('2d');
  if (ctx) {
    ctx.drawImage(sourceCanvas, 0, 0, uploadCanvas.width, uploadCanvas.height);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    uploadCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
  );
  if (!blob) throw new Error('Gagal menyiapkan gambar untuk Cloud HD.');
  return blob;
}

export async function runCloudinaryCloudCutout(
  sourceCanvas: HTMLCanvasElement,
  tracker: MonotonicProgressController
): Promise<CloudCutoutResult> {
  tracker.setPhase('Mengunggah foto ke Cloud HD...', 12, 34);
  const uploadBlob = await encodeCompactUploadBlob(sourceCanvas);
  const form = new FormData();
  form.append('file', uploadBlob, 'studio-input.jpg');

  tracker.setPhase('Memproses AI GPU Cloudinary (HD)...', 34, 91);
  const res = await fetch('/api/studio/remove-bg', {
    method: 'POST',
    body: form,
    credentials: 'same-origin',
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => null)) as {
      message?: string;
      quotaOrBilling?: boolean;
    } | null;
    const msg = errJson?.quotaOrBilling
      ? 'Kuota Cloudinary AI bulan ini habis, beralih ke AI Lokal.'
      : errJson?.message || `Server Cloud HD gagal (${res.status}).`;
    throw new Error(msg);
  }

  tracker.setPhase('Menyelaraskan hasil HD ke kanvas...', 92, 97);
  const pngBlob = await res.blob();
  const bitmap = await createImageBitmap(pngBlob);

  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Kanvas browser tidak tersedia.');
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const preCleanedRgba = new Uint8ClampedArray(ctx.getImageData(0, 0, w, h).data);
  const baseAlpha = new Uint8ClampedArray(w * h);
  for (let i = 0; i < w * h; i += 1) {
    baseAlpha[i] = preCleanedRgba[i * 4 + 3];
  }

  return { baseAlpha, preCleanedRgba };
}
