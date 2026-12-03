import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsAchievement, listCmsAchievements } from '@/lib/cms/repository';
import { prestasiCreateSchema } from '@/lib/validators/collections';

export async function GET() {
  try {
    const items = await listCmsAchievements();
    return NextResponse.json({ success: true, data: items }, { status: 200 });
  } catch (error) {
    console.error('Error reading prestasi:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil data prestasi' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menambah data prestasi.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = prestasiCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Validasi prestasi gagal.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const created = await createCmsAchievement({
      id: `p${Date.now()}`,
      nama: input.nama,
      judul: input.judul,
      tingkat: input.tingkat,
      tahun: input.tahun,
      kutipan: input.kutipan,
      image: input.image,
    });

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating prestasi:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menyimpan prestasi' },
      { status: 500 }
    );
  }
}
