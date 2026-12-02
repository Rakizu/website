-- Jalur 2 Backend: Profil Staf Studio CMS & Penegakan Alur Editorial Writer -> Publisher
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

-- Tabel profil staf Studio CMS (1-to-1 ke auth.users, zero mock user).
CREATE TABLE IF NOT EXISTS public.cms_staff_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE CHECK (char_length(username) >= 3),
  full_name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Tim Redaksi',
  cms_role TEXT NOT NULL CHECK (cms_role IN ('publisher', 'writer')),
  wa_number TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS cms_staff_profiles_role_active_idx
  ON public.cms_staff_profiles (cms_role, is_active);

DROP TRIGGER IF EXISTS trg_cms_staff_profiles_updated_at ON public.cms_staff_profiles;
CREATE TRIGGER trg_cms_staff_profiles_updated_at
  BEFORE UPDATE ON public.cms_staff_profiles
  FOR EACH ROW EXECUTE FUNCTION cms_internal.set_updated_at();

ALTER TABLE public.cms_staff_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.cms_staff_profiles FROM anon;
REVOKE ALL ON TABLE public.cms_staff_profiles FROM authenticated;
GRANT SELECT ON TABLE public.cms_staff_profiles TO authenticated;
GRANT ALL ON TABLE public.cms_staff_profiles TO service_role;

-- Hanya pemilik profil atau Publisher yang boleh membaca data profil staf CMS.
DROP POLICY IF EXISTS cms_staff_profiles_select_auth ON public.cms_staff_profiles;
CREATE POLICY cms_staff_profiles_select_auth
  ON public.cms_staff_profiles
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher'
  );

-- Penegakan alur editorial pada cms_articles: writer hanya menyusun & menyunting Draft.
DROP POLICY IF EXISTS cms_articles_insert_cms ON public.cms_articles;
CREATE POLICY cms_articles_insert_cms
  ON public.cms_articles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher'
    OR (
      (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'writer'
      AND status = 'Draft'
    )
  );

DROP POLICY IF EXISTS cms_articles_update_cms ON public.cms_articles;
CREATE POLICY cms_articles_update_cms
  ON public.cms_articles
  FOR UPDATE
  TO authenticated
  USING (
    (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher'
    OR (
      (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'writer'
      AND status = 'Draft'
    )
  )
  WITH CHECK (
    (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher'
    OR (
      (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'writer'
      AND status = 'Draft'
    )
  );

DROP POLICY IF EXISTS cms_articles_delete_cms ON public.cms_articles;
CREATE POLICY cms_articles_delete_cms
  ON public.cms_articles
  FOR DELETE
  TO authenticated
  USING (
    (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'publisher'
    OR (
      (select auth.jwt() -> 'app_metadata' ->> 'cms_role') = 'writer'
      AND status = 'Draft'
    )
  );

-- Backfill idempoten dari auth.users untuk akun publisher/writer yang sudah terdaftar.
INSERT INTO public.cms_staff_profiles (
  user_id,
  username,
  full_name,
  title,
  cms_role,
  wa_number,
  is_active
)
SELECT
  u.id,
  coalesce(
    nullif(
      regexp_replace(
        lower(split_part(coalesce(u.email, u.id::text), '@', 1)),
        '[^a-z0-9_.-]+',
        '-',
        'g'
      ),
      ''
    ),
    'staf'
  ) || '_' || substr(u.id::text, 1, 4) AS username,
  CASE
    WHEN (u.raw_app_meta_data ->> 'cms_role') = 'publisher' THEN 'Administrator Utama'
    ELSE 'Tim Redaksi'
  END AS full_name,
  CASE
    WHEN (u.raw_app_meta_data ->> 'cms_role') = 'publisher' THEN 'Publisher & Admin Web'
    ELSE 'Penulis Berita'
  END AS title,
  u.raw_app_meta_data ->> 'cms_role' AS cms_role,
  coalesce(sp.wa_number, '') AS wa_number,
  true AS is_active
FROM auth.users u
LEFT JOIN public.spmb_committee_profiles sp ON sp.user_id = u.id
WHERE (u.raw_app_meta_data ->> 'cms_role') IN ('publisher', 'writer')
ON CONFLICT (user_id) DO NOTHING;
