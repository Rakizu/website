import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { fetchNormalizedWavesForYear } from '@/lib/spmb/bundle-server';
import {
  mergeSchoolSettings,
  resolvePrimaryParentName,
  type AcademicYearRow,
  type SpmbAuditLogRow,
  type SpmbPaymentRow,
  type SpmbRegistrantRow,
} from '@/lib/spmb/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA']);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const requestedYearId = (searchParams.get('yearId') || '').trim();
    const waveId = (searchParams.get('waveId') || '').trim();
    const regStatus = (searchParams.get('regStatus') || '').trim();
    const payStatus = (searchParams.get('payStatus') || '').trim();
    const payMethod = (searchParams.get('payMethod') || '').trim();
    const printFilter = (searchParams.get('printFilter') || '').trim().toUpperCase();
    const sortParam = (searchParams.get('sort') || 'seq_desc').trim().toLowerCase();
    const sortAsc = sortParam === 'seq_asc';
    const q = (searchParams.get('q') || '').trim().toLowerCase();
    const includeAudit = searchParams.get('includeAudit') === '1';

    const admin = getSupabaseAdmin();
    const { data: yearsRaw, error: yearsErr } = await admin
      .from('spmb_academic_years')
      .select('*')
      .order('code', { ascending: false });

    if (yearsErr) {
      return NextResponse.json({ ok: false, message: yearsErr.message }, { status: 500 });
    }

    const years = ((yearsRaw || []) as AcademicYearRow[]).map((y) => ({
      ...y,
      school_settings: mergeSchoolSettings(y.school_settings),
    }));

    const selectedYear =
      years.find((y) => y.id === requestedYearId) ||
      years.find((y) => y.status === 'active') ||
      years[0] ||
      null;

    if (!selectedYear) {
      return NextResponse.json({
        ok: true,
        actor: { userId: auth.userId, role: auth.role, profile: auth.profile },
        years: [],
        selectedYear: null,
        waves: [],
        stats: {
          total: 0,
          menungguVerifikasi: 0,
          perluRevisi: 0,
          terverifikasiOrDiterima: 0,
          lunas: 0,
          tunaiBelumLunas: 0,
          transferMenungguCek: 0,
          belumDicetak: 0,
          latestSequenceNo: 0,
        },
        items: [],
        auditLogs: [],
      });
    }

    const [{ waves }, { data: regRaw }, { data: payRaw }, auditResult] =
      await Promise.all([
        fetchNormalizedWavesForYear(
          admin,
          selectedYear.id,
          selectedYear.school_settings.kuota_total_spmb || 0
        ),
        admin
          .from('spmb_registrants')
          .select('*')
          .eq('academic_year_id', selectedYear.id)
          .order('sequence_no', { ascending: sortAsc }),
        admin.from('spmb_payments').select('*').eq('academic_year_id', selectedYear.id),
        includeAudit
          ? admin
              .from('spmb_audit_logs')
              .select('*')
              .eq('academic_year_id', selectedYear.id)
              .order('created_at', { ascending: false })
              .limit(120)
          : Promise.resolve({ data: [] }),
      ]);

    const waveMap = new Map(waves.map((w) => [w.wave_id, w]));
    const payByRegId = new Map(((payRaw || []) as SpmbPaymentRow[]).map((p) => [p.registrant_id, p]));
    const allRegistrants = (regRaw || []) as SpmbRegistrantRow[];

    const stats = {
      total: allRegistrants.length,
      menungguVerifikasi: allRegistrants.filter((r) => r.registration_status === 'MENUNGGU_VERIFIKASI').length,
      perluRevisi: allRegistrants.filter((r) => r.registration_status === 'PERLU_REVISI').length,
      terverifikasiOrDiterima: allRegistrants.filter((r) =>
        r.registration_status === 'TERVERIFIKASI' || r.registration_status === 'DITERIMA'
      ).length,
      lunas: allRegistrants.filter((r) => r.payment_status === 'LUNAS').length,
      tunaiBelumLunas: allRegistrants.filter((r) => r.payment_status === 'BAYAR_TUNAI_BELUM_LUNAS').length,
      transferMenungguCek: allRegistrants.filter((r) => r.payment_status === 'MENUNGGU_VERIFIKASI_BAYAR').length,
      belumDicetak: allRegistrants.filter((r) => Number(r.printed_count ?? 0) === 0).length,
      latestSequenceNo: allRegistrants.reduce(
        (maxSeq, r) => (r.sequence_no > maxSeq ? r.sequence_no : maxSeq),
        0
      ),
    };

    const items = allRegistrants
      .map((r) => {
        const pay = payByRegId.get(r.id) || null;
        const w = waveMap.get(r.wave_id);
        return {
          id: r.id,
          registration_no: r.registration_no,
          sequence_no: r.sequence_no,
          registered_at: r.registered_at,
          wave_id: r.wave_id,
          wave_code: w?.code || '-',
          wave_name: w?.name || '-',
          full_name: r.full_name,
          parent_name_display: resolvePrimaryParentName(r),
          gender: r.gender,
          nisn: r.nisn,
          student_nik: r.student_nik,
          parent_wa_phone: r.parent_wa_phone,
          prev_school_name: r.prev_school_name,
          registration_status: r.registration_status,
          payment_status: r.payment_status,
          payment_method: pay?.method || 'TRANSFER_BANK',
          payment_verification_status: pay?.verification_status || r.payment_status,
          payment_amount_rp: pay?.amount_rp ?? 0,
          cash_payment_note: pay?.cash_payment_note || '',
          sender_bank: pay?.sender_bank || '',
          sender_name: pay?.sender_name || '',
          payment_sha256: pay?.sha256_hash || '',
          has_payment_proof: Boolean(pay?.object_path),
          qr_verify_token: r.qr_verify_token,
          verifier_name: r.verifier_name,
          committee_notes: r.committee_notes,
          printed_at: r.printed_at ?? null,
          printed_count: Number(r.printed_count ?? 0),
          printed_by: r.printed_by ?? '',
        };
      })
      .filter((row) => {
        if (waveId && waveId !== 'ALL' && row.wave_id !== waveId) return false;
        if (regStatus && regStatus !== 'ALL' && row.registration_status !== regStatus) return false;
        if (payStatus && payStatus !== 'ALL' && row.payment_status !== payStatus) return false;
        if (payMethod && payMethod !== 'ALL' && row.payment_method !== payMethod) return false;
        if (printFilter === 'UNPRINTED' && row.printed_count > 0) return false;
        if (printFilter === 'PRINTED' && row.printed_count === 0) return false;
        if (q) {
          const hay = [
            row.registration_no,
            row.full_name,
            row.parent_name_display,
            row.student_nik,
            row.nisn,
            row.parent_wa_phone,
            row.prev_school_name,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    return NextResponse.json({
      ok: true,
      actor: { userId: auth.userId, role: auth.role, profile: auth.profile },
      years,
      selectedYear,
      waves,
      stats,
      items,
      auditLogs: (auditResult.data || []) as SpmbAuditLogRow[],
    });
  } catch (err) {
    console.error('[spmb/panitia/list] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal memuat daftar pendaftar SPMB.' },
      { status: 500 }
    );
  }
}
