import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { deleteCmsTeacher, getCmsTeacherById, updateCmsTeacher } from '@/lib/cms/repository';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const guru = await getCmsTeacherById(id);
    if (!guru) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: guru });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal mengambil data' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload tidak valid' }, { status: 400 });
    }

    const updated = await updateCmsTeacher(id, {
      nama: typeof body.nama === 'string' ? body.nama.trim() : undefined,
      mapel: typeof body.mapel === 'string' ? body.mapel.trim() : undefined,
      quote: typeof body.quote === 'string' ? body.quote.trim() : undefined,
      image: typeof body.image === 'string' ? body.image.trim() : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui guru' },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsTeacher(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal menghapus guru' }, { status: 500 });
  }
}
