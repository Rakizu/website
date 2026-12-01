import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

function timingSafeBearerMatch(authHeader: string | null, expectedSecret: string): boolean {
  if (!authHeader || !expectedSecret) return false;
  const expected = `Bearer ${expectedSecret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Daily scheduled keepalive ping invoked by Vercel Cron to keep the Supabase project awake
 * without reading or exposing PII tables.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET || '';
  if (!cronSecret || !timingSafeBearerMatch(request.headers.get('authorization'), cronSecret)) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from('spmb_academic_years')
      .select('id, code, status')
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      checkedAt: new Date().toISOString(),
      rows: (data || []).length,
    });
  } catch (err) {
    console.error('[cron/spmb-keepalive] error:', err);
    return NextResponse.json({ ok: false, message: 'Keepalive check failed' }, { status: 500 });
  }
}
