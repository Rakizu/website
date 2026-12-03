import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  createCmsExtracurricular,
  listCmsExtracurriculars,
} from '@/lib/cms/repository';
import { ekskulCreateSchema } from '@/lib/validators/collections';

export async function GET() {
  try {
    const items = await listCmsExtracurriculars();
    return NextResponse.json({ success: true, data: items }, { status: 200 });
  } catch (error) {
    console.error('Error reading ekskul:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data ekskul' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menambah program ekstrakurikuler.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = ekskulCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Validasi ekskul gagal.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const created = await createCmsExtracurricular({
      id: `e${Date.now()}`,
      nama: input.nama,
      kategori: input.kategori,
      deskripsi: input.deskripsi,
      mainImage: input.mainImage,
      galleryImages: input.galleryImages.filter(Boolean),
    });

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating ekskul:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menyimpan ekskul' },
      { status: 500 }
    );
  }
}
