import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { getIdentitasData, updateIdentitasData } from '@/lib/cms/identitas';
import { identitasPayloadSchema } from '@/lib/validators/identitas';

export async function GET() {
  try {
    const data = await getIdentitasData();
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error reading identitas:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat data identitas sekolah.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah identitas dan visual halaman utama.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, message: 'Format JSON tidak valid.' },
        { status: 400 }
      );
    }

    const parsed = identitasPayloadSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message || 'Validasi data identitas gagal.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const updated = await updateIdentitasData(parsed.data, auth.userId);
    revalidatePath('/');
    revalidatePath('/', 'layout');
    revalidatePath('/artikel', 'layout');

    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    console.error('Error updating identitas:', error);
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Gagal menyimpan data identitas sekolah.',
      },
      { status: 500 }
    );
  }
}
