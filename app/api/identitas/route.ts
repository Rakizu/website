import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { getIdentitasData, updateIdentitasData } from '@/lib/cms/identitas';
import { identitasPayloadSchema } from '@/lib/validators/identitas';

export async function GET() {
  try {
    const data = getIdentitasData();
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
    const cookieStore = await cookies();
    const role = cookieStore.get('tj_session')?.value;

    if (role !== 'publisher' && role !== 'writer') {
      return NextResponse.json(
        { success: false, message: 'Autentikasi diperlukan.' },
        { status: 401 }
      );
    }

    if (role !== 'publisher') {
      return NextResponse.json(
        {
          success: false,
          message: 'Hanya akun Publisher (Admin) yang dapat mengubah identitas dan visual halaman utama.',
        },
        { status: 403 }
      );
    }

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

    const updated = updateIdentitasData(parsed.data);
    revalidatePath('/');
    revalidatePath('/', 'layout');
    revalidatePath('/test-gate');

    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'EROFS' || code === 'EACCES') {
      return NextResponse.json(
        {
          success: false,
          message:
            'Perubahan tidak dapat ditulis karena filesystem server bersifat read-only.',
        },
        { status: 503 }
      );
    }
    console.error('Error updating identitas:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan data identitas sekolah.' },
      { status: 500 }
    );
  }
}
