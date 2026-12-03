import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { spmbUpdateProfileSchema } from '@/lib/spmb/schemas';
import { normalizeIdPhone } from '@/lib/spmb/constants';
import { computeRequestIpHash } from '@/lib/spmb/ip-hash';
import { buildRegistrantBundle, resolveVerifiedParentRegistrant } from '@/lib/spmb/bundle-server';

export async function PATCH(request: NextRequest) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = spmbUpdateProfileSchema.safeParse(rawBody);

    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, message: parsed.error.issues[0]?.message || 'Pembaruan data tidak valid.' },
        { status: 400 }
      );
    }

    const { registration_no, verification_code, qr_verify_token, updates } = parsed.data;
    const admin = getSupabaseAdmin();

    const registrant = await resolveVerifiedParentRegistrant(admin, {
      registration_no,
      verification_code,
      qr_verify_token,
    });

    if (!registrant) {
      return NextResponse.json(
        { ok: false, message: 'Verifikasi kepemilikan pendaftaran gagal.' },
        { status: 403 }
      );
    }

    const cleanNik = updates.student_nik !== undefined ? updates.student_nik.replace(/\D/g, '') : undefined;
    if (cleanNik) {
      const { data: dupNik } = await admin
        .from('spmb_registrants')
        .select('id')
        .eq('academic_year_id', registrant.academic_year_id)
        .eq('student_nik', cleanNik)
        .neq('id', registrant.id)
        .limit(1)
        .maybeSingle();

      if (dupNik) {
        return NextResponse.json(
          { ok: false, message: 'NIK calon murid ini sudah terdaftar pada pendaftar lain tahun ini.' },
          { status: 409 }
        );
      }
    }

    const patchData: Record<string, unknown> = { ...updates };
    if (cleanNik !== undefined) patchData.student_nik = cleanNik;
    if (typeof updates.father_phone === 'string') {
      patchData.father_phone = normalizeIdPhone(updates.father_phone);
    }
    if (typeof updates.mother_phone === 'string') {
      patchData.mother_phone = normalizeIdPhone(updates.mother_phone);
    }
    if (typeof updates.guardian_phone === 'string') {
      patchData.guardian_phone = normalizeIdPhone(updates.guardian_phone);
    }
    if (updates.guardian_name || updates.living_with === 'Wali') {
      const effectiveGuardianName =
        updates.guardian_name !== undefined ? updates.guardian_name : registrant.guardian_name;
      const effectiveLiving =
        updates.living_with !== undefined ? updates.living_with : registrant.living_with;
      patchData.has_guardian = Boolean(effectiveGuardianName.trim() || effectiveLiving === 'Wali');
    }

    if (updates.birth_date === '') patchData.birth_date = null;
    if (updates.father_birth_date === '') patchData.father_birth_date = null;
    if (updates.mother_birth_date === '') patchData.mother_birth_date = null;

    const { error: updErr } = await admin
      .from('spmb_registrants')
      .update(patchData)
      .eq('id', registrant.id);

    if (updErr) {
      console.error('[spmb/update-profile] update error:', updErr);
      return NextResponse.json(
        { ok: false, message: 'Gagal menyimpan pembaruan biodata pendaftar.' },
        { status: 500 }
      );
    }

    await admin.from('spmb_audit_logs').insert({
      academic_year_id: registrant.academic_year_id,
      registrant_id: registrant.id,
      correlation_id: crypto.randomUUID(),
      actor_type: 'parent',
      actor_id: registrant.registration_no,
      action: 'PARENT_PROFILE_UPDATED',
      new_state: { updated_fields: Object.keys(patchData) },
      ip_hash: computeRequestIpHash(request),
    });

    const bundle = await buildRegistrantBundle(admin, registrant.id, {
      includeAuditLogs: false,
      includeSignedUrls: true,
    });

    return NextResponse.json({
      ok: true,
      message: 'Biodata pelengkap berhasil diperbarui.',
      bundle,
    });
  } catch (err) {
    console.error('[spmb/update-profile] fatal:', err);
    return NextResponse.json(
      { ok: false, message: 'Terjadi gangguan saat memperbarui data.' },
      { status: 500 }
    );
  }
}
