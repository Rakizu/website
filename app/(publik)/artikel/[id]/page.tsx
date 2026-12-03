import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import { ArticleContent } from '@/components/sections/ArticleContent';
import { getCmsArticleById, listCmsArticles } from '@/lib/cms/repository';
import { getIdentitasData } from '@/lib/cms/identitas';

export const revalidate = 60;
export const dynamicParams = true;

const getCachedArticle = cache(async (id: string) => getCmsArticleById(id));

export async function generateStaticParams() {
  const articles = await listCmsArticles({ publishedOnly: true });
  return articles.map((a) => ({
    id: a.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const [{ id }, { sekolah }] = await Promise.all([params, getIdentitasData()]);
  const artikel = await getCachedArticle(id);
  if (!artikel) {
    return {
      title: `Artikel Tidak Ditemukan | ${sekolah.nama}`,
    };
  }

  return {
    title: `${artikel.judul} | ${sekolah.nama}`,
    description: artikel.excerpt,
    openGraph: {
      title: artikel.judul,
      description: artikel.excerpt,
      images: artikel.image ? [{ url: artikel.image }] : undefined,
    },
  };
}

export default async function ArtikelPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const artikel = await getCachedArticle(id);

  if (!artikel) {
    notFound();
  }

  // Split paragraphs to handle the Drop Cap on the first paragraph
  const rawContent = artikel.content || '';
  const paragraphs = rawContent.split(/\n\n+/).filter(Boolean);
  const firstRaw = paragraphs[0] || '';
  const cleanFirst = firstRaw.replace(/^<p[^>]*>/i, '').replace(/<\/p>$/i, '');
  const firstLetter = cleanFirst.charAt(0);
  const restOfFirstParagraph = cleanFirst.slice(1);
  const remainingParagraphs = paragraphs.slice(1);

  return (
    <div className="w-full">
      {/* Classic Editorial Header */}
      <header className="w-full max-w-4xl mx-auto px-5 sm:px-8 md:px-12 pt-8 md:pt-12 pb-10 md:pb-12 relative z-20">
        <div className="flex flex-wrap items-center gap-3 text-muted-fg text-[13px] md:text-sm tracking-[0.14em] uppercase font-semibold mb-6 md:mb-8">
          <span>{artikel.kategori}</span>
          <span aria-hidden="true" className="text-gold-deep">•</span>
          <span>{artikel.tanggal}</span>
          <span aria-hidden="true" className="text-gold-deep">•</span>
          <span>{artikel.waktu_baca || '5 Menit Baca'}</span>
        </div>

        <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-heading font-bold text-ink tracking-tight leading-[1.1] mb-8 md:mb-10">
          {artikel.judul}
        </h1>

        {/* Professional Byline */}
        <div className="flex items-center gap-4 pt-6 border-t border-ink/10">
          {artikel.author_avatar ? (
            <div className="w-12 h-12 rounded-full relative overflow-hidden border border-gold/40 shrink-0">
              <Image
                src={artikel.author_avatar}
                alt={artikel.penulis || 'Tim Redaksi'}
                fill
                className="object-cover"
                sizes="48px"
              />
            </div>
          ) : (
            <div className="w-12 h-12 rounded-full bg-dark-ink text-gold-soft flex items-center justify-center font-heading font-bold text-lg shrink-0">
              {artikel.penulis?.charAt(0) || 'T'}
            </div>
          )}
          <div className="flex flex-col">
            <span className="text-ink font-heading font-semibold tracking-wide text-base">
              {artikel.penulis || 'Tim Redaksi'}
            </span>
            <span className="text-gold-deep text-[13px] md:text-sm uppercase tracking-[0.12em] font-bold">
              {artikel.author_role || 'Editor Utama'}
            </span>
          </div>
        </div>
      </header>

      {/* Wide Hero Cover Image (preserved max-w-[1400px] scale & proportion) */}
      <div className="w-full max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 mb-10 md:mb-14">
        <div className="w-full h-[44vh] sm:h-[54vh] md:h-[68vh] relative overflow-hidden rounded-2xl md:rounded-3xl border border-ink/10 shadow-[0_20px_50px_-18px_rgba(9,18,41,0.16)] bg-muted">
          <Image
            src={artikel.image}
            alt={artikel.judul}
            fill
            priority
            loading="eager"
            fetchPriority="high"
            data-curtain-hero={`/artikel/${artikel.id}`}
            className="object-cover"
            sizes="(max-width: 1400px) 100vw, 1400px"
          />
        </div>
      </div>

      {/* Focused Single Paper Reading Sheet ("1 Kertas Khusus") */}
      <div className="w-full max-w-4xl mx-auto px-4 sm:px-8 pb-16 md:pb-24">
        <div
          data-article-paper="true"
          className="bg-card-bg border border-ink/10 rounded-2xl md:rounded-3xl shadow-[0_14px_40px_-20px_rgba(9,18,41,0.08)] px-6 py-8 sm:px-10 sm:py-12 md:px-14 md:py-14"
        >
          <ArticleContent
            firstLetter={firstLetter}
            restOfFirstParagraph={restOfFirstParagraph}
            remainingParagraphs={remainingParagraphs}
            tags={artikel.tags || []}
          />
        </div>
      </div>
    </div>
  );
}
