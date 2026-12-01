import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { buildRegistrantBundle, resolveVerifiedParentRegistrant } from '@/lib/spmb/bundle-server';

const statusQuerySchema = z.object({
  registration_no: z.string().trim().min(5, 'Nomor pendaftaran wajib diisi.'),
  verification_code: z
    .string()
    .trim()
    .min(4, 'Masukkan 4 digit terakhir nomor WA atau NIK anak.'),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = statusQuerySchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Input pencarian tidak valid.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const registrant = await resolveVerifiedParentRegistrant(admin, {
      registration_no: parsed.data.registration_no,
      verification_code: parsed.data.verification_code,
    });

    if (!registrant) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Data pendaftaran tidak ditemukan atau 4 digit akhir nomor WA/NIK tidak sesuai.',
        },
        { status: 404 }
      );
    }

    const bundle = await buildRegistrantBundle(admin, registrant.id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    if (!bundle) {
      return NextResponse.json(
        { ok: false, message: 'Gagal memuat detail berkas pendaftaran.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      bundle,
    });
  } catch (err) {
    console.error('[spmb/status] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Terjadi gangguan saat memeriksa status pendaftaran.' },
      { status: 500 }
    );
  }
}
