import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCmsSession, requireSessionRole } from '@/lib/auth/session';
import { deleteCmsArticle, getCmsArticleById, updateCmsArticle } from '@/lib/cms/repository';
import { artikelUpdateSchema } from '@/lib/validators/collections';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const article = await getCmsArticleById(id);

    if (!article) {
      return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
    }

    if (article.status === 'Draft') {
      const session = await getCmsSession(request);
      if (!session) {
        return NextResponse.json({ success: false, message: 'Artikel tidak ditemukan' }, { status: 404 });
      }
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

    const parsed = artikelUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || 'Validasi artikel gagal.',
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const updated = await updateCmsArticle(id, {
      judul: input.judul,
      kategori: input.kategori,
      tanggal: input.tanggal,
      excerpt: input.excerpt,
      image: input.image,
      content: input.content,
      penulis: input.penulis,
      author_role: input.author_role,
      author_avatar: input.author_avatar,
      tags: input.tags,
      status: auth.role === 'writer' ? 'Draft' : input.status,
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
