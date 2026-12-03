import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { spmbSubmitSchema } from '@/lib/spmb/schemas';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import {
  buildRegistrantBundle,
  fetchActiveAcademicYear,
  mapRpcError,
} from '@/lib/spmb/bundle-server';
import { getOptionalCommitteeSession } from '@/lib/spmb/auth';
import { evaluateWaveRealtime, type WaveSummary } from '@/lib/spmb/constants';

export async function POST(request: NextRequest) {
  try {
    const admin = getSupabaseAdmin();
    const activeYear = await fetchActiveAcademicYear(admin);
    if (activeYear?.school_settings.mode_persiapan) {
      const committee = await getOptionalCommitteeSession();
      if (!committee) {
        return NextResponse.json(
          { ok: false, message: 'Portal pendaftaran online sedang dalam tahap persiapan oleh panitia.' },
          { status: 503 }
        );
      }
    }

    const body = await request.json().catch(() => null);
    const parsed = spmbSubmitSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          ok: false,
          message: firstIssue?.message || 'Data pendaftaran belum memenuhi ketentuan wajib.',
          issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
        { status: 400 }
      );
    }

    if (activeYear) {
      const { data: wavesData } = await admin.rpc('spmb_rpc_waves_summary', {
        p_academic_year_id: activeYear.id,
      });
      const waves = Array.isArray(wavesData) ? (wavesData as WaveSummary[]) : [];
      const wanted = parsed.data.wave_code.trim().toLowerCase();
      const targetWave = waves.find(
        (w) => w.code.trim().toLowerCase() === wanted || w.name.trim().toLowerCase() === wanted
      );
      if (targetWave) {
        const yearUsed = waves.reduce((sum, w) => sum + Math.max(0, Number(w.used_count || 0)), 0);
        const rt = evaluateWaveRealtime(
          targetWave,
          activeYear.school_settings.kuota_total_spmb || 0,
          yearUsed
        );
        if (!rt.canSelect) {
          const statusMsg =
            rt.effectiveStatus === 'BELUM_BUKA'
              ? `Gelombang ${targetWave.name} belum dibuka. Jadwal buka: ${targetWave.start_date} s.d. ${targetWave.end_date}.`
              : rt.effectiveStatus === 'PENUH'
                ? `Kuota pendaftaran (${rt.statusLabel}) sudah penuh.`
                : `Gelombang ${targetWave.name} sudah ditutup atau melewati batas waktu (${targetWave.end_date}).`;
          return NextResponse.json(
            { ok: false, message: statusMsg },
            { status: rt.effectiveStatus === 'PENUH' ? 409 : 400 }
          );
        }
      }
    }

    const ipHash = computeRequestIpHash(request);

    const { data, error } = await admin.rpc('spmb_rpc_create_registration', {
      p_payload: parsed.data,
      p_ip_hash: ipHash,
    });

    if (error) {
      const mapped = mapRpcError(error);
      return NextResponse.json({ ok: false, message: mapped.message }, { status: mapped.status });
    }

    const rpcRes = data as {
      ok: boolean;
      created_new: boolean;
      registrant_id: string;
      academic_year_id: string;
      academic_year_code: string;
      registration_no: string;
      qr_verify_token: string;
      registration_status: string;
      payment_status: string;
      storage_folder_prefix: string;
    };

    const bundle = await buildRegistrantBundle(admin, rpcRes.registrant_id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    return NextResponse.json({
      ok: true,
      created_new: rpcRes.created_new,
      registrant_id: rpcRes.registrant_id,
      registration_no: rpcRes.registration_no,
      qr_verify_token: rpcRes.qr_verify_token,
      storage_folder_prefix: rpcRes.storage_folder_prefix,
      bundle,
    });
  } catch (err) {
    console.error('[spmb/submit] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menyimpan pendaftaran. Silakan coba kembali.' },
      { status: 500 }
    );
  }
}
