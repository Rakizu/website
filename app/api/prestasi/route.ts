import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsAchievement, listCmsAchievements } from '@/lib/cms/repository';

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
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (
      !body ||
      typeof body.nama !== 'string' ||
      !body.nama.trim() ||
      typeof body.judul !== 'string' ||
      !body.judul.trim()
    ) {
      return NextResponse.json(
        { success: false, message: 'Nama dan judul prestasi wajib diisi' },
        { status: 400 }
      );
    }

    const created = await createCmsAchievement({
      id: `p${Date.now()}`,
      nama: body.nama.trim(),
      judul: body.judul.trim(),
      tingkat: typeof body.tingkat === 'string' && body.tingkat.trim() ? body.tingkat.trim() : 'Sekolah',
      tahun:
        typeof body.tahun === 'string' && body.tahun.trim()
          ? body.tahun.trim()
          : new Date().getFullYear().toString(),
      kutipan: typeof body.kutipan === 'string' ? body.kutipan.trim() : '',
      image: typeof body.image === 'string' ? body.image.trim() : '',
    });

    revalidatePath('/');
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating prestasi:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menyimpan prestasi' },
      { status: 500 }
    );
  }
}
