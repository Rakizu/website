'use client';

import { SPMB_MAX_FILE_BYTES, resolveAllowedMime, type SpmbAllowedMime } from '@/lib/spmb/storage';

export interface PreparedUploadBinary {
  blob: Blob;
  mimeType: SpmbAllowedMime;
  fileName: string;
  sizeBytes: number;
  sha256Hex: string;
}

export async function computeBlobSha256(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Berkas gambar tidak dapat dibaca oleh peramban.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (!result) {
          reject(new Error('Gagal mengompresi gambar ke format JPEG.'));
          return;
        }
        resolve(result);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Prepares a binary file for signed Storage upload: compresses images to ~200-350 KB JPEG
 * via Canvas (preventing Base64 storage) while passing valid PDF files through under 4 MB.
 */
export async function prepareFileForSignedUpload(
  file: File,
  options?: { preservePng?: boolean; maxBytes?: number }
): Promise<PreparedUploadBinary> {
  const allowedMime = resolveAllowedMime(file.type);
  if (!allowedMime) {
    throw new Error('Format file harus berupa JPG, PNG, WebP, atau PDF.');
  }

  const maxBytes = options?.maxBytes || SPMB_MAX_FILE_BYTES;
  if (allowedMime === 'image/png' && options?.preservePng) {
    if (file.size > maxBytes) {
      throw new Error('Ukuran gambar PNG melebihi batas maksimal yang diizinkan.');
    }
    const sha256Hex = await computeBlobSha256(file);
    return {
      blob: file,
      mimeType: 'image/png',
      fileName: file.name || 'tanda-tangan.png',
      sizeBytes: file.size,
      sha256Hex,
    };
  }

  if (allowedMime === 'application/pdf') {
    if (file.size > maxBytes) {
      throw new Error('Ukuran berkas PDF melebihi batas maksimal 4 MB.');
    }
    const sha256Hex = await computeBlobSha256(file);
    return {
      blob: file,
      mimeType: 'application/pdf',
      fileName: file.name || 'dokumen.pdf',
      sizeBytes: file.size,
      sha256Hex,
    };
  }

  const img = await loadImageElement(file);
  const maxDim = 1500;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Konteks Canvas peramban tidak tersedia.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.84;
  let compressed = await canvasToBlob(canvas, quality);

  while (compressed.size > 360 * 1024 && quality > 0.42) {
    quality -= 0.1;
    compressed = await canvasToBlob(canvas, quality);
  }

  if (compressed.size > SPMB_MAX_FILE_BYTES) {
    throw new Error('Ukuran gambar masih melebihi 4 MB setelah kompresi.');
  }

  const sha256Hex = await computeBlobSha256(compressed);
  const baseName = (file.name || 'foto').replace(/\.[^.]+$/, '');

  return {
    blob: compressed,
    mimeType: 'image/jpeg',
    fileName: `${baseName}.jpg`,
    sizeBytes: compressed.size,
    sha256Hex,
  };
}
