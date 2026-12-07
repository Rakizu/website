'use client';

const MAX_CUTOUT_CACHE = 6;
const cutoutSessionCache = new Map<string, HTMLCanvasElement>();

export interface BgRemovalProgress {
  label: string;
  percent: number;
}

function translateProgressStage(key: string): string {
  if (key.includes('fetch') || key.includes('model') || key.includes('onnx')) {
    return 'Menyiapkan model pemotong latar...';
  }
  if (key.includes('compute') || key.includes('inference')) {
    return 'Memisahkan objek utama dari latar...';
  }
  return 'Menyempurnakan tepi potongan...';
}

function rememberCutout(key: string, canvas: HTMLCanvasElement): void {
  if (cutoutSessionCache.has(key)) {
    cutoutSessionCache.delete(key);
  }
  cutoutSessionCache.set(key, canvas);
  if (cutoutSessionCache.size > MAX_CUTOUT_CACHE) {
    const oldestKey = cutoutSessionCache.keys().next().value;
    if (oldestKey) cutoutSessionCache.delete(oldestKey);
  }
}

export function getCachedCutout(sourceKey: string): HTMLCanvasElement | null {
  return cutoutSessionCache.get(sourceKey) || null;
}

async function blobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Gagal menyiapkan kanvas hasil potongan.');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

export async function removeBackgroundLocally(
  sourceCanvas: HTMLCanvasElement,
  sourceKey: string,
  onProgress?: (progress: BgRemovalProgress) => void
): Promise<HTMLCanvasElement> {
  const cached = cutoutSessionCache.get(sourceKey);
  if (cached) {
    onProgress?.({ label: 'Potongan siap dari memori sesi', percent: 100 });
    return cached;
  }

  onProgress?.({ label: 'Menyiapkan gambar sumber...', percent: 8 });
  const inputBlob = await new Promise<Blob | null>((resolve) =>
    sourceCanvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!inputBlob) {
    throw new Error('Gagal membaca piksel gambar untuk diproses.');
  }

  const { removeBackground } = await import('@imgly/background-removal');
  const resultBlob = await removeBackground(inputBlob, {
    model: 'isnet_quint8',
    output: { format: 'image/png', quality: 1 },
    progress: (key: string, current: number, total: number) => {
      const ratio = total > 0 ? Math.min(1, Math.max(0, current / total)) : 0.45;
      onProgress?.({
        label: translateProgressStage(key),
        percent: Math.round(12 + ratio * 84),
      });
    },
  });

  const cutoutCanvas = await blobToCanvas(resultBlob);
  rememberCutout(sourceKey, cutoutCanvas);
  onProgress?.({ label: 'Latar belakang berhasil dihapus', percent: 100 });
  return cutoutCanvas;
}
