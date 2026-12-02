-- Jalur 2 Backend: Skema Supabase CMS Website & Registri Media Cloudinary
-- Referensi kontrak: web/CMS_CLOUDINARY_CANONICAL_CONTRACT.md

CREATE SCHEMA IF NOT EXISTS cms_internal;
REVOKE ALL ON SCHEMA cms_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA cms_internal TO service_role;

CREATE OR REPLACE FUNCTION cms_internal.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

-- 1. Pengaturan Singleton Website ('sekolah', 'target_lulusan', 'visi_misi', 'kurikulum', 'spmb_config', 'kontak')
CREATE TABLE IF NOT EXISTS public.cms_site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_site_settings_updated_by_idx
  ON public.cms_site_settings (updated_by);

-- 2. Artikel & Berita Sekolah
CREATE TABLE IF NOT EXISTS public.cms_articles (
  id TEXT PRIMARY KEY,
  judul TEXT NOT NULL,
  kategori TEXT NOT NULL DEFAULT 'Edukasi',
  tanggal TEXT NOT NULL DEFAULT '',
  excerpt TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  penulis TEXT NOT NULL DEFAULT 'Tim Redaksi',
  author_role TEXT NOT NULL DEFAULT 'Editor Utama',
  author_avatar TEXT NOT NULL DEFAULT '',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'Published' CHECK (status IN ('Published', 'Draft')),
  waktu_baca TEXT NOT NULL DEFAULT '3 Menit Baca',
  sort_order INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_articles_published_order_idx
  ON public.cms_articles (sort_order ASC, published_at DESC)
  WHERE status = 'Published';

CREATE INDEX IF NOT EXISTS cms_articles_created_by_idx
  ON public.cms_articles (created_by);

-- 3. Tenaga Pendidik (Guru)
CREATE TABLE IF NOT EXISTS public.cms_teachers (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  mapel TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_teachers_sort_idx
  ON public.cms_teachers (sort_order ASC, created_at ASC);

-- 4. Fasilitas Sekolah
CREATE TABLE IF NOT EXISTS public.cms_facilities (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  deskripsi TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_facilities_sort_idx
  ON public.cms_facilities (sort_order ASC, created_at ASC);

-- 5. Program Ekstrakurikuler (Akademik & Non-Akademik)
CREATE TABLE IF NOT EXISTS public.cms_extracurriculars (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  deskripsi TEXT NOT NULL DEFAULT '',
  kategori TEXT NOT NULL CHECK (kategori IN ('Akademik', 'Non-Akademik')),
  main_image TEXT NOT NULL DEFAULT '',
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_extracurriculars_cat_sort_idx
  ON public.cms_extracurriculars (kategori, sort_order ASC, created_at ASC);

-- 6. Prestasi Siswa (Hall of Fame)
CREATE TABLE IF NOT EXISTS public.cms_achievements (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  judul TEXT NOT NULL,
  tingkat TEXT NOT NULL DEFAULT 'Sekolah',
  tahun TEXT NOT NULL DEFAULT '',
  kutipan TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_achievements_sort_idx
  ON public.cms_achievements (sort_order ASC, tahun DESC);

-- 7. Testimoni & Data Alumni
CREATE TABLE IF NOT EXISTS public.cms_alumni (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  tahun_lulus TEXT NOT NULL DEFAULT '',
  tujuan TEXT NOT NULL DEFAULT '',
  testimoni TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_alumni_sort_idx
  ON public.cms_alumni (sort_order ASC, created_at ASC);

-- 8. Registri Teraudit Aset Media Cloudinary
CREATE TABLE IF NOT EXISTS public.cms_media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id TEXT NOT NULL UNIQUE,
  secure_url TEXT NOT NULL,
  folder TEXT NOT NULL,
  domain TEXT NOT NULL CHECK (
    domain IN (
      'artikel-cover',
      'artikel-inline',
      'artikel-avatar',
      'guru',
      'fasilitas',
      'ekskul',
      'prestasi',
      'alumni',
      'identitas',
      'konten',
      'umum'
    )
  ),
  entity_slug TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '',
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  width INTEGER,
  height INTEGER,
  sha256_hash TEXT NOT NULL,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_media_assets_domain_sha_idx
  ON public.cms_media_assets (domain, sha256_hash);

CREATE INDEX IF NOT EXISTS cms_media_assets_uploaded_by_idx
  ON public.cms_media_assets (uploaded_by);

-- Triggers updated_at otomatis
DROP TRIGGER IF EXISTS trg_cms_site_settings_updated_at ON public.cms_site_settings;
CREATE TRIGGER trg_cms_site_settings_updated_at
  BEFORE UPDATE ON public.cms_site_settings
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_articles_updated_at ON public.cms_articles;
CREATE TRIGGER trg_cms_articles_updated_at
  BEFORE UPDATE ON public.cms_articles
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_teachers_updated_at ON public.cms_teachers;
CREATE TRIGGER trg_cms_teachers_updated_at
  BEFORE UPDATE ON public.cms_teachers
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_facilities_updated_at ON public.cms_facilities;
CREATE TRIGGER trg_cms_facilities_updated_at
  BEFORE UPDATE ON public.cms_facilities
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_extracurriculars_updated_at ON public.cms_extracurriculars;
CREATE TRIGGER trg_cms_extracurriculars_updated_at
  BEFORE UPDATE ON public.cms_extracurriculars
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_achievements_updated_at ON public.cms_achievements;
CREATE TRIGGER trg_cms_achievements_updated_at
  BEFORE UPDATE ON public.cms_achievements
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_cms_alumni_updated_at ON public.cms_alumni;
CREATE TRIGGER trg_cms_alumni_updated_at
  BEFORE UPDATE ON public.cms_alumni
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

-- Wajib aktifkan RLS pada seluruh tabel CMS
ALTER TABLE public.cms_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_extracurriculars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_alumni ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cms_media_assets ENABLE ROW LEVEL SECURITY;

-- Least-privilege table grants
REVOKE ALL ON TABLE public.cms_media_assets FROM anon;

GRANT SELECT ON TABLE public.cms_site_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_site_settings TO authenticated;
GRANT ALL ON TABLE public.cms_site_settings TO service_role;

GRANT SELECT ON TABLE public.cms_articles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_articles TO authenticated;
GRANT ALL ON TABLE public.cms_articles TO service_role;

GRANT SELECT ON TABLE public.cms_teachers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_teachers TO authenticated;
GRANT ALL ON TABLE public.cms_teachers TO service_role;

GRANT SELECT ON TABLE public.cms_facilities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_facilities TO authenticated;
GRANT ALL ON TABLE public.cms_facilities TO service_role;

GRANT SELECT ON TABLE public.cms_extracurriculars TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_extracurriculars TO authenticated;
GRANT ALL ON TABLE public.cms_extracurriculars TO service_role;

GRANT SELECT ON TABLE public.cms_achievements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_achievements TO authenticated;
GRANT ALL ON TABLE public.cms_achievements TO service_role;

GRANT SELECT ON TABLE public.cms_alumni TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.cms_alumni TO authenticated;
GRANT ALL ON TABLE public.cms_alumni TO service_role;

GRANT SELECT, INSERT, DELETE ON TABLE public.cms_media_assets TO authenticated;
GRANT ALL ON TABLE public.cms_media_assets TO service_role;

-- Policy RLS: membaca hanya app_metadata.cms_role (dilarang user_metadata)
DROP POLICY IF EXISTS cms_settings_select_public ON public.cms_site_settings;
CREATE POLICY cms_settings_select_public
  ON public.cms_site_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_settings_write_publisher ON public.cms_site_settings;
CREATE POLICY cms_settings_write_publisher
  ON public.cms_site_settings
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_articles_select_anon ON public.cms_articles;
CREATE POLICY cms_articles_select_anon
  ON public.cms_articles
  FOR SELECT
  TO anon
  USING (status = 'Published');

DROP POLICY IF EXISTS cms_articles_select_auth ON public.cms_articles;
CREATE POLICY cms_articles_select_auth
  ON public.cms_articles
  FOR SELECT
  TO authenticated
  USING (
    status = 'Published'
    OR (select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer')
  );

DROP POLICY IF EXISTS cms_articles_insert_cms ON public.cms_articles;
CREATE POLICY cms_articles_insert_cms
  ON public.cms_articles
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer'));

DROP POLICY IF EXISTS cms_articles_update_cms ON public.cms_articles;
CREATE POLICY cms_articles_update_cms
  ON public.cms_articles
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer'))
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer'));

DROP POLICY IF EXISTS cms_articles_delete_cms ON public.cms_articles;
CREATE POLICY cms_articles_delete_cms
  ON public.cms_articles
  FOR DELETE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer'));

DROP POLICY IF EXISTS cms_teachers_select_public ON public.cms_teachers;
CREATE POLICY cms_teachers_select_public
  ON public.cms_teachers
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_teachers_write_publisher ON public.cms_teachers;
CREATE POLICY cms_teachers_write_publisher
  ON public.cms_teachers
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_facilities_select_public ON public.cms_facilities;
CREATE POLICY cms_facilities_select_public
  ON public.cms_facilities
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_facilities_write_publisher ON public.cms_facilities;
CREATE POLICY cms_facilities_write_publisher
  ON public.cms_facilities
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_extracurriculars_select_public ON public.cms_extracurriculars;
CREATE POLICY cms_extracurriculars_select_public
  ON public.cms_extracurriculars
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_extracurriculars_write_publisher ON public.cms_extracurriculars;
CREATE POLICY cms_extracurriculars_write_publisher
  ON public.cms_extracurriculars
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_achievements_select_public ON public.cms_achievements;
CREATE POLICY cms_achievements_select_public
  ON public.cms_achievements
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_achievements_write_publisher ON public.cms_achievements;
CREATE POLICY cms_achievements_write_publisher
  ON public.cms_achievements
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_alumni_select_public ON public.cms_alumni;
CREATE POLICY cms_alumni_select_public
  ON public.cms_alumni
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS cms_alumni_write_publisher ON public.cms_alumni;
CREATE POLICY cms_alumni_write_publisher
  ON public.cms_alumni
  FOR ALL
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');

DROP POLICY IF EXISTS cms_media_select_cms ON public.cms_media_assets;
CREATE POLICY cms_media_select_cms
  ON public.cms_media_assets
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer'));

DROP POLICY IF EXISTS cms_media_insert_cms ON public.cms_media_assets;
CREATE POLICY cms_media_insert_cms
  ON public.cms_media_assets
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.jwt() -> 'app_metadata' ->> 'cms_role') IN ('publisher', 'writer')
    AND ((select auth.uid()) = uploaded_by OR uploaded_by IS NULL)
  );

DROP POLICY IF EXISTS cms_media_delete_publisher ON public.cms_media_assets;
CREATE POLICY cms_media_delete_publisher
  ON public.cms_media_assets
  FOR DELETE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher');
