'use client';

import type { MonotonicProgressController } from './progress-tracker';

export async function runImglyFp16Mask(
  sourceCanvas: HTMLCanvasElement,
  tracker: MonotonicProgressController
): Promise<Uint8ClampedArray> {
  tracker.setPhase('Menyiapkan AI Lokal (ISNet FP16)...', 12, 28);
  const inputBlob = await new Promise<Blob | null>((resolve) =>
    sourceCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!inputBlob) throw new Error('Gagal membaca piksel gambar.');

  const { removeBackground } = await import('@imgly/background-removal');
  const resultBlob = await removeBackground(inputBlob, {
    model: 'isnet_fp16',
    output: { format: 'image/png', quality: 1 },
    progress: (key: string, current: number, total: number) => {
      const isCompute = key.includes('compute') || key.includes('inference');
      if (isCompute) {
        tracker.setPhase('Memisahkan subjek & detail tepi...', 78, 94);
      } else {
        tracker.reportStream(key, current, total, 'Memuat model AI Lokal (sekali saja)...');
      }
    },
  });

  tracker.setPhase('Menyusun alpha mask resolusi penuh...', 94, 98);
  const bitmap = await createImageBitmap(resultBlob);
  const c = document.createElement('canvas');
  c.width = sourceCanvas.width;
  c.height = sourceCanvas.height;
  const ctx = c.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Kanvas browser tidak tersedia.');
  }
  ctx.drawImage(bitmap, 0, 0, c.width, c.height);
  bitmap.close();

  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const alpha = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3];
  return alpha;
}
