import React from 'react';
import { listCmsArticles } from '@/lib/cms/repository';
import { ArticleReaderShell } from '@/components/artikel/ArticleReaderShell';

export const revalidate = 60;

export default async function ArtikelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const publishedArticles = await listCmsArticles({ publishedOnly: true });
  const summaries = publishedArticles.map((a) => ({
    id: a.id,
    judul: a.judul,
    kategori: a.kategori,
    tanggal: a.tanggal,
    excerpt: a.excerpt,
    image: a.image,
  }));

  return (
    <ArticleReaderShell articles={summaries}>
      {children}
    </ArticleReaderShell>
  );
}
