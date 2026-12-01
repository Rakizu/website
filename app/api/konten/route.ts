import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { getKontenData, updateKontenData } from '@/lib/cms/konten';
import { kontenPayloadSchema } from '@/lib/validators/konten';

export async function GET() {
  try {
    const data = getKontenData();
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (error) {
    console.error('Error reading konten:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal memuat data konten web.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah Visi & Misi, Kurikulum, dan Kontak SPMB.'
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { success: false, message: 'Format JSON tidak valid.' },
        { status: 400 }
      );
    }

    const parsed = kontenPayloadSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          success: false,
          message: firstIssue?.message || 'Validasi data konten gagal.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const updated = updateKontenData(parsed.data);
    revalidatePath('/');
    revalidatePath('/', 'layout');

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
    console.error('Error updating konten:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal menyimpan konten web.' },
      { status: 500 }
    );
  }
}
