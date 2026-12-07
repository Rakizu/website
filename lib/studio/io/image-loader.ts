const MAX_WORKING_EDGE_PX = 2400;

let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

async function decodeBlobToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    let sourceWidth = 0;
    let sourceHeight = 0;
    let drawable: CanvasImageSource;

    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(blob);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawable = bitmap;
    } else {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Gagal membaca data gambar.'));
        el.src = objectUrl;
      });
      sourceWidth = img.naturalWidth || img.width;
      sourceHeight = img.naturalHeight || img.height;
      drawable = img;
    }

    const longest = Math.max(sourceWidth, sourceHeight);
    const scale = longest > MAX_WORKING_EDGE_PX ? MAX_WORKING_EDGE_PX / longest : 1;
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kanvas browser tidak tersedia.');
    ctx.drawImage(drawable, 0, 0, width, height);

    if ('close' in drawable && typeof drawable.close === 'function') {
      drawable.close();
    }
    return canvas;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function loadStudioSource(input: File | string): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  sourceBytes: number;
  sourceKey: string;
}> {
  if (input instanceof File) {
    const canvas = await decodeBlobToCanvas(input);
    return {
      canvas,
      width: canvas.width,
      height: canvas.height,
      sourceBytes: input.size,
      sourceKey: `file:${input.name}:${input.size}:${input.lastModified}`,
    };
  }

  const cleanUrl = String(input || '').trim();
  if (!cleanUrl) {
    throw new Error('Sumber gambar kosong.');
  }

  const res = await fetch(cleanUrl, { mode: 'cors', cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Gagal memuat gambar (${res.status}).`);
  }
  const blob = await res.blob();
  const canvas = await decodeBlobToCanvas(blob);
  return {
    canvas,
    width: canvas.width,
    height: canvas.height,
    sourceBytes: blob.size,
    sourceKey: `url:${cleanUrl}`,
  };
}

export function loadSchoolWatermarkLogo(): Promise<HTMLImageElement | null> {
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      cachedLogoPromise = null;
      resolve(null);
    };
    img.src = '/uploads/school-logo.png';
  });

  return cachedLogoPromise;
}
