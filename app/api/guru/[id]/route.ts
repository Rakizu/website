import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { deleteCmsTeacher, getCmsTeacherById, updateCmsTeacher } from '@/lib/cms/repository';
import { guruUpdateSchema } from '@/lib/validators/collections';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const guru = await getCmsTeacherById(id);
    if (!guru) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: guru });
  } catch (error) {
    console.error('Error reading teacher:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data guru' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah data pendidik.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = guruUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Payload tidak valid.' },
        { status: 400 }
      );
    }

    const updated = await updateCmsTeacher(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating teacher:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui guru' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menghapus data pendidik.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsTeacher(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Guru tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting teacher:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menghapus guru' },
      { status: 500 }
    );
  }
}
