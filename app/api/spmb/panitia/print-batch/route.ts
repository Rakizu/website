import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildRegistrantBundle } from '@/lib/spmb/bundle-server';

export const dynamic = 'force-dynamic';

const printBatchSchema = z.object({
  registrant_ids: z.array(z.string().uuid()).min(1).max(50),
  sort: z.enum(['seq_asc', 'seq_desc']).default('seq_asc'),
  mark_printed: z.boolean().default(true),
});

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = printBatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Daftar cetak tidak valid (maksimal 50 pendaftar).' },
        { status: 400 }
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.registrant_ids));
    const admin = getSupabaseAdmin();

    const rawBundles = await Promise.all(
      uniqueIds.map((id) =>
        buildRegistrantBundle(admin, id, {
          includeAuditLogs: false,
          includeSignedUrls: true,
        })
      )
    );

    const bundles = rawBundles.filter((b): b is NonNullable<typeof b> => b !== null);
    if (bundles.length === 0) {
      return NextResponse.json(
        { ok: false, message: 'Tidak ada data pendaftar yang ditemukan untuk dicetak.' },
        { status: 404 }
      );
    }

    bundles.sort((a, b) =>
      parsed.data.sort === 'seq_asc'
        ? a.registrant.sequence_no - b.registrant.sequence_no
        : b.registrant.sequence_no - a.registrant.sequence_no
    );

    let trackingUpdated = false;
    if (parsed.data.mark_printed) {
      const nowIso = new Date().toISOString();
      let columnMissing = false;

      for (const b of bundles) {
        const nextCount = Math.max(0, Number(b.registrant.printed_count ?? 0)) + 1;
        const { error: updErr } = await admin
          .from('spmb_registrants')
          .update({
            printed_at: nowIso,
            printed_count: nextCount,
            printed_by: auth.profile.full_name,
          })
          .eq('id', b.registrant.id);

        if (updErr) {
          const msg = String(updErr.message || '');
          if (updErr.code === '42703' || msg.includes('printed_at') || msg.includes('printed_count')) {
            columnMissing = true;
            break;
          }
        } else {
          trackingUpdated = true;
        }
      }

      if (columnMissing) {
        trackingUpdated = false;
      }

      const firstBundle = bundles[0];
      await admin.from('spmb_audit_logs').insert({
        academic_year_id: firstBundle.registrant.academic_year_id,
        registrant_id: bundles.length === 1 ? firstBundle.registrant.id : null,
        correlation_id: crypto.randomUUID(),
        actor_type: 'committee',
        actor_id: auth.profile.full_name,
        action: 'FORM_F4_PRINTED',
        new_state: {
          count: bundles.length,
          sort: parsed.data.sort,
          registration_nos: bundles.map((b) => b.registrant.registration_no),
          tracking_updated: trackingUpdated,
        },
        ip_hash: computeRequestIpHash(request),
      });
    }

    return NextResponse.json({
      ok: true,
      bundles,
      trackingUpdated,
    });
  } catch (err) {
    console.error('[spmb/panitia/print-batch] POST error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menyiapkan dokumen cetak F4.' },
      { status: 500 }
    );
  }
}
