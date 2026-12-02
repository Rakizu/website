import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireSessionRole } from '@/lib/auth/session';
import { createCmsArticle, listCmsArticles } from '@/lib/cms/repository';

export async function GET() {
  try {
    const articles = await listCmsArticles();
    return NextResponse.json({ success: true, data: articles }, { status: 200 });
  } catch (error) {
    console.error('Error reading articles:', error);
    return NextResponse.json({ success: false, message: 'Gagal mengambil data artikel' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireSessionRole(
      ['publisher', 'writer'],
      'Anda tidak memiliki izin menulis artikel.',
      request
    );
    if (!auth.ok) return auth.response;

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.judul !== 'string' || !body.judul.trim() || typeof body.content !== 'string' || !body.content.trim()) {
      return NextResponse.json(
        { success: false, message: 'Judul dan konten wajib diisi' },
        { status: 400 }
      );
    }

    const newId = `ar${Date.now()}`;
    const formattedDate = new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date());

    const rawContent = body.content.trim();
    const wordCount = rawContent.split(/\s+/).filter(Boolean).length;
    const readingTime = Math.max(1, Math.ceil(wordCount / 200));

    // Writers author into Draft status; only Publisher can publish immediately.
    const nextStatus =
      auth.role === 'writer' ? 'Draft' : body.status === 'Draft' ? 'Draft' : 'Published';

    const created = await createCmsArticle(
      {
        id: newId,
        judul: body.judul.trim(),
        kategori: typeof body.kategori === 'string' && body.kategori.trim() ? body.kategori.trim() : 'Edukasi',
        tanggal: typeof body.tanggal === 'string' && body.tanggal.trim() ? body.tanggal.trim() : formattedDate,
        excerpt:
          typeof body.excerpt === 'string' && body.excerpt.trim()
            ? body.excerpt.trim()
            : `${rawContent.replace(/<[^>]*>/g, ' ').trim().slice(0, 140)}...`,
        image:
          typeof body.image === 'string' && body.image.trim()
            ? body.image.trim()
            : '/uploads/hero-courtyard-v1.png',
        content: body.content,
        penulis:
          typeof body.penulis === 'string' && body.penulis.trim()
            ? body.penulis.trim()
            : auth.fullName || 'Tim Redaksi',
        author_role:
          typeof body.author_role === 'string' && body.author_role.trim()
            ? body.author_role.trim()
            : auth.title || 'Editor Utama',
        author_avatar: typeof body.author_avatar === 'string' ? body.author_avatar.trim() : '',
        tags: Array.isArray(body.tags) ? body.tags.map(String) : [],
        status: nextStatus,
        waktu_baca: `${readingTime} Menit Baca`,
      },
      auth.userId
    );

    revalidatePath('/');
    revalidatePath('/artikel', 'layout');
    revalidatePath(`/artikel/${newId}`);

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error) {
    console.error('Error creating article:', error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Gagal menyimpan artikel' },
      { status: 500 }
    );
  }
}
