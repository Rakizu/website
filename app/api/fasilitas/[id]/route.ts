import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsFacility,
  getCmsFacilityById,
  updateCmsFacility,
} from '@/lib/cms/repository';
import { fasilitasUpdateSchema } from '@/lib/validators/collections';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const facility = await getCmsFacilityById(id);
    if (!facility) {
      return NextResponse.json({ success: false, message: 'Fasilitas tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: facility });
  } catch (error) {
    console.error('Error reading facility:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data fasilitas' }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah fasilitas.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const parsed = fasilitasUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Payload tidak valid.' },
        { status: 400 }
      );
    }

    const updated = await updateCmsFacility(id, parsed.data);
    if (!updated) {
      return NextResponse.json({ success: false, message: 'Fasilitas tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error('Error updating facility:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui fasilitas' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menghapus fasilitas.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsFacility(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Fasilitas tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error deleting facility:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menghapus fasilitas' },
      { status: 500 }
    );
  }
}
