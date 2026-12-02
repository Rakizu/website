import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsTeacher, listCmsTeachers } from '@/lib/cms/repository';

export async function GET() {
  try {
    const teachers = await listCmsTeachers();
    return NextResponse.json({ success: true, data: teachers });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal mengambil data' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.nama !== 'string' || !body.nama.trim()) {
      return NextResponse.json({ success: false, message: 'Nama pendidik wajib diisi' }, { status: 400 });
    }

    const created = await createCmsTeacher({
      id: `g${Date.now()}`,
      nama: body.nama.trim(),
      mapel: typeof body.mapel === 'string' ? body.mapel.trim() : '',
      quote: typeof body.quote === 'string' ? body.quote.trim() : '',
      image: typeof body.image === 'string' ? body.image.trim() : '',
    });

    revalidatePath('/');
    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menambah guru' },
      { status: 500 }
    );
  }
}
