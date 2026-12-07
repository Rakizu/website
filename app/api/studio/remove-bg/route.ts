import { NextResponse } from 'next/server';
import { requireSessionRole } from '@/lib/auth/session';
import {
  CloudinaryBgRemovalError,
  removeBackgroundViaCloudinary,
} from '@/lib/cloudinary/bg-removal';
import { isCloudinaryConfigured } from '@/lib/cloudinary/server';

export const maxDuration = 60;

const ALLOWED_TYPES = new Map<string, 'image/png' | 'image/jpeg' | 'image/webp'>([
  ['image/png', 'image/png'],
  ['image/jpeg', 'image/jpeg'],
  ['image/jpg', 'image/jpeg'],
  ['image/webp', 'image/webp'],
]);

const MAX_BYTES = 8 * 1024 * 1024;

function matchesMagic(buf: Buffer, mime: 'image/png' | 'image/jpeg' | 'image/webp'): boolean {
  if (mime === 'image/png') {
    return buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  return (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher', 'writer'],
      'Anda tidak memiliki izin menggunakan Hapus Background Cloud.',
      request
    );
    if (!auth.ok) return auth.response;

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { success: false, message: 'Cloudinary belum terkonfigurasi di server.' },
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

    const mimeType = ALLOWED_TYPES.get(file.type.toLowerCase());
    if (!mimeType) {
      return NextResponse.json(
        { success: false, message: 'Format harus PNG, JPG, atau WebP.' },
        { status: 415 }
      );
    }

    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { success: false, message: 'Ukuran foto maksimal 8 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (!matchesMagic(buffer, mimeType)) {
      return NextResponse.json(
        { success: false, message: 'Isi berkas tidak cocok dengan format gambar.' },
        { status: 400 }
      );
    }

    const pngBuffer = await removeBackgroundViaCloudinary({ buffer, mimeType });
    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err instanceof CloudinaryBgRemovalError) {
      return NextResponse.json(
        { success: false, message: err.message, quotaOrBilling: err.quotaOrBilling },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        success: false,
        message: err instanceof Error ? err.message : 'Gagal memproses hapus background di Cloudinary.',
      },
      { status: 500 }
    );
  }
}
