import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsAchievement,
  getCmsAchievementById,
  updateCmsAchievement,
} from '@/lib/cms/repository';
import { prestasiUpdateSchema } from '@/lib/validators/collections';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = await getCmsAchievementById(id);
    if (!item) {
      return NextResponse.json(
        { success: false, message: 'Prestasi tidak ditemukan' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: item }, { status: 200 });
  } catch (error) {
    console.error('Error reading prestasi detail:', error);
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil prestasi' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat mengubah data prestasi.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = prestasiUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Payload tidak valid.' },
        { status: 400 }
      );
    }

    const updated = await updateCmsAchievement(id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Prestasi tidak ditemukan' },
        { status: 404 }
      );
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    console.error('Error updating prestasi:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui prestasi' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionRole(
      ['publisher'],
      'Hanya akun Publisher (Admin) yang dapat menghapus data prestasi.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const deleted = await deleteCmsAchievement(id);
    if (!deleted) {
      return NextResponse.json(
        { success: false, message: 'Prestasi tidak ditemukan' },
        { status: 404 }
      );
    }

    revalidatePath('/');
    revalidatePath('/', 'layout');
    return NextResponse.json(
      { success: true, message: 'Prestasi berhasil dihapus' },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error deleting prestasi:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menghapus prestasi' },
      { status: 500 }
    );
  }
}
