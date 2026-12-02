import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import {
  deleteCmsExtracurricular,
  getCmsExtracurricularById,
  updateCmsExtracurricular,
} from '@/lib/cms/repository';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const item = await getCmsExtracurricularById(id);
    if (!item) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: item }, { status: 200 });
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

    const updated = await updateCmsExtracurricular(id, {
      nama: typeof body.nama === 'string' ? body.nama.trim() : undefined,
      deskripsi: typeof body.deskripsi === 'string' ? body.deskripsi.trim() : undefined,
      kategori:
        body.kategori === 'Akademik' || body.kategori === 'Non-Akademik'
          ? body.kategori
          : undefined,
      mainImage: typeof body.mainImage === 'string' ? body.mainImage.trim() : undefined,
      galleryImages: Array.isArray(body.galleryImages) ? body.galleryImages.map(String) : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal update data' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireSessionRole(['publisher']);
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteCmsExtracurricular(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Data tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    return NextResponse.json({ success: true, message: 'Data berhasil dihapus' }, { status: 200 });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal menghapus data' }, { status: 500 });
  }
}
