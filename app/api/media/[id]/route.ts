import { NextResponse, type NextRequest } from 'next/server';
import { requireSessionRole } from '@/lib/auth/session';
import { deleteCmsMediaAssetById } from '@/lib/cms/media-repository';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionRole(
    ['publisher'],
    'Hanya akun Publisher yang dapat menghapus aset dari pustaka media.',
    request
  );
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json(
        { success: false, message: 'ID aset media tidak valid.' },
        { status: 400 }
      );
    }

    const result = await deleteCmsMediaAssetById(id);
    if (!result.deleted) {
      return NextResponse.json(
        { success: false, message: 'Aset media tidak ditemukan.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      publicId: result.publicId,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Gagal menghapus aset media.',
      },
      { status: 500 }
    );
  }
}
