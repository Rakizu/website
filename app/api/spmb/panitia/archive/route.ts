import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { requireCommitteeSession } from '@/lib/spmb/auth';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildPaymentRecapCsv, buildSiapDapodikCsv } from '@/lib/spmb/dapodik-export';
import { SPMB_BUCKET, SPMB_SIGNED_URL_TTL_SEC } from '@/lib/spmb/storage';
import type {
  SpmbPaymentRow,
  SpmbRegistrantFileRow,
  SpmbRegistrantRow,
} from '@/lib/spmb/constants';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  const yearId = (new URL(request.url).searchParams.get('yearId') || '').trim();
  if (!yearId) {
    return NextResponse.json({ ok: false, message: 'Parameter yearId wajib diisi.' }, { status: 400 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data: yearRow, error: yErr } = await admin
      .from('spmb_academic_years')
      .select('*')
      .eq('id', yearId)
      .maybeSingle();

    if (yErr || !yearRow) {
      return NextResponse.json({ ok: false, message: 'Tahun ajaran tidak ditemukan.' }, { status: 404 });
    }

    const [{ data: waves }, { data: regRaw }, { data: filesRaw }, { data: payRaw }, { data: logsRaw }] =
      await Promise.all([
        admin.from('spmb_admission_waves').select('*').eq('academic_year_id', yearId),
        admin
          .from('spmb_registrants')
          .select('*')
          .eq('academic_year_id', yearId)
          .order('sequence_no', { ascending: true }),
        admin.from('spmb_registrant_files').select('*').eq('academic_year_id', yearId),
        admin.from('spmb_payments').select('*').eq('academic_year_id', yearId),
        admin
          .from('spmb_audit_logs')
          .select('*')
          .eq('academic_year_id', yearId)
          .order('created_at', { ascending: true }),
      ]);

    const registrants = (regRaw || []) as SpmbRegistrantRow[];
    const files = (filesRaw || []) as SpmbRegistrantFileRow[];
    const payments = (payRaw || []) as SpmbPaymentRow[];
    const waveMap = new Map((waves || []).map((w) => [w.id, w.name]));
    const payByRegId = new Map(payments.map((p) => [p.registrant_id, p]));

    const objectPaths = new Set<string>();
    files.forEach((f) => {
      if (f.storage_provider === 'supabase' && f.object_path) objectPaths.add(f.object_path);
    });
    payments.forEach((p) => {
      if (p.storage_provider === 'supabase' && p.object_path) objectPaths.add(p.object_path);
    });
    registrants.forEach((r) => {
      if (r.pdf_formulir_object_path) objectPaths.add(r.pdf_formulir_object_path);
    });

    const pathsList = Array.from(objectPaths);
    const signedFiles: Array<{ objectPath: string; signedUrl: string }> = [];

    if (pathsList.length > 0) {
      const chunkSize = 50;
      for (let i = 0; i < pathsList.length; i += chunkSize) {
        const chunk = pathsList.slice(i, i + chunkSize);
        const { data: signedBatch } = await admin.storage
          .from(SPMB_BUCKET)
          .createSignedUrls(chunk, SPMB_SIGNED_URL_TTL_SEC);
        (signedBatch || []).forEach((item) => {
          if (item.path && item.signedUrl) {
            signedFiles.push({ objectPath: item.path, signedUrl: item.signedUrl });
          }
        });
      }
    }

    const dapodikCsv = buildSiapDapodikCsv(
      registrants.map((r) => ({
        registrant: r,
        waveName: waveMap.get(r.wave_id) || '-',
      }))
    );

    const paymentsCsv = buildPaymentRecapCsv(
      registrants.map((r) => ({
        registrant: r,
        waveName: waveMap.get(r.wave_id) || '-',
        payment: payByRegId.get(r.id) || null,
      }))
    );

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: yearId,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COLD_ARCHIVE_BUNDLE_GENERATED',
      new_state: { registrants: registrants.length, bucket_objects: signedFiles.length },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({
      ok: true,
      year: yearRow,
      manifest: {
        exportedAt: new Date().toISOString(),
        academicYear: yearRow,
        waves: waves || [],
        registrants,
        files,
        payments,
        auditLogs: logsRaw || [],
      },
      dapodikCsv,
      paymentsCsv,
      signedFiles,
    });
  } catch (err) {
    console.error('[spmb/panitia/archive] GET error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal menyusun bundel arsip tahunan.' },
      { status: 500 }
    );
  }
}

const linkDriveSchema = z.object({
  year_id: z.string().uuid(),
  archive_drive_url: z.string().trim().url('Tautan Google Drive arsip harus berupa URL valid.'),
});

export async function POST(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = linkDriveSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'URL arsip tidak valid.' },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const nowIso = new Date().toISOString();
    const { data: updated, error } = await admin
      .from('spmb_academic_years')
      .update({
        archive_drive_url: parsed.data.archive_drive_url,
        archive_exported_at: nowIso,
      })
      .eq('id', parsed.data.year_id)
      .select('*')
      .single();

    if (error) {
      return NextResponse.json({ ok: false, message: error.message }, { status: 400 });
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: parsed.data.year_id,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COLD_ARCHIVE_DRIVE_LINKED',
      new_state: { archive_drive_url: parsed.data.archive_drive_url },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({ ok: true, year: updated });
  } catch (err) {
    console.error('[spmb/panitia/archive] POST error:', err);
    return NextResponse.json({ ok: false, message: 'Gagal menyimpan tautan Drive arsip.' }, { status: 500 });
  }
}

const pruneSchema = z.object({
  year_id: z.string().uuid(),
  confirm_code: z.string().trim(),
});

export async function DELETE(request: NextRequest) {
  const auth = await requireCommitteeSession(['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = pruneSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, message: 'Permintaan pembersihan tidak valid.' }, { status: 400 });
    }

    const admin = getSupabaseAdmin();
    const { data: yearRow } = await admin
      .from('spmb_academic_years')
      .select('*')
      .eq('id', parsed.data.year_id)
      .maybeSingle();

    if (!yearRow) {
      return NextResponse.json({ ok: false, message: 'Tahun ajaran tidak ditemukan.' }, { status: 404 });
    }

    if (yearRow.status !== 'archived') {
      return NextResponse.json(
        { ok: false, message: 'Hanya tahun ajaran berstatus archived yang berkasnya boleh dibersihkan.' },
        { status: 400 }
      );
    }

    if (!yearRow.archive_exported_at || !yearRow.archive_drive_url) {
      return NextResponse.json(
        {
          ok: false,
          message:
            'Unduh ZIP Cold Archive dan simpan URL folder Google Drive sekolah terlebih dahulu sebelum menghapus berkas dari bucket.',
        },
        { status: 400 }
      );
    }

    if (parsed.data.confirm_code !== yearRow.code) {
      return NextResponse.json(
        { ok: false, message: `Ketik persis "${yearRow.code}" untuk konfirmasi pembersihan bucket.` },
        { status: 400 }
      );
    }

    const [{ data: filesRaw }, { data: payRaw }, { data: regRaw }] = await Promise.all([
      admin
        .from('spmb_registrant_files')
        .select('id, object_path')
        .eq('academic_year_id', yearRow.id)
        .eq('storage_provider', 'supabase'),
      admin
        .from('spmb_payments')
        .select('id, object_path')
        .eq('academic_year_id', yearRow.id)
        .eq('storage_provider', 'supabase'),
      admin
        .from('spmb_registrants')
        .select('id, pdf_formulir_object_path')
        .eq('academic_year_id', yearRow.id),
    ]);

    const pathsToDelete: string[] = [];
    (filesRaw || []).forEach((f) => {
      if (f.object_path) pathsToDelete.push(f.object_path);
    });
    (payRaw || []).forEach((p) => {
      if (p.object_path) pathsToDelete.push(p.object_path);
    });
    (regRaw || []).forEach((r) => {
      if (r.pdf_formulir_object_path) pathsToDelete.push(r.pdf_formulir_object_path);
    });

    const uniquePaths = Array.from(new Set(pathsToDelete));
    for (let i = 0; i < uniquePaths.length; i += 100) {
      await admin.storage.from(SPMB_BUCKET).remove(uniquePaths.slice(i, i + 100));
    }

    const nowIso = new Date().toISOString();
    await Promise.all([
      admin
        .from('spmb_registrant_files')
        .update({ storage_provider: 'gdrive_archive' })
        .eq('academic_year_id', yearRow.id),
      admin
        .from('spmb_payments')
        .update({ storage_provider: 'gdrive_archive' })
        .eq('academic_year_id', yearRow.id),
      admin
        .from('spmb_academic_years')
        .update({ storage_pruned_at: nowIso })
        .eq('id', yearRow.id),
    ]);

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: yearRow.id,
      registrant_id: null,
      correlation_id: crypto.randomUUID(),
      actor_type: 'committee',
      actor_id: auth.profile.full_name,
      action: 'COLD_ARCHIVE_BUCKET_PRUNED',
      new_state: { removed_objects: uniquePaths.length },
      ip_hash: computeRequestIpHash(request),
    });

    return NextResponse.json({
      ok: true,
      removedCount: uniquePaths.length,
      storage_pruned_at: nowIso,
    });
  } catch (err) {
    console.error('[spmb/panitia/archive] DELETE error:', err);
    return NextResponse.json(
      { ok: false, message: 'Gagal membersihkan bucket tahun arsip.' },
      { status: 500 }
    );
  }
}
