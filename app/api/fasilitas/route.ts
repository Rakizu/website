import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsFacility, listCmsFacilities } from '@/lib/cms/repository';
import { fasilitasCreateSchema } from '@/lib/validators/collections';

export async function GET() {
  try {
    const facilities = await listCmsFacilities();
    return NextResponse.json({ success: true, data: facilities });
  } catch (error) {
    console.error('Error reading facilities:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data fasilitas' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menambah fasilitas.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = fasilitasCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Validasi fasilitas gagal.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const created = await createCmsFacility({
      id: `f${Date.now()}`,
      nama: input.nama,
      deskripsi: input.deskripsi,
      image: input.image,
    });

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, data: created });
  } catch (error) {
    console.error('Error creating facility:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menambah fasilitas' },
      { status: 500 }
    );
  }
}
