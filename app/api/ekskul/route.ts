import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  createCmsExtracurricular,
  listCmsExtracurriculars,
} from '@/lib/cms/repository';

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
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.nama !== 'string' || !body.nama.trim() || typeof body.kategori !== 'string') {
      return NextResponse.json(
        { success: false, message: 'Nama dan kategori wajib diisi' },
        { status: 400 }
      );
    }

    const created = await createCmsExtracurricular({
      id: `e${Date.now()}`,
      nama: body.nama.trim(),
      kategori: body.kategori === 'Non-Akademik' ? 'Non-Akademik' : 'Akademik',
      deskripsi: typeof body.deskripsi === 'string' ? body.deskripsi.trim() : '',
      mainImage: typeof body.mainImage === 'string' ? body.mainImage.trim() : '',
      galleryImages: Array.isArray(body.galleryImages) ? body.galleryImages.map(String) : [],
    });

    revalidatePath('/');
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating ekskul:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menyimpan ekskul' },
      { status: 500 }
    );
  }
}
