-- Seed idempoten untuk section_copy dan footer_config pada public.cms_site_settings
-- Menjaga nilai yang sudah disunting operator via ON CONFLICT (key) DO NOTHING.

INSERT INTO public.cms_site_settings (key, value)
VALUES
  (
    'section_copy',
    '{
      "guru": {
        "eyebrow": "Para Pendidik",
        "judul": "Di Balik Setiap Perjalanan Hebat."
      },
      "fasilitas": {
        "judul": "Ruang Tumbuh.",
        "deskripsi": "Fasilitas modern yang disiapkan untuk menunjang kegiatan belajar siswa."
      },
      "ekskulAkademik": {
        "eyebrow": "Minat & Bakat",
        "judul": "Ekskul Akademik"
      },
      "ekskulNonAkademik": {
        "eyebrow": "PENGEMBANGAN KARAKTER & BAKAT",
        "watermark": "EKSTRAKURIKULER",
        "buttonLabel": "Lihat Kegiatan",
        "gallerySubtitle": "Galeri kegiatan dan dokumentasi siswa"
      },
      "prestasi": {
        "coverTitle": "Hall of Fame",
        "arabicTitle": "كتاب الشرف",
        "subtitle": "Kitab Kehormatan",
        "closingQuote": "Setiap prestasi lahir dari latihan yang tekun.",
        "closingSubtitle": "Teruslah Berkarya"
      },
      "artikel": {
        "judul": "Cerita & Kabar Terbaru.",
        "ctaLabel": "Lihat Semua Artikel"
      }
    }'::jsonb
  ),
  (
    'footer_config',
    '{
      "bigHeadline": "Mari Melangkah",
      "taglineSuffix": "",
      "whatsapp": "",
      "instagramUrl": "",
      "youtubeUrl": "",
      "facebookUrl": "",
      "tiktokUrl": "",
      "copyrightText": ""
    }'::jsonb
  )
ON CONFLICT (key) DO NOTHING;
