import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { mapRpcError } from '@/lib/spmb/bundle-server';

const rolloverSchema = z.object({
  new_code: z.string().trim().regex(/^\d{4}\/\d{4}$/, 'Format kode tahun ajaran harus YYYY/YYYY.'),
  new_prefix_year: z.string().trim().regex(/^\d{4}$/, 'Prefix tahun harus 4 digit angka.'),
  new_label: z.string().trim().min(4).max(80),
  confirm_phrase: z.string().trim().min(4),
  waves: z
    .array(
      z.object({
        code: z.string().trim().min(2).max(24),
        name: z.string().trim().min(2).max(100),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        quota_max: z.coerce.number().int().min(0).max(5000).default(100),
        status: z.enum(['BUKA', 'TUTUP', 'PENUH']).default('BUKA'),
        notes: z.string().trim().max(300).optional().default(''),
        sort_order: z.coerce.number().int().min(1).max(99).default(1),
      })
    )
    .optional(),
});

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = rolloverSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Permintaan rollover tidak valid.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    if (input.confirm_phrase !== input.new_code) {
      return NextResponse.json(
        {
          ok: false,
          message: `Konfirmasi ganda gagal. Ketik tepat "${input.new_code}" untuk melanjutkan tutup buku.`,
        },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data, error } = await admin.rpc('spmb_rpc_rollover_academic_year', {
      p_new_code: input.new_code,
      p_new_prefix_year: input.new_prefix_year,
      p_new_label: input.new_label,
      p_waves: input.waves && input.waves.length > 0 ? input.waves : null,
      p_admin_actor_id: auth.profile.full_name,
      p_correlation_id: crypto.randomUUID(),
      p_ip_hash: computeRequestIpHash(request),
    });

    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    revalidatePath('/');
    revalidatePath('/spmb', 'layout');
    return NextResponse.json({ ok: true, result: data });
  } catch (err) {
    console.error('[spmb/panitia/rollover] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menjalankan proses tutup buku tahun ajaran.' },
      { status: 500 }
    );
  }
}
