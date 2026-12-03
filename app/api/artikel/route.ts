import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getCmsSession, requireSessionRole } from '@/lib/auth/session';
import { createCmsArticle, listCmsArticles } from '@/lib/cms/repository';
import { artikelCreateSchema } from '@/lib/validators/collections';

export async function GET(request: Request) {
  try {
    const session = await getCmsSession(request);
    const articles = await listCmsArticles({ publishedOnly: !session });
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

    const body = await request.json().catch(() => null);
    const parsed = artikelCreateSchema.safeParse(body);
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
    if (!input.content.trim()) {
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

    const rawContent = input.content.trim();
    const wordCount = rawContent.split(/\s+/).filter(Boolean).length;
    const readingTime = Math.max(1, Math.ceil(wordCount / 200));

    // Writers author into Draft status; only Publisher can publish immediately.
    const nextStatus = auth.role === 'writer' ? 'Draft' : input.status;

    const created = await createCmsArticle(
      {
        id: newId,
        judul: input.judul,
        kategori: input.kategori || 'Edukasi',
        tanggal: input.tanggal || formattedDate,
        excerpt:
          input.excerpt || `${rawContent.replace(/<[^>]*>/g, ' ').trim().slice(0, 140)}...`,
        image: input.image || '',
        content: input.content,
        penulis: input.penulis || auth.fullName || 'Tim Redaksi',
        author_role: input.author_role || auth.title || 'Editor Utama',
        author_avatar: input.author_avatar || '',
        tags: input.tags,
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
