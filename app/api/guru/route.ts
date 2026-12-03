import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsTeacher, listCmsTeachers } from '@/lib/cms/repository';
import { guruCreateSchema } from '@/lib/validators/collections';

export async function GET() {
  try {
    const teachers = await listCmsTeachers();
    return NextResponse.json({ success: true, data: teachers });
  } catch (error) {
    console.error('Error reading teachers:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data pendidik' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menambah data pendidik.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = guruCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Validasi pendidik gagal.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const created = await createCmsTeacher({
      id: `g${Date.now()}`,
      nama: input.nama,
      mapel: input.mapel,
      quote: input.quote,
      image: input.image,
    });

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    console.error('Error creating teacher:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menambah guru' },
      { status: 500 }
    );
  }
}
