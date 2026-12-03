import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsExtracurricular,
  getCmsExtracurricularById,
  updateCmsExtracurricular,
} from '@/lib/cms/repository';
import { ekskulUpdateSchema } from '@/lib/validators/collections';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const item = await getCmsExtracurricularById(id);
    if (!item) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: item }, { status: 200 });
  } catch (error) {
    console.error('Error reading ekskul detail:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data ekskul' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah program ekstrakurikuler.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = ekskulUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Payload tidak valid.' },
        { status: 400 }
      );
    }

    const patch = parsed.data;
    const updated = await updateCmsExtracurricular(id, {
      ...patch,
      galleryImages: patch.galleryImages ? patch.galleryImages.filter(Boolean) : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    console.error('Error updating ekskul:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui data' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menghapus program ekstrakurikuler.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsExtracurricular(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true, message: 'Data berhasil dihapus' }, { status: 200 });
  } catch (error) {
    console.error('Error deleting ekskul:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menghapus data' },
      { status: 500 }
    );
  }
}
