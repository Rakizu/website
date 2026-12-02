import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsAchievement,
  getCmsAchievementById,
  updateCmsAchievement,
} from '@/lib/cms/repository';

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
  } catch {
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
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload tidak valid' }, { status: 400 });
    }

    const updated = await updateCmsAchievement(id, {
      nama: typeof body.nama === 'string' ? body.nama.trim() : undefined,
      judul: typeof body.judul === 'string' ? body.judul.trim() : undefined,
      tingkat: typeof body.tingkat === 'string' ? body.tingkat.trim() : undefined,
      tahun: typeof body.tahun === 'string' ? body.tahun.trim() : undefined,
      kutipan: typeof body.kutipan === 'string' ? body.kutipan.trim() : undefined,
      image: typeof body.image === 'string' ? body.image.trim() : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, message: 'Prestasi tidak ditemukan' },
        { status: 404 }
      );
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch {
    return NextResponse.json(
      { success: false, message: 'Gagal update prestasi' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionRole(['publisher']);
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
    return NextResponse.json(
      { success: true, message: 'Prestasi berhasil dihapus' },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'Gagal menghapus prestasi' },
      { status: 500 }
    );
  }
}
