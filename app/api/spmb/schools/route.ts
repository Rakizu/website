import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const level = (searchParams.get('level') || '').trim().toUpperCase();

    const admin = getSupabaseAdmin();
    let query = admin
      .from('spmb_ref_schools')
      .select('npsn, school_name, level, school_status, address, district, regency, province, source')
      .order('school_name', { ascending: true })
      .limit(25);

    if (level && ['SD', 'MI', 'PKBM', 'LAINNYA'].includes(level)) {
      query = query.eq('level', level);
    }

    if (q) {
      const safeQ = q.replace(/[%_,()]/g, ' ').trim();
      if (safeQ) {
        query = query.or(
          `school_name.ilike.%${safeQ}%,npsn.ilike.%${safeQ}%,district.ilike.%${safeQ}%`
        );
      }
    }

    const { data, error } = await query;
    if (error) {
      console.error('[spmb/schools] query error:', error);
      return NextResponse.json(
        { ok: false, message: 'Gagal mencari daftar sekolah asal.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      schools: data || [],
    });
  } catch (err) {
    console.error('[spmb/schools] error:', err);
    return NextResponse.json(
      { ok: false, message: 'Terjadi gangguan saat memuat daftar sekolah.' },
      { status: 500 }
    );
  }
}
