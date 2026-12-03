import { NextResponse } from 'next/server';
import { requireSessionRole } from '@/lib/auth/session';
import {
  isCloudinaryConfigured,
  uploadImageBufferToCloudinary,
} from '@/lib/cloudinary/server';
import { recordCmsMediaAsset } from '@/lib/cms/repository';

const ALLOWED_IMAGE_TYPES = new Map<string, 'image/png' | 'image/jpeg' | 'image/webp'>([
  ['image/png', 'image/png'],
  ['image/jpeg', 'image/jpeg'],
  ['image/jpg', 'image/jpeg'],
  ['image/webp', 'image/webp'],
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

function matchesImageMagicBytes(
  buffer: Buffer,
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
): boolean {
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher', 'writer'],
      'Anda tidak memiliki izin mengunggah media CMS.',
      request
    );
    if (!auth.ok) return auth.response;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message:
            'Kredensial Cloudinary belum lengkap. Isi CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY (atau CLOUDINARY_API), dan CLOUDINARY_API_SECRET di server.',
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json(
        { success: false, message: 'Tidak ada berkas gambar yang dikirim.' },
        { status: 400 }
      );
    }

    const mimeType = ALLOWED_IMAGE_TYPES.get(file.type.toLowerCase());
    if (!mimeType) {
      return NextResponse.json(
        { success: false, message: 'Format harus berupa gambar PNG, JPG, atau WebP.' },
        { status: 415 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { success: false, message: 'Ukuran gambar maksimal 5 MB.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!matchesImageMagicBytes(buffer, mimeType)) {
      return NextResponse.json(
        { success: false, message: 'Isi berkas tidak cocok dengan format gambar yang diizinkan.' },
        { status: 400 }
      );
    }

    const rawDomain = String(formData.get('domain') || '').trim();
    const writerAllowedDomains = new Set(['artikel-cover', 'artikel-inline', 'artikel-avatar']);
    if (auth.role === 'writer' && !writerAllowedDomains.has(rawDomain)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Akun Writer hanya dapat mengunggah gambar untuk domain artikel.',
        },
        { status: 403 }
      );
    }

    const rawSlug = String(formData.get('entitySlug') || formData.get('slug') || '').trim();
    const rawSlot = String(formData.get('slot') || '').trim();
    const rawYear = String(formData.get('year') || '').trim();
    const fallbackSlug = file.name.replace(/\.[^.]+$/, '');

    const uploaded = await uploadImageBufferToCloudinary({
      buffer,
      mimeType,
      domain: rawDomain || 'umum',
      entitySlug: rawSlug || fallbackSlug,
      slot: rawSlot || undefined,
      yearOverride: rawYear || undefined,
    });

    await recordCmsMediaAsset({
      publicId: uploaded.publicId,
      secureUrl: uploaded.optimizedUrl,
      folder: uploaded.folder,
      domain: uploaded.domain,
      entitySlug: uploaded.entitySlug,
      mimeType,
      format: uploaded.format,
      sizeBytes: uploaded.bytes,
      width: uploaded.width,
      height: uploaded.height,
      sha256Hash: uploaded.sha256Hash,
      uploadedBy: auth.userId,
    });

    return NextResponse.json(
      {
        success: true,
        url: uploaded.optimizedUrl,
        secureUrl: uploaded.secureUrl,
        publicId: uploaded.publicId,
        folder: uploaded.folder,
        domain: uploaded.domain,
        width: uploaded.width,
        height: uploaded.height,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[api/upload] Cloudinary upload error:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal mengunggah gambar ke Cloudinary.',
      },
      { status: 500 }
    );
  }
}
