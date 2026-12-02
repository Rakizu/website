import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { deleteCmsArticle, getCmsArticleById, updateCmsArticle } from '@/lib/cms/repository';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const article = await getCmsArticleById(id);

    if (!article) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: article }, { status: 200 });
  } catch {
    return NextResponse.json({ success: false, message: 'Gagal mengambil data' }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionRole(
      ['publisher', 'writer'],
      'Anda tidak memiliki izin menyunting artikel.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ success: false, message: 'Format payload tidak valid' }, { status: 400 });
    }

    const existing = await getCmsArticleById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    if (auth.role === 'writer') {
      if (existing.status === 'Published') {
        return NextResponse.json(
          {
            success: false,
            message: 'Artikel yang sudah tayang hanya dapat diubah oleh Publisher.',
          },
          { status: 403 }
        );
      }
      if (body.status === 'Published') {
        return NextResponse.json(
          {
            success: false,
            message: 'Akun Writer hanya dapat menyimpan Draft. Penerbitan dilakukan oleh Publisher.',
          },
          { status: 403 }
        );
      }
    }

    const updated = await updateCmsArticle(id, {
      judul: typeof body.judul === 'string' ? body.judul : undefined,
      kategori: typeof body.kategori === 'string' ? body.kategori : undefined,
      tanggal: typeof body.tanggal === 'string' ? body.tanggal : undefined,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt : undefined,
      image: typeof body.image === 'string' ? body.image : undefined,
      content: typeof body.content === 'string' ? body.content : undefined,
      penulis: typeof body.penulis === 'string' ? body.penulis : undefined,
      author_role: typeof body.author_role === 'string' ? body.author_role : undefined,
      author_avatar: typeof body.author_avatar === 'string' ? body.author_avatar : undefined,
      tags: Array.isArray(body.tags) ? body.tags.map(String) : undefined,
      status:
        auth.role === 'writer'
          ? 'Draft'
          : body.status === 'Draft' || body.status === 'Published'
            ? body.status
            : undefined,
    });

    if (!updated) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/artikel', 'layout');
    revalidatePath(`/artikel/${id}`);

    return NextResponse.json({ success: true, data: updated }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal memperbarui artikel' },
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
      ['publisher', 'writer'],
      'Anda tidak memiliki izin menghapus artikel.',
      request
    );
    if (!auth.ok) return auth.response;

    const { id } = await params;
    const existing = await getCmsArticleById(id);
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    if (auth.role === 'writer' && existing.status === 'Published') {
      return NextResponse.json(
        {
          success: false,
          message: 'Artikel yang sudah tayang hanya dapat dihapus oleh Publisher.',
        },
        { status: 403 }
      );
    }

    const deleted = await deleteCmsArticle(id);
    if (!deleted) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    revalidatePath('/');
    revalidatePath('/artikel', 'layout');
    revalidatePath(`/artikel/${id}`);

    return NextResponse.json({ success: true, message: 'Artikel berhasil dihapus' }, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menghapus artikel' },
      { status: 500 }
    );
  }
}
