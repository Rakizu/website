import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { fetchActiveAcademicYear } from '@/lib/spmb/bundle-server';
import { buildPaymentRecapCsv, buildSiapDapodikCsv } from '@/lib/spmb/dapodik-export';
import type { SpmbPaymentRow, SpmbRegistrantRow } from '@/lib/spmb/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') === 'payments' ? 'payments' : 'dapodik';
    const yearIdParam = (searchParams.get('yearId') || '').trim();
    const statusFilter = (searchParams.get('status') || 'ALL').trim();

    const admin = getSupabaseAdmin();
    let yearId = yearIdParam;
    let yearCode = '2027-2028';

    if (yearId) {
      const { data: yRow } = await admin
        .from('spmb_academic_years')
        .select('id, code')
        .eq('id', yearId)
        .maybeSingle();
      if (!yRow) {
        return NextResponse.json({ ok: false, message: 'Tahun ajaran tidak ditemukan.' }, { status: 404 });
      }
      yearId = yRow.id;
      yearCode = yRow.code.replace(/\//g, '-');
    } else {
      const active = await fetchActiveAcademicYear(admin);
      if (!active) {
        return NextResponse.json({ ok: false, message: 'Tahun ajaran aktif tidak tersedia.' }, { status: 404 });
      }
      yearId = active.id;
      yearCode = active.code.replace(/\//g, '-');
    }

    const [{ data: waves }, { data: regRaw }, { data: payRaw }] = await Promise.all([
      admin.from('spmb_admission_waves').select('id, name').eq('academic_year_id', yearId),
      admin
        .from('spmb_registrants')
        .select('*')
        .eq('academic_year_id', yearId)
        .order('sequence_no', { ascending: true }),
      admin.from('spmb_payments').select('*').eq('academic_year_id', yearId),
    ]);

    const waveNameById = new Map((waves || []).map((w) => [w.id, w.name]));
    const payByRegId = new Map(((payRaw || []) as SpmbPaymentRow[]).map((p) => [p.registrant_id, p]));
    let registrants = (regRaw || []) as SpmbRegistrantRow[];

    if (statusFilter === 'READY') {
      registrants = registrants.filter((r) =>
        ['TERVERIFIKASI', 'DITERIMA'].includes(r.registration_status)
      );
    } else if (statusFilter !== 'ALL') {
      registrants = registrants.filter((r) => r.registration_status === statusFilter);
    }

    const csv =
      type === 'payments'
        ? buildPaymentRecapCsv(
            registrants.map((r) => ({
              registrant: r,
              waveName: waveNameById.get(r.wave_id) || '-',
              payment: payByRegId.get(r.id) || null,
            }))
          )
        : buildSiapDapodikCsv(
            registrants.map((r) => ({
              registrant: r,
              waveName: waveNameById.get(r.wave_id) || '-',
            }))
          );

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: yearId,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: type === 'payments' ? 'EXPORT_PAYMENTS_CSV' : 'EXPORT_SIAP_DAPODIK_CSV',
      new_state: { row_count: registrants.length, status_filter: statusFilter },
      ip_hash: computeRequestIpHash(request),
    });

    const filename =
      type === 'payments'
        ? `Rekap_Pembayaran_SPMB_${yearCode}.csv`
        : `Siap_Dapodik_SPMB_${yearCode}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error('[spmb/panitia/export] error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal mengekspor data CSV.' }, { status: 500 });
  }
}
