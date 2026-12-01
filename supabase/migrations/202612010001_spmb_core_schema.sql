-- Skema inti SPMB lintas tahun untuk Supabase Postgres + Private Storage.
-- Dirancang idempotent agar aman dijalankan ulang di Supabase SQL Editor.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'extensions') THEN
    CREATE SCHEMA extensions;
  END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS spmb_internal;

REVOKE ALL ON SCHEMA spmb_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA spmb_internal TO service_role;

CREATE OR REPLACE FUNCTION spmb_internal.clean_text(p_val TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.btrim(coalesce(p_val, ''));
$$;

CREATE OR REPLACE FUNCTION spmb_internal.nullif_blank(p_val TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT nullif(pg_catalog.btrim(coalesce(p_val, '')), '');
$$;

CREATE OR REPLACE FUNCTION spmb_internal.normalize_id_phone(p_val TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_digits TEXT := pg_catalog.regexp_replace(coalesce(p_val, ''), '[^0-9]', '', 'g');
BEGIN
  IF v_digits LIKE '628%' AND pg_catalog.length(v_digits) >= 10 THEN
    RETURN '0' || pg_catalog.substr(v_digits, 3);
  END IF;
  RETURN v_digits;
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.parse_date_safe(p_val TEXT)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean TEXT := pg_catalog.btrim(coalesce(p_val, ''));
BEGIN
  IF v_clean !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RETURN NULL;
  END IF;
  RETURN v_clean::date;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.parse_smallint_safe(p_val TEXT)
RETURNS SMALLINT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean TEXT := pg_catalog.btrim(coalesce(p_val, ''));
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;
  RETURN v_clean::smallint;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.parse_numeric_safe(p_val TEXT)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_clean TEXT := pg_catalog.replace(pg_catalog.btrim(coalesce(p_val, '')), ',', '.');
BEGIN
  IF v_clean = '' THEN
    RETURN NULL;
  END IF;
  RETURN v_clean::numeric;
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

-- Trigger pengunci kepatuhan audit: log tidak pernah boleh diubah atau dihapus.
CREATE OR REPLACE FUNCTION spmb_internal.prevent_audit_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'spmb_audit_logs bersifat immutable (hanya append)';
END;
$$;

CREATE TABLE IF NOT EXISTS public.spmb_academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  prefix_year TEXT NOT NULL,
  label TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('active', 'upcoming', 'archived')),
  schema_version INTEGER NOT NULL DEFAULT 1,
  school_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  closed_at TIMESTAMPTZ,
  archive_exported_at TIMESTAMPTZ,
  archive_drive_url TEXT NOT NULL DEFAULT '',
  storage_pruned_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Menjamin kolom arsip tetap tersedia jika tabel sudah dibuat dari revisi awal
ALTER TABLE public.spmb_academic_years
  ADD COLUMN IF NOT EXISTS schema_version INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS archive_exported_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archive_drive_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS storage_pruned_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS spmb_academic_years_single_active_uidx
  ON public.spmb_academic_years (status)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.spmb_admission_waves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  quota_max INTEGER NOT NULL DEFAULT 100 CHECK (quota_max >= 0),
  status TEXT NOT NULL DEFAULT 'BUKA' CHECK (status IN ('BUKA', 'TUTUP', 'PENUH')),
  notes TEXT NOT NULL DEFAULT '',
  sort_order SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT spmb_admission_waves_year_code_uniq UNIQUE (academic_year_id, code),
  CONSTRAINT spmb_admission_waves_dates_chk CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS spmb_admission_waves_academic_year_id_idx
  ON public.spmb_admission_waves (academic_year_id);

CREATE TABLE IF NOT EXISTS public.spmb_year_counters (
  academic_year_id UUID PRIMARY KEY REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  last_seq INTEGER NOT NULL DEFAULT 0 CHECK (last_seq >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.spmb_committee_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Panitia SPMB',
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'PELAYANAN', 'BENDAHARA')),
  wa_number TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.spmb_ref_schools (
  npsn TEXT PRIMARY KEY,
  school_name TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'SD' CHECK (level IN ('SD', 'MI', 'PKBM', 'LAINNYA')),
  school_status TEXT NOT NULL DEFAULT 'Negeri' CHECK (school_status IN ('Negeri', 'Swasta')),
  address TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  regency TEXT NOT NULL DEFAULT '',
  province TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spmb_ref_schools_name_lower_idx
  ON public.spmb_ref_schools (lower(school_name) text_pattern_ops);

CREATE INDEX IF NOT EXISTS spmb_ref_schools_name_trgm_idx
  ON public.spmb_ref_schools USING gin (school_name extensions.gin_trgm_ops);

CREATE TABLE IF NOT EXISTS public.spmb_registrants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  wave_id UUID NOT NULL REFERENCES public.spmb_admission_waves(id) ON DELETE RESTRICT,
  registration_no TEXT NOT NULL,
  sequence_no INTEGER NOT NULL CHECK (sequence_no > 0),
  idempotency_key UUID NOT NULL UNIQUE,
  qr_verify_token TEXT NOT NULL UNIQUE,
  registration_status TEXT NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI'
    CHECK (registration_status IN ('MENUNGGU_VERIFIKASI', 'PERLU_REVISI', 'TERVERIFIKASI', 'DITERIMA', 'DITOLAK', 'MENGUNDURKAN_DIRI')),
  payment_status TEXT NOT NULL DEFAULT 'MENUNGGU_PEMBAYARAN'
    CHECK (payment_status IN ('MENUNGGU_PEMBAYARAN', 'BAYAR_TUNAI_BELUM_LUNAS', 'MENUNGGU_VERIFIKASI_BAYAR', 'LUNAS', 'DITOLAK')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Bagian A: Identitas siswa (hanya field kritis yang wajib saat daftar awal)
  full_name TEXT NOT NULL,
  nickname TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL CHECK (gender IN ('Laki-laki', 'Perempuan')),
  nisn TEXT NOT NULL DEFAULT '',
  student_nik TEXT NOT NULL DEFAULT '',
  family_card_no TEXT NOT NULL DEFAULT '',
  birth_cert_no TEXT NOT NULL DEFAULT '',
  birth_place TEXT NOT NULL,
  birth_date DATE NOT NULL,
  religion TEXT NOT NULL DEFAULT 'Islam',
  child_order SMALLINT,
  siblings_count SMALLINT,
  family_status TEXT NOT NULL DEFAULT 'Anak Kandung',
  address_street TEXT NOT NULL DEFAULT '',
  address_rt TEXT NOT NULL DEFAULT '',
  address_rw TEXT NOT NULL DEFAULT '',
  address_village TEXT NOT NULL DEFAULT '',
  address_district TEXT NOT NULL DEFAULT '',
  address_regency TEXT NOT NULL DEFAULT '',
  address_province TEXT NOT NULL DEFAULT '',
  postal_code TEXT NOT NULL DEFAULT '',
  coord_lat NUMERIC(10, 7),
  coord_lng NUMERIC(10, 7),
  living_with TEXT NOT NULL DEFAULT 'Orang Tua',
  transport_mode TEXT NOT NULL DEFAULT '',
  parent_wa_phone TEXT NOT NULL,
  applicant_email TEXT NOT NULL DEFAULT '',
  social_aid_info TEXT NOT NULL DEFAULT 'Tidak Ada',

  -- Bagian B: Sekolah asal
  prev_school_name TEXT NOT NULL DEFAULT '',
  prev_school_status TEXT NOT NULL DEFAULT '',
  prev_school_npsn TEXT NOT NULL DEFAULT '',
  prev_school_address TEXT NOT NULL DEFAULT '',
  prev_school_level TEXT NOT NULL DEFAULT 'SD',
  graduation_year TEXT NOT NULL DEFAULT '2027',
  diploma_serial_no TEXT NOT NULL DEFAULT '',

  -- Bagian C: Kesehatan, periodik, dan tahfidz
  height_cm NUMERIC(5, 1),
  weight_kg NUMERIC(5, 1),
  head_circumference_cm NUMERIC(5, 1),
  blood_type TEXT NOT NULL DEFAULT 'Tidak Tahu',
  home_distance_km NUMERIC(6, 2),
  medical_history TEXT NOT NULL DEFAULT 'Tidak Ada',
  allergies TEXT NOT NULL DEFAULT 'Tidak Ada',
  special_needs TEXT NOT NULL DEFAULT 'Tidak Ada',
  assistive_devices TEXT NOT NULL DEFAULT 'Tidak Ada',
  routine_therapy TEXT NOT NULL DEFAULT 'Tidak Ada',
  homeroom_notes TEXT NOT NULL DEFAULT '',
  hafalan_juz NUMERIC(4, 1) DEFAULT 0,
  hafalan_details TEXT NOT NULL DEFAULT '',
  quran_reading_level TEXT NOT NULL DEFAULT 'Lancar',

  -- Bagian D: Orang tua dan wali
  father_name TEXT NOT NULL DEFAULT '',
  father_nik TEXT NOT NULL DEFAULT '',
  father_birth_place TEXT NOT NULL DEFAULT '',
  father_birth_date DATE,
  father_education TEXT NOT NULL DEFAULT '',
  father_occupation TEXT NOT NULL DEFAULT '',
  father_income TEXT NOT NULL DEFAULT '',
  father_phone TEXT NOT NULL DEFAULT '',
  father_status TEXT NOT NULL DEFAULT 'Masih Hidup',
  mother_name TEXT NOT NULL DEFAULT '',
  mother_nik TEXT NOT NULL DEFAULT '',
  mother_birth_place TEXT NOT NULL DEFAULT '',
  mother_birth_date DATE,
  mother_education TEXT NOT NULL DEFAULT '',
  mother_occupation TEXT NOT NULL DEFAULT '',
  mother_income TEXT NOT NULL DEFAULT '',
  mother_phone TEXT NOT NULL DEFAULT '',
  mother_status TEXT NOT NULL DEFAULT 'Masih Hidup',
  has_guardian BOOLEAN NOT NULL DEFAULT false,
  guardian_name TEXT NOT NULL DEFAULT '',
  guardian_relation TEXT NOT NULL DEFAULT '',
  guardian_occupation TEXT NOT NULL DEFAULT '',
  guardian_phone TEXT NOT NULL DEFAULT '',

  -- Bagian F & penunjuk berkas privat (tanpa kolom Base64)
  declaration_agreed BOOLEAN NOT NULL DEFAULT true,
  declaration_place TEXT NOT NULL DEFAULT '',
  declaration_date DATE NOT NULL DEFAULT CURRENT_DATE,
  ttd_ortu_object_path TEXT NOT NULL DEFAULT '',
  ttd_siswa_object_path TEXT NOT NULL DEFAULT '',
  ttd_verifikator_object_path TEXT NOT NULL DEFAULT '',
  storage_folder_prefix TEXT NOT NULL DEFAULT '',
  pdf_formulir_object_path TEXT NOT NULL DEFAULT '',
  verifier_name TEXT NOT NULL DEFAULT '',
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  committee_notes TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT spmb_registrants_year_reg_no_uniq UNIQUE (academic_year_id, registration_no),
  CONSTRAINT spmb_registrants_year_seq_uniq UNIQUE (academic_year_id, sequence_no)
);

-- NIK hanya unik per tahun ajaran agar pendaftar lama tetap dapat mendaftar pada tahun ajaran lain.
CREATE UNIQUE INDEX IF NOT EXISTS spmb_registrants_year_nik_uidx
  ON public.spmb_registrants (academic_year_id, student_nik)
  WHERE student_nik <> '';

CREATE INDEX IF NOT EXISTS spmb_registrants_academic_year_id_idx
  ON public.spmb_registrants (academic_year_id);

CREATE INDEX IF NOT EXISTS spmb_registrants_wave_id_idx
  ON public.spmb_registrants (wave_id);

CREATE INDEX IF NOT EXISTS spmb_registrants_verified_by_idx
  ON public.spmb_registrants (verified_by);

CREATE INDEX IF NOT EXISTS spmb_registrants_year_status_created_idx
  ON public.spmb_registrants (academic_year_id, registration_status, created_at DESC);

CREATE INDEX IF NOT EXISTS spmb_registrants_reg_no_idx
  ON public.spmb_registrants (registration_no);

CREATE TABLE IF NOT EXISTS public.spmb_registrant_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  registrant_id UUID NOT NULL REFERENCES public.spmb_registrants(id) ON DELETE CASCADE,
  doc_key TEXT NOT NULL CHECK (doc_key IN ('PAS_FOTO_3X4', 'AKTA_KELAHIRAN', 'KARTU_KELUARGA', 'KTP_ORTU_WALI', 'SKL_IJAZAH', 'SERTIFIKAT_PRESTASI')),
  standard_code TEXT NOT NULL CHECK (standard_code IN ('01_PAS_FOTO_3X4', '02_AKTA_KELAHIRAN', '03_KARTU_KELUARGA', '04_KTP_ORTU_WALI', '05_SKL_IJAZAH', '06_SERTIFIKAT_PRESTASI')),
  file_status TEXT NOT NULL DEFAULT 'BELUM_UNGGAH' CHECK (file_status IN ('BELUM_UNGGAH', 'MENYUSUL', 'TERUNGGAH', 'REVISI_DITERIMA')),
  revision_status TEXT NOT NULL DEFAULT 'BELUM_ADA' CHECK (revision_status IN ('BELUM_ADA', 'MENUNGGU_CEK', 'VALID', 'PERLU_UNGGAH_ULANG')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase' CHECK (storage_provider IN ('supabase', 'gdrive_archive')),
  storage_bucket TEXT NOT NULL DEFAULT 'spmb-private',
  object_path TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  sha256_hash TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  notes TEXT NOT NULL DEFAULT '',
  uploaded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT spmb_registrant_files_reg_doc_uniq UNIQUE (registrant_id, doc_key)
);

CREATE INDEX IF NOT EXISTS spmb_registrant_files_academic_year_id_idx
  ON public.spmb_registrant_files (academic_year_id);

CREATE INDEX IF NOT EXISTS spmb_registrant_files_registrant_id_idx
  ON public.spmb_registrant_files (registrant_id);

CREATE TABLE IF NOT EXISTS public.spmb_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  registrant_id UUID NOT NULL UNIQUE REFERENCES public.spmb_registrants(id) ON DELETE CASCADE,
  method TEXT NOT NULL CHECK (method IN ('TRANSFER_BANK', 'BAYAR_TUNAI_SEKOLAH')),
  amount_rp BIGINT NOT NULL DEFAULT 0 CHECK (amount_rp >= 0),
  sender_bank TEXT NOT NULL DEFAULT '',
  sender_name TEXT NOT NULL DEFAULT '',
  payment_date DATE,
  cash_payment_note TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'MENUNGGU_VERIFIKASI'
    CHECK (verification_status IN ('MENUNGGU_VERIFIKASI', 'BAYAR_TUNAI_BELUM_LUNAS', 'TERVERIFIKASI_LUNAS', 'DITOLAK')),
  storage_provider TEXT NOT NULL DEFAULT 'supabase' CHECK (storage_provider IN ('supabase', 'gdrive_archive')),
  storage_bucket TEXT NOT NULL DEFAULT 'spmb-private',
  object_path TEXT NOT NULL DEFAULT '',
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
  sha256_hash TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_by_name TEXT NOT NULL DEFAULT '',
  treasurer_notes TEXT NOT NULL DEFAULT '',
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS spmb_payments_year_transfer_sha256_uidx
  ON public.spmb_payments (academic_year_id, sha256_hash)
  WHERE method = 'TRANSFER_BANK' AND sha256_hash <> '';

CREATE INDEX IF NOT EXISTS spmb_payments_academic_year_id_idx
  ON public.spmb_payments (academic_year_id);

CREATE INDEX IF NOT EXISTS spmb_payments_registrant_id_idx
  ON public.spmb_payments (registrant_id);

CREATE INDEX IF NOT EXISTS spmb_payments_verified_by_idx
  ON public.spmb_payments (verified_by);

CREATE TABLE IF NOT EXISTS public.spmb_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID REFERENCES public.spmb_academic_years(id) ON DELETE RESTRICT,
  registrant_id UUID REFERENCES public.spmb_registrants(id) ON DELETE RESTRICT,
  correlation_id UUID NOT NULL DEFAULT gen_random_uuid(),
  actor_type TEXT NOT NULL CHECK (actor_type IN ('parent', 'committee', 'system')),
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  old_state JSONB,
  new_state JSONB,
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS spmb_audit_logs_academic_year_id_idx
  ON public.spmb_audit_logs (academic_year_id);

CREATE INDEX IF NOT EXISTS spmb_audit_logs_registrant_id_idx
  ON public.spmb_audit_logs (registrant_id);

CREATE INDEX IF NOT EXISTS spmb_audit_logs_year_created_idx
  ON public.spmb_audit_logs (academic_year_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_spmb_academic_years_updated_at ON public.spmb_academic_years;
CREATE TRIGGER trg_spmb_academic_years_updated_at
  BEFORE UPDATE ON public.spmb_academic_years
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_admission_waves_updated_at ON public.spmb_admission_waves;
CREATE TRIGGER trg_spmb_admission_waves_updated_at
  BEFORE UPDATE ON public.spmb_admission_waves
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_committee_profiles_updated_at ON public.spmb_committee_profiles;
CREATE TRIGGER trg_spmb_committee_profiles_updated_at
  BEFORE UPDATE ON public.spmb_committee_profiles
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_registrants_updated_at ON public.spmb_registrants;
CREATE TRIGGER trg_spmb_registrants_updated_at
  BEFORE UPDATE ON public.spmb_registrants
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_registrant_files_updated_at ON public.spmb_registrant_files;
CREATE TRIGGER trg_spmb_registrant_files_updated_at
  BEFORE UPDATE ON public.spmb_registrant_files
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_payments_updated_at ON public.spmb_payments;
CREATE TRIGGER trg_spmb_payments_updated_at
  BEFORE UPDATE ON public.spmb_payments
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.set_updated_at();

DROP TRIGGER IF EXISTS trg_spmb_audit_no_update_delete ON public.spmb_audit_logs;
CREATE TRIGGER trg_spmb_audit_no_update_delete
  BEFORE UPDATE OR DELETE ON public.spmb_audit_logs
  FOR EACH ROW EXECUTE FUNCTION spmb_internal.prevent_audit_mutation();

-- Logika transaksi atomik di schema privat; dipanggil via wrapper public khusus service_role
CREATE OR REPLACE FUNCTION spmb_internal.create_registration_tx(p_payload JSONB, p_ip_hash TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_idempotency_key UUID;
  v_existing public.spmb_registrants%ROWTYPE;
  v_year public.spmb_academic_years%ROWTYPE;
  v_wave public.spmb_admission_waves%ROWTYPE;
  v_wave_count INTEGER;
  v_seq INTEGER;
  v_reg_no TEXT;
  v_qr_token TEXT;
  v_folder_prefix TEXT;

  v_siswa JSONB := coalesce(p_payload->'siswa', '{}'::jsonb);
  v_sek JSONB := coalesce(p_payload->'sekolahAsal', '{}'::jsonb);
  v_kes JSONB := coalesce(p_payload->'kesehatan', '{}'::jsonb);
  v_ayah JSONB := coalesce(p_payload->'ayah', '{}'::jsonb);
  v_ibu JSONB := coalesce(p_payload->'ibu', '{}'::jsonb);
  v_wali JSONB := coalesce(p_payload->'wali', '{}'::jsonb);
  v_bayar JSONB := coalesce(p_payload->'pembayaran', '{}'::jsonb);
  v_pernyataan JSONB := coalesce(p_payload->'pernyataan', '{}'::jsonb);

  v_wave_input TEXT;
  v_full_name TEXT;
  v_gender_raw TEXT;
  v_gender TEXT;
  v_birth_place TEXT;
  v_birth_date DATE;
  v_wa_clean TEXT;
  v_nik TEXT;
  v_pay_method TEXT;
  v_cash_note TEXT;
  v_allow_cash BOOLEAN;
  v_pay_status TEXT;
  v_pay_verif_status TEXT;
  v_amount_rp BIGINT;
  v_agreed BOOLEAN;
  v_special_needs TEXT;
  v_slug_name TEXT;
  v_reg_id UUID;
BEGIN
  BEGIN
    v_idempotency_key := (p_payload->>'idempotency_key')::uuid;
  EXCEPTION
    WHEN OTHERS THEN
      RAISE EXCEPTION 'IDEMPOTENCY_KEY_TIDAK_VALID';
  END;

  IF v_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'IDEMPOTENCY_KEY_WAJIB';
  END IF;

  SELECT r.*
    INTO v_existing
    FROM public.spmb_registrants r
   WHERE r.idempotency_key = v_idempotency_key
   LIMIT 1;

  IF FOUND THEN
    SELECT y.code INTO v_reg_no FROM public.spmb_academic_years y WHERE y.id = v_existing.academic_year_id;
    RETURN pg_catalog.jsonb_build_object(
      'ok', true,
      'created_new', false,
      'registrant_id', v_existing.id,
      'academic_year_id', v_existing.academic_year_id,
      'academic_year_code', coalesce(v_reg_no, ''),
      'registration_no', v_existing.registration_no,
      'qr_verify_token', v_existing.qr_verify_token,
      'registration_status', v_existing.registration_status,
      'payment_status', v_existing.payment_status,
      'storage_folder_prefix', v_existing.storage_folder_prefix
    );
  END IF;

  SELECT y.*
    INTO v_year
    FROM public.spmb_academic_years y
   WHERE y.status = 'active'
   LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'TAHUN_AJARAN_AKTIF_TIDAK_DITEMUKAN';
  END IF;

  v_wave_input := spmb_internal.clean_text(p_payload->>'wave_code');
  IF v_wave_input = '' THEN
    RAISE EXCEPTION 'GELOMBANG_WAJIB_DIPILIH';
  END IF;

  -- Kunci baris gelombang sebelum counters agar urutan lock konsisten bebas deadlock
  SELECT w.*
    INTO v_wave
    FROM public.spmb_admission_waves w
   WHERE w.academic_year_id = v_year.id
     AND (pg_catalog.upper(w.code) = pg_catalog.upper(v_wave_input) OR pg_catalog.lower(w.name) = pg_catalog.lower(v_wave_input))
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND OR v_wave.status <> 'BUKA' THEN
    RAISE EXCEPTION 'GELOMBANG_TIDAK_AKTIF_ATAU_DITUTUP';
  END IF;

  IF v_wave.quota_max > 0 THEN
    SELECT pg_catalog.count(*)::integer
      INTO v_wave_count
      FROM public.spmb_registrants r
     WHERE r.wave_id = v_wave.id
       AND r.registration_status NOT IN ('DITOLAK', 'MENGUNDURKAN_DIRI');

    IF v_wave_count >= v_wave.quota_max THEN
      RAISE EXCEPTION 'KUOTA_GELOMBANG_PENUH';
    END IF;
  END IF;

  v_full_name := spmb_internal.clean_text(v_siswa->>'namaLengkap');
  IF pg_catalog.length(v_full_name) < 2 THEN
    RAISE EXCEPTION 'NAMA_LENGKAP_ANAK_WAJIB';
  END IF;

  v_gender_raw := pg_catalog.upper(spmb_internal.clean_text(v_siswa->>'jenisKelamin'));
  IF v_gender_raw IN ('L', 'LAKI-LAKI', 'LAKI LAKI') THEN
    v_gender := 'Laki-laki';
  ELSIF v_gender_raw IN ('P', 'PEREMPUAN') THEN
    v_gender := 'Perempuan';
  ELSE
    RAISE EXCEPTION 'JENIS_KELAMIN_WAJIB';
  END IF;

  v_birth_place := spmb_internal.clean_text(v_siswa->>'tempatLahir');
  IF pg_catalog.length(v_birth_place) < 2 THEN
    RAISE EXCEPTION 'TEMPAT_LAHIR_ANAK_WAJIB';
  END IF;

  v_birth_date := spmb_internal.parse_date_safe(v_siswa->>'tanggalLahir');
  IF v_birth_date IS NULL THEN
    RAISE EXCEPTION 'TANGGAL_LAHIR_ANAK_WAJIB';
  END IF;

  v_wa_clean := spmb_internal.normalize_id_phone(
    coalesce(
      spmb_internal.nullif_blank(v_siswa->>'noHpWa'),
      spmb_internal.nullif_blank(v_ayah->>'noHp'),
      spmb_internal.nullif_blank(v_ibu->>'noHp'),
      spmb_internal.nullif_blank(v_wali->>'noHp'),
      ''
    )
  );
  IF pg_catalog.length(v_wa_clean) < 8 THEN
    RAISE EXCEPTION 'NOMOR_WA_AKTIF_WAJIB';
  END IF;

  v_nik := pg_catalog.regexp_replace(spmb_internal.clean_text(v_siswa->>'nik'), '[^0-9]', '', 'g');
  IF v_nik <> '' AND EXISTS (
    SELECT 1
      FROM public.spmb_registrants r
     WHERE r.academic_year_id = v_year.id
       AND r.student_nik = v_nik
  ) THEN
    RAISE EXCEPTION 'NIK_SUDAH_TERDAFTAR_TAHUN_INI';
  END IF;

  v_agreed := coalesce((v_pernyataan->>'agreed')::boolean, false);
  IF NOT v_agreed THEN
    RAISE EXCEPTION 'PERNYATAAN_WAJIB_DISETUJUI';
  END IF;

  v_pay_method := pg_catalog.upper(spmb_internal.clean_text(coalesce(v_bayar->>'metode', 'TRANSFER_BANK')));
  IF v_pay_method NOT IN ('TRANSFER_BANK', 'BAYAR_TUNAI_SEKOLAH') THEN
    RAISE EXCEPTION 'METODE_PEMBAYARAN_TIDAK_VALID';
  END IF;

  v_allow_cash := coalesce((v_year.school_settings->>'izinkan_bayar_tunai_sekolah')::boolean, true);
  v_cash_note := spmb_internal.clean_text(v_bayar->>'keteranganTunai');
  IF v_pay_method = 'BAYAR_TUNAI_SEKOLAH' THEN
    IF NOT v_allow_cash THEN
      RAISE EXCEPTION 'OPSI_BAYAR_TUNAI_DINONAKTIFKAN';
    END IF;
    IF pg_catalog.length(v_cash_note) < 5 THEN
      RAISE EXCEPTION 'KETERANGAN_BAYAR_TUNAI_WAJIB';
    END IF;
    v_pay_status := 'BAYAR_TUNAI_BELUM_LUNAS';
    v_pay_verif_status := 'BAYAR_TUNAI_BELUM_LUNAS';
  ELSE
    v_pay_status := 'MENUNGGU_PEMBAYARAN';
    v_pay_verif_status := 'MENUNGGU_VERIFIKASI';
  END IF;

  v_amount_rp := greatest(
    coalesce(
      spmb_internal.parse_numeric_safe(v_bayar->>'nominalRp')::bigint,
      spmb_internal.parse_numeric_safe(v_year.school_settings->>'nominal_pendaftaran')::bigint,
      0
    ),
    0
  );

  INSERT INTO public.spmb_year_counters (academic_year_id, last_seq)
  VALUES (v_year.id, 1)
  ON CONFLICT (academic_year_id)
  DO UPDATE SET last_seq = public.spmb_year_counters.last_seq + 1, updated_at = pg_catalog.now()
  RETURNING last_seq INTO v_seq;

  v_reg_no := v_year.prefix_year || '/SPMB/' || CASE
    WHEN v_seq < 10000 THEN pg_catalog.lpad(v_seq::text, 4, '0')
    ELSE v_seq::text
  END;

  v_qr_token := pg_catalog.replace(pg_catalog.gen_random_uuid()::text, '-', '');
  v_slug_name := pg_catalog.btrim(pg_catalog.regexp_replace(pg_catalog.upper(v_full_name), '[^A-Z0-9]+', '_', 'g'), '_');
  IF v_slug_name = '' THEN
    v_slug_name := 'PENDAFTAR';
  END IF;
  v_folder_prefix := replace(v_year.code, '/', '-') || '/' || replace(v_reg_no, '/', '_') || '__' || pg_catalog.substr(v_slug_name, 1, 48);

  v_special_needs := CASE
    WHEN pg_catalog.jsonb_typeof(v_kes->'kebutuhanKhusus') = 'array' THEN
      coalesce(
        nullif(
          (SELECT pg_catalog.string_agg(elem, ', ') FROM pg_catalog.jsonb_array_elements_text(v_kes->'kebutuhanKhusus') AS elem),
          ''
        ),
        'Tidak Ada'
      )
    ELSE
      coalesce(spmb_internal.nullif_blank(v_kes->>'kebutuhanKhusus'), 'Tidak Ada')
  END;

  INSERT INTO public.spmb_registrants (
    academic_year_id, wave_id, registration_no, sequence_no, idempotency_key, qr_verify_token,
    registration_status, payment_status,
    full_name, nickname, gender, nisn, student_nik, family_card_no, birth_cert_no,
    birth_place, birth_date, religion, child_order, siblings_count, family_status,
    address_street, address_rt, address_rw, address_village, address_district,
    address_regency, address_province, postal_code, coord_lat, coord_lng,
    living_with, transport_mode, parent_wa_phone, applicant_email, social_aid_info,
    prev_school_name, prev_school_status, prev_school_npsn, prev_school_address,
    prev_school_level, graduation_year, diploma_serial_no,
    height_cm, weight_kg, head_circumference_cm, blood_type, home_distance_km,
    medical_history, allergies, special_needs, assistive_devices, routine_therapy,
    homeroom_notes, hafalan_juz, hafalan_details, quran_reading_level,
    father_name, father_nik, father_birth_place, father_birth_date, father_education,
    father_occupation, father_income, father_phone, father_status,
    mother_name, mother_nik, mother_birth_place, mother_birth_date, mother_education,
    mother_occupation, mother_income, mother_phone, mother_status,
    has_guardian, guardian_name, guardian_relation, guardian_occupation, guardian_phone,
    declaration_agreed, declaration_place, storage_folder_prefix
  ) VALUES (
    v_year.id, v_wave.id, v_reg_no, v_seq, v_idempotency_key, v_qr_token,
    'MENUNGGU_VERIFIKASI', v_pay_status,
    v_full_name,
    spmb_internal.clean_text(v_siswa->>'namaPanggilan'),
    v_gender,
    spmb_internal.clean_text(v_siswa->>'nisn'),
    v_nik,
    spmb_internal.clean_text(v_siswa->>'noKk'),
    spmb_internal.clean_text(v_siswa->>'noAktaLahir'),
    v_birth_place,
    v_birth_date,
    coalesce(spmb_internal.nullif_blank(v_siswa->>'agama'), 'Islam'),
    spmb_internal.parse_smallint_safe(v_siswa->>'anakKe'),
    spmb_internal.parse_smallint_safe(v_siswa->>'jumlahSaudara'),
    coalesce(spmb_internal.nullif_blank(v_siswa->>'statusKeluarga'), 'Anak Kandung'),
    spmb_internal.clean_text(v_siswa->>'alamatJalan'),
    spmb_internal.clean_text(v_siswa->>'rt'),
    spmb_internal.clean_text(v_siswa->>'rw'),
    spmb_internal.clean_text(v_siswa->>'desaKelurahan'),
    spmb_internal.clean_text(v_siswa->>'kecamatan'),
    spmb_internal.clean_text(v_siswa->>'kabupaten'),
    spmb_internal.clean_text(v_siswa->>'provinsi'),
    spmb_internal.clean_text(v_siswa->>'kodePos'),
    spmb_internal.parse_numeric_safe(v_siswa->>'koordinatLat'),
    spmb_internal.parse_numeric_safe(v_siswa->>'koordinatLng'),
    coalesce(spmb_internal.nullif_blank(v_siswa->>'tinggalBersama'), 'Orang Tua'),
    spmb_internal.clean_text(v_siswa->>'modaTransportasi'),
    v_wa_clean,
    spmb_internal.clean_text(v_siswa->>'email'),
    coalesce(spmb_internal.nullif_blank(v_siswa->>'bantuanSosial'), 'Tidak Ada'),
    spmb_internal.clean_text(v_sek->>'nama'),
    spmb_internal.clean_text(v_sek->>'status'),
    spmb_internal.clean_text(v_sek->>'npsn'),
    spmb_internal.clean_text(v_sek->>'alamat'),
    coalesce(spmb_internal.nullif_blank(v_sek->>'jenjang'), 'SD'),
    spmb_internal.clean_text(v_sek->>'tahunLulus'),
    spmb_internal.clean_text(v_sek->>'noSeriIjazah'),
    spmb_internal.parse_numeric_safe(v_kes->>'tinggiBadan'),
    spmb_internal.parse_numeric_safe(v_kes->>'beratBadan'),
    spmb_internal.parse_numeric_safe(v_kes->>'lingkarKepala'),
    coalesce(spmb_internal.nullif_blank(v_kes->>'golonganDarah'), 'Tidak Tahu'),
    spmb_internal.parse_numeric_safe(v_kes->>'jarakKm'),
    coalesce(spmb_internal.nullif_blank(v_kes->>'riwayatPenyakit'), 'Tidak Ada'),
    coalesce(spmb_internal.nullif_blank(v_kes->>'alergi'), 'Tidak Ada'),
    v_special_needs,
    coalesce(spmb_internal.nullif_blank(v_kes->>'alatBantu'), 'Tidak Ada'),
    coalesce(spmb_internal.nullif_blank(v_kes->>'terapiRutin'), 'Tidak Ada'),
    spmb_internal.clean_text(v_kes->>'catatanGuru'),
    coalesce(spmb_internal.parse_numeric_safe(v_kes->>'hafalanJuz'), 0),
    spmb_internal.clean_text(v_kes->>'rincianHafalan'),
    coalesce(spmb_internal.nullif_blank(v_kes->>'kemampuanBacaQuran'), 'Lancar'),
    spmb_internal.clean_text(v_ayah->>'nama'),
    spmb_internal.clean_text(v_ayah->>'nik'),
    spmb_internal.clean_text(v_ayah->>'tempatLahir'),
    spmb_internal.parse_date_safe(v_ayah->>'tanggalLahir'),
    spmb_internal.clean_text(v_ayah->>'pendidikan'),
    spmb_internal.clean_text(v_ayah->>'pekerjaan'),
    spmb_internal.clean_text(v_ayah->>'penghasilan'),
    spmb_internal.normalize_id_phone(v_ayah->>'noHp'),
    coalesce(spmb_internal.nullif_blank(v_ayah->>'status'), 'Masih Hidup'),
    spmb_internal.clean_text(v_ibu->>'nama'),
    spmb_internal.clean_text(v_ibu->>'nik'),
    spmb_internal.clean_text(v_ibu->>'tempatLahir'),
    spmb_internal.parse_date_safe(v_ibu->>'tanggalLahir'),
    spmb_internal.clean_text(v_ibu->>'pendidikan'),
    spmb_internal.clean_text(v_ibu->>'pekerjaan'),
    spmb_internal.clean_text(v_ibu->>'penghasilan'),
    spmb_internal.normalize_id_phone(v_ibu->>'noHp'),
    coalesce(spmb_internal.nullif_blank(v_ibu->>'status'), 'Masih Hidup'),
    (spmb_internal.clean_text(v_siswa->>'tinggalBersama') = 'Wali' OR spmb_internal.clean_text(v_wali->>'nama') <> ''),
    spmb_internal.clean_text(v_wali->>'nama'),
    spmb_internal.clean_text(v_wali->>'hubungan'),
    spmb_internal.clean_text(v_wali->>'pekerjaan'),
    spmb_internal.normalize_id_phone(v_wali->>'noHp'),
    true,
    coalesce(spmb_internal.nullif_blank(v_pernyataan->>'tempat'), spmb_internal.nullif_blank(v_year.school_settings->>'tempat_ttd'), ''),
    v_folder_prefix
  )
  RETURNING id INTO v_reg_id;

  INSERT INTO public.spmb_registrant_files (academic_year_id, registrant_id, doc_key, standard_code, file_status, revision_status)
  VALUES
    (v_year.id, v_reg_id, 'PAS_FOTO_3X4', '01_PAS_FOTO_3X4', 'BELUM_UNGGAH', 'BELUM_ADA'),
    (v_year.id, v_reg_id, 'AKTA_KELAHIRAN', '02_AKTA_KELAHIRAN', 'BELUM_UNGGAH', 'BELUM_ADA'),
    (v_year.id, v_reg_id, 'KARTU_KELUARGA', '03_KARTU_KELUARGA', 'BELUM_UNGGAH', 'BELUM_ADA'),
    (v_year.id, v_reg_id, 'KTP_ORTU_WALI', '04_KTP_ORTU_WALI', 'BELUM_UNGGAH', 'BELUM_ADA'),
    (v_year.id, v_reg_id, 'SKL_IJAZAH', '05_SKL_IJAZAH', 'MENYUSUL', 'BELUM_ADA'),
    (v_year.id, v_reg_id, 'SERTIFIKAT_PRESTASI', '06_SERTIFIKAT_PRESTASI', 'MENYUSUL', 'BELUM_ADA');

  INSERT INTO public.spmb_payments (
    academic_year_id, registrant_id, method, amount_rp, sender_bank, sender_name,
    payment_date, cash_payment_note, verification_status
  ) VALUES (
    v_year.id,
    v_reg_id,
    v_pay_method,
    v_amount_rp,
    CASE WHEN v_pay_method = 'TRANSFER_BANK' THEN spmb_internal.clean_text(v_bayar->>'bankPengirim') ELSE '' END,
    CASE WHEN v_pay_method = 'TRANSFER_BANK' THEN spmb_internal.clean_text(v_bayar->>'namaPengirim') ELSE '' END,
    spmb_internal.parse_date_safe(v_bayar->>'tanggalBayar'),
    CASE WHEN v_pay_method = 'BAYAR_TUNAI_SEKOLAH' THEN v_cash_note ELSE '' END,
    v_pay_verif_status
  );

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, new_state, ip_hash
  ) VALUES (
    v_year.id,
    v_reg_id,
    v_idempotency_key,
    'parent',
    v_reg_no,
    'REGISTRATION_CREATED',
    pg_catalog.jsonb_build_object(
      'registration_no', v_reg_no,
      'wave_code', v_wave.code,
      'payment_method', v_pay_method,
      'payment_status', v_pay_status
    ),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'created_new', true,
    'registrant_id', v_reg_id,
    'academic_year_id', v_year.id,
    'academic_year_code', v_year.code,
    'registration_no', v_reg_no,
    'qr_verify_token', v_qr_token,
    'registration_status', 'MENUNGGU_VERIFIKASI',
    'payment_status', v_pay_status,
    'storage_folder_prefix', v_folder_prefix
  );
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.record_file_upload_tx(
  p_registrant_id UUID,
  p_doc_key TEXT,
  p_object_path TEXT,
  p_file_name TEXT,
  p_mime_type TEXT,
  p_size_bytes BIGINT,
  p_sha256_hash TEXT,
  p_actor_type TEXT,
  p_actor_id TEXT,
  p_correlation_id UUID,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_file public.spmb_registrant_files%ROWTYPE;
  v_new_version INTEGER;
  v_new_status TEXT;
  v_action TEXT;
BEGIN
  SELECT f.*
    INTO v_file
    FROM public.spmb_registrant_files f
   WHERE f.registrant_id = p_registrant_id
     AND f.doc_key = p_doc_key
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'JENIS_BERKAS_TIDAK_DITEMUKAN';
  END IF;

  v_new_version := v_file.version + 1;
  v_new_status := CASE WHEN v_file.version = 0 THEN 'TERUNGGAH' ELSE 'REVISI_DITERIMA' END;
  v_action := CASE WHEN v_file.version = 0 THEN 'FILE_UPLOAD' ELSE 'FILE_REVISION' END;

  UPDATE public.spmb_registrant_files
     SET file_status = v_new_status,
         revision_status = 'MENUNGGU_CEK',
         storage_provider = 'supabase',
         storage_bucket = 'spmb-private',
         object_path = spmb_internal.clean_text(p_object_path),
         file_name = spmb_internal.clean_text(p_file_name),
         mime_type = spmb_internal.clean_text(p_mime_type),
         size_bytes = greatest(p_size_bytes, 0),
         sha256_hash = spmb_internal.clean_text(p_sha256_hash),
         version = v_new_version,
         uploaded_at = pg_catalog.now()
   WHERE id = v_file.id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_file.academic_year_id,
    p_registrant_id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    p_actor_type,
    p_actor_id,
    v_action,
    pg_catalog.jsonb_build_object(
      'doc_key', v_file.doc_key,
      'version', v_file.version,
      'object_path', v_file.object_path,
      'sha256_hash', v_file.sha256_hash
    ),
    pg_catalog.jsonb_build_object(
      'doc_key', v_file.doc_key,
      'version', v_new_version,
      'object_path', spmb_internal.clean_text(p_object_path),
      'sha256_hash', spmb_internal.clean_text(p_sha256_hash)
    ),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'doc_key', v_file.doc_key,
    'version', v_new_version,
    'file_status', v_new_status,
    'revision_status', 'MENUNGGU_CEK'
  );
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.record_payment_upload_tx(
  p_registrant_id UUID,
  p_sender_bank TEXT,
  p_sender_name TEXT,
  p_payment_date TEXT,
  p_amount_rp BIGINT,
  p_object_path TEXT,
  p_file_name TEXT,
  p_mime_type TEXT,
  p_size_bytes BIGINT,
  p_sha256_hash TEXT,
  p_actor_type TEXT,
  p_actor_id TEXT,
  p_correlation_id UUID,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_pay public.spmb_payments%ROWTYPE;
  v_hash TEXT := spmb_internal.clean_text(p_sha256_hash);
  v_new_version INTEGER;
BEGIN
  SELECT p.*
    INTO v_pay
    FROM public.spmb_payments p
   WHERE p.registrant_id = p_registrant_id
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'DATA_PEMBAYARAN_TIDAK_DITEMUKAN';
  END IF;

  IF v_hash = '' THEN
    RAISE EXCEPTION 'SHA256_BUKTI_TRANSFER_WAJIB';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.spmb_payments other
     WHERE other.academic_year_id = v_pay.academic_year_id
       AND other.method = 'TRANSFER_BANK'
       AND other.sha256_hash = v_hash
       AND other.registrant_id <> p_registrant_id
  ) THEN
    RAISE EXCEPTION 'BUKTI_TRANSFER_DUPLIKAT';
  END IF;

  v_new_version := v_pay.version + 1;

  UPDATE public.spmb_payments
     SET method = 'TRANSFER_BANK',
         amount_rp = CASE WHEN p_amount_rp > 0 THEN p_amount_rp ELSE v_pay.amount_rp END,
         sender_bank = coalesce(spmb_internal.nullif_blank(p_sender_bank), v_pay.sender_bank),
         sender_name = coalesce(spmb_internal.nullif_blank(p_sender_name), v_pay.sender_name),
         payment_date = coalesce(spmb_internal.parse_date_safe(p_payment_date), v_pay.payment_date, CURRENT_DATE),
         verification_status = 'MENUNGGU_VERIFIKASI',
         storage_provider = 'supabase',
         storage_bucket = 'spmb-private',
         object_path = spmb_internal.clean_text(p_object_path),
         file_name = spmb_internal.clean_text(p_file_name),
         mime_type = spmb_internal.clean_text(p_mime_type),
         size_bytes = greatest(p_size_bytes, 0),
         sha256_hash = v_hash,
         version = v_new_version
   WHERE id = v_pay.id;

  UPDATE public.spmb_registrants
     SET payment_status = 'MENUNGGU_VERIFIKASI_BAYAR'
   WHERE id = p_registrant_id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_pay.academic_year_id,
    p_registrant_id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    p_actor_type,
    p_actor_id,
    'PAYMENT_PROOF_UPLOADED',
    pg_catalog.jsonb_build_object(
      'method', v_pay.method,
      'verification_status', v_pay.verification_status,
      'version', v_pay.version,
      'sha256_hash', v_pay.sha256_hash
    ),
    pg_catalog.jsonb_build_object(
      'method', 'TRANSFER_BANK',
      'verification_status', 'MENUNGGU_VERIFIKASI',
      'version', v_new_version,
      'object_path', spmb_internal.clean_text(p_object_path),
      'sha256_hash', v_hash
    ),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'version', v_new_version,
    'payment_status', 'MENUNGGU_VERIFIKASI_BAYAR',
    'verification_status', 'MENUNGGU_VERIFIKASI'
  );
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.switch_payment_method_tx(
  p_registrant_id UUID,
  p_method TEXT,
  p_cash_note TEXT DEFAULT '',
  p_sender_bank TEXT DEFAULT '',
  p_sender_name TEXT DEFAULT '',
  p_actor_type TEXT DEFAULT 'parent',
  p_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_pay public.spmb_payments%ROWTYPE;
  v_year public.spmb_academic_years%ROWTYPE;
  v_method TEXT := pg_catalog.upper(spmb_internal.clean_text(p_method));
  v_note TEXT := spmb_internal.clean_text(p_cash_note);
  v_allow_cash BOOLEAN;
  v_pay_status TEXT;
  v_verif_status TEXT;
BEGIN
  IF v_method NOT IN ('TRANSFER_BANK', 'BAYAR_TUNAI_SEKOLAH') THEN
    RAISE EXCEPTION 'METODE_PEMBAYARAN_TIDAK_VALID';
  END IF;

  SELECT p.* INTO v_pay FROM public.spmb_payments p WHERE p.registrant_id = p_registrant_id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'DATA_PEMBAYARAN_TIDAK_DITEMUKAN';
  END IF;

  IF v_pay.verification_status = 'TERVERIFIKASI_LUNAS' THEN
    RAISE EXCEPTION 'PEMBAYARAN_SUDAH_LUNAS';
  END IF;

  SELECT y.* INTO v_year FROM public.spmb_academic_years y WHERE y.id = v_pay.academic_year_id;
  v_allow_cash := coalesce((v_year.school_settings->>'izinkan_bayar_tunai_sekolah')::boolean, true);

  IF v_method = 'BAYAR_TUNAI_SEKOLAH' THEN
    IF NOT v_allow_cash THEN
      RAISE EXCEPTION 'OPSI_BAYAR_TUNAI_DINONAKTIFKAN';
    END IF;
    IF pg_catalog.length(v_note) < 5 THEN
      RAISE EXCEPTION 'KETERANGAN_BAYAR_TUNAI_WAJIB';
    END IF;
    v_pay_status := 'BAYAR_TUNAI_BELUM_LUNAS';
    v_verif_status := 'BAYAR_TUNAI_BELUM_LUNAS';
  ELSE
    v_pay_status := CASE WHEN v_pay.object_path <> '' THEN 'MENUNGGU_VERIFIKASI_BAYAR' ELSE 'MENUNGGU_PEMBAYARAN' END;
    v_verif_status := 'MENUNGGU_VERIFIKASI';
  END IF;

  UPDATE public.spmb_payments
     SET method = v_method,
         cash_payment_note = CASE WHEN v_method = 'BAYAR_TUNAI_SEKOLAH' THEN v_note ELSE '' END,
         sender_bank = CASE WHEN v_method = 'TRANSFER_BANK' THEN coalesce(spmb_internal.nullif_blank(p_sender_bank), v_pay.sender_bank) ELSE '' END,
         sender_name = CASE WHEN v_method = 'TRANSFER_BANK' THEN coalesce(spmb_internal.nullif_blank(p_sender_name), v_pay.sender_name) ELSE '' END,
         verification_status = v_verif_status
   WHERE id = v_pay.id;

  UPDATE public.spmb_registrants
     SET payment_status = v_pay_status
   WHERE id = p_registrant_id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_pay.academic_year_id,
    p_registrant_id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    p_actor_type,
    p_actor_id,
    'PAYMENT_METHOD_CHANGED',
    pg_catalog.jsonb_build_object('method', v_pay.method, 'verification_status', v_pay.verification_status, 'cash_payment_note', v_pay.cash_payment_note),
    pg_catalog.jsonb_build_object('method', v_method, 'verification_status', v_verif_status, 'cash_payment_note', CASE WHEN v_method = 'BAYAR_TUNAI_SEKOLAH' THEN v_note ELSE '' END),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'method', v_method, 'payment_status', v_pay_status, 'verification_status', v_verif_status);
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.committee_verify_registrant_tx(
  p_registrant_id UUID,
  p_new_status TEXT,
  p_committee_notes TEXT DEFAULT '',
  p_verifier_user_id UUID DEFAULT NULL,
  p_verifier_name TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_reg public.spmb_registrants%ROWTYPE;
  v_status TEXT := pg_catalog.upper(spmb_internal.clean_text(p_new_status));
BEGIN
  IF v_status NOT IN ('MENUNGGU_VERIFIKASI', 'PERLU_REVISI', 'TERVERIFIKASI', 'DITERIMA', 'DITOLAK', 'MENGUNDURKAN_DIRI') THEN
    RAISE EXCEPTION 'STATUS_PENDAFTARAN_TIDAK_VALID';
  END IF;

  SELECT r.* INTO v_reg FROM public.spmb_registrants r WHERE r.id = p_registrant_id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PENDAFTAR_TIDAK_DITEMUKAN';
  END IF;

  UPDATE public.spmb_registrants
     SET registration_status = v_status,
         committee_notes = spmb_internal.clean_text(p_committee_notes),
         verified_by = coalesce(p_verifier_user_id, v_reg.verified_by),
         verifier_name = coalesce(spmb_internal.nullif_blank(p_verifier_name), v_reg.verifier_name),
         verified_at = pg_catalog.now()
   WHERE id = v_reg.id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_reg.academic_year_id,
    v_reg.id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    'committee',
    coalesce(spmb_internal.nullif_blank(p_verifier_name), p_verifier_user_id::text, 'PANITIA'),
    'COMMITTEE_STATUS_UPDATED',
    pg_catalog.jsonb_build_object('registration_status', v_reg.registration_status, 'committee_notes', v_reg.committee_notes),
    pg_catalog.jsonb_build_object('registration_status', v_status, 'committee_notes', spmb_internal.clean_text(p_committee_notes)),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'registration_no', v_reg.registration_no, 'registration_status', v_status);
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.committee_verify_file_tx(
  p_registrant_id UUID,
  p_doc_key TEXT,
  p_revision_status TEXT,
  p_notes TEXT DEFAULT '',
  p_verifier_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_file public.spmb_registrant_files%ROWTYPE;
  v_rev TEXT := pg_catalog.upper(spmb_internal.clean_text(p_revision_status));
BEGIN
  IF v_rev NOT IN ('BELUM_ADA', 'MENUNGGU_CEK', 'VALID', 'PERLU_UNGGAH_ULANG') THEN
    RAISE EXCEPTION 'STATUS_REVISI_TIDAK_VALID';
  END IF;

  SELECT f.* INTO v_file FROM public.spmb_registrant_files f WHERE f.registrant_id = p_registrant_id AND f.doc_key = p_doc_key LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BERKAS_TIDAK_DITEMUKAN';
  END IF;

  UPDATE public.spmb_registrant_files
     SET revision_status = v_rev,
         notes = spmb_internal.clean_text(p_notes)
   WHERE id = v_file.id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_file.academic_year_id,
    p_registrant_id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    'committee',
    coalesce(spmb_internal.nullif_blank(p_verifier_actor_id), 'PANITIA'),
    'FILE_VERIFICATION_UPDATED',
    pg_catalog.jsonb_build_object('doc_key', v_file.doc_key, 'revision_status', v_file.revision_status, 'notes', v_file.notes),
    pg_catalog.jsonb_build_object('doc_key', v_file.doc_key, 'revision_status', v_rev, 'notes', spmb_internal.clean_text(p_notes)),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'doc_key', v_file.doc_key, 'revision_status', v_rev);
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.committee_verify_payment_tx(
  p_registrant_id UUID,
  p_verification_status TEXT,
  p_amount_rp BIGINT DEFAULT NULL,
  p_treasurer_notes TEXT DEFAULT '',
  p_verifier_user_id UUID DEFAULT NULL,
  p_verifier_name TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_pay public.spmb_payments%ROWTYPE;
  v_verif TEXT := pg_catalog.upper(spmb_internal.clean_text(p_verification_status));
  v_reg_pay_status TEXT;
BEGIN
  IF v_verif NOT IN ('MENUNGGU_VERIFIKASI', 'BAYAR_TUNAI_BELUM_LUNAS', 'TERVERIFIKASI_LUNAS', 'DITOLAK') THEN
    RAISE EXCEPTION 'STATUS_VERIFIKASI_BAYAR_TIDAK_VALID';
  END IF;

  SELECT p.* INTO v_pay FROM public.spmb_payments p WHERE p.registrant_id = p_registrant_id LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'DATA_PEMBAYARAN_TIDAK_DITEMUKAN';
  END IF;

  v_reg_pay_status := CASE v_verif
    WHEN 'TERVERIFIKASI_LUNAS' THEN 'LUNAS'
    WHEN 'BAYAR_TUNAI_BELUM_LUNAS' THEN 'BAYAR_TUNAI_BELUM_LUNAS'
    WHEN 'DITOLAK' THEN 'DITOLAK'
    ELSE 'MENUNGGU_VERIFIKASI_BAYAR'
  END;

  UPDATE public.spmb_payments
     SET verification_status = v_verif,
         amount_rp = CASE WHEN p_amount_rp IS NOT NULL AND p_amount_rp >= 0 THEN p_amount_rp ELSE v_pay.amount_rp END,
         treasurer_notes = spmb_internal.clean_text(p_treasurer_notes),
         verified_by = coalesce(p_verifier_user_id, v_pay.verified_by),
         verified_by_name = coalesce(spmb_internal.nullif_blank(p_verifier_name), v_pay.verified_by_name),
         verified_at = pg_catalog.now()
   WHERE id = v_pay.id;

  UPDATE public.spmb_registrants
     SET payment_status = v_reg_pay_status
   WHERE id = p_registrant_id;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_pay.academic_year_id,
    p_registrant_id,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    'committee',
    coalesce(spmb_internal.nullif_blank(p_verifier_name), p_verifier_user_id::text, 'BENDAHARA'),
    'PAYMENT_VERIFIED',
    pg_catalog.jsonb_build_object('verification_status', v_pay.verification_status, 'amount_rp', v_pay.amount_rp, 'treasurer_notes', v_pay.treasurer_notes),
    pg_catalog.jsonb_build_object('verification_status', v_verif, 'payment_status', v_reg_pay_status, 'amount_rp', CASE WHEN p_amount_rp IS NOT NULL AND p_amount_rp >= 0 THEN p_amount_rp ELSE v_pay.amount_rp END, 'treasurer_notes', spmb_internal.clean_text(p_treasurer_notes)),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object('ok', true, 'verification_status', v_verif, 'payment_status', v_reg_pay_status);
END;
$$;

CREATE OR REPLACE FUNCTION spmb_internal.rollover_academic_year_tx(
  p_new_code TEXT,
  p_new_prefix_year TEXT,
  p_new_label TEXT,
  p_waves JSONB DEFAULT NULL,
  p_admin_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_old_year public.spmb_academic_years%ROWTYPE;
  v_new_year_id UUID;
  v_code TEXT := spmb_internal.clean_text(p_new_code);
  v_prefix TEXT := spmb_internal.clean_text(p_new_prefix_year);
  v_label TEXT := spmb_internal.clean_text(p_new_label);
BEGIN
  IF v_code !~ '^\d{4}/\d{4}$' OR v_prefix !~ '^\d{4}$' OR pg_catalog.length(v_label) < 4 THEN
    RAISE EXCEPTION 'FORMAT_TAHUN_AJARAN_TIDAK_VALID';
  END IF;

  IF EXISTS (SELECT 1 FROM public.spmb_academic_years y WHERE y.code = v_code) THEN
    RAISE EXCEPTION 'TAHUN_AJARAN_SUDAH_ADA';
  END IF;

  SELECT y.* INTO v_old_year FROM public.spmb_academic_years y WHERE y.status = 'active' LIMIT 1 FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TAHUN_AJARAN_AKTIF_TIDAK_DITEMUKAN';
  END IF;

  -- Arsipkan tahun lama lebih dahulu agar unique index single-active tetap terpenuhi
  UPDATE public.spmb_admission_waves
     SET status = 'TUTUP'
   WHERE academic_year_id = v_old_year.id
     AND status = 'BUKA';

  UPDATE public.spmb_academic_years
     SET status = 'archived',
         closed_at = pg_catalog.now()
   WHERE id = v_old_year.id;

  INSERT INTO public.spmb_academic_years (code, prefix_year, label, status, schema_version, school_settings)
  VALUES (v_code, v_prefix, v_label, 'active', v_old_year.schema_version, v_old_year.school_settings)
  RETURNING id INTO v_new_year_id;

  INSERT INTO public.spmb_year_counters (academic_year_id, last_seq)
  VALUES (v_new_year_id, 0);

  IF p_waves IS NOT NULL AND pg_catalog.jsonb_typeof(p_waves) = 'array' AND pg_catalog.jsonb_array_length(p_waves) > 0 THEN
    INSERT INTO public.spmb_admission_waves (academic_year_id, code, name, start_date, end_date, quota_max, status, notes, sort_order)
    SELECT
      v_new_year_id,
      pg_catalog.upper(spmb_internal.clean_text(w->>'code')),
      spmb_internal.clean_text(w->>'name'),
      (w->>'start_date')::date,
      (w->>'end_date')::date,
      greatest(coalesce((w->>'quota_max')::integer, 100), 0),
      coalesce(spmb_internal.nullif_blank(pg_catalog.upper(w->>'status')), 'BUKA'),
      spmb_internal.clean_text(w->>'notes'),
      coalesce((w->>'sort_order')::smallint, 1)
    FROM pg_catalog.jsonb_array_elements(p_waves) AS w;
  END IF;

  INSERT INTO public.spmb_audit_logs (
    academic_year_id, registrant_id, correlation_id, actor_type, actor_id, action, old_state, new_state, ip_hash
  ) VALUES (
    v_new_year_id,
    NULL,
    coalesce(p_correlation_id, pg_catalog.gen_random_uuid()),
    'committee',
    coalesce(spmb_internal.nullif_blank(p_admin_actor_id), 'ADMIN'),
    'ACADEMIC_YEAR_ROLLOVER',
    pg_catalog.jsonb_build_object('archived_year_id', v_old_year.id, 'archived_year_code', v_old_year.code),
    pg_catalog.jsonb_build_object('active_year_id', v_new_year_id, 'active_year_code', v_code, 'prefix_year', v_prefix),
    coalesce(p_ip_hash, '')
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'archived_year_code', v_old_year.code,
    'active_year_id', v_new_year_id,
    'active_year_code', v_code
  );
END;
$$;

-- Wrapper PostgREST di public (SECURITY INVOKER, hanya untuk service_role) agar bebas error PGRST106
CREATE OR REPLACE FUNCTION public.spmb_rpc_create_registration(p_payload JSONB, p_ip_hash TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.create_registration_tx(p_payload, p_ip_hash);
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_record_file_upload(
  p_registrant_id UUID,
  p_doc_key TEXT,
  p_object_path TEXT,
  p_file_name TEXT,
  p_mime_type TEXT,
  p_size_bytes BIGINT,
  p_sha256_hash TEXT,
  p_actor_type TEXT,
  p_actor_id TEXT,
  p_correlation_id UUID,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.record_file_upload_tx(
    p_registrant_id, p_doc_key, p_object_path, p_file_name, p_mime_type,
    p_size_bytes, p_sha256_hash, p_actor_type, p_actor_id, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_record_payment_upload(
  p_registrant_id UUID,
  p_sender_bank TEXT,
  p_sender_name TEXT,
  p_payment_date TEXT,
  p_amount_rp BIGINT,
  p_object_path TEXT,
  p_file_name TEXT,
  p_mime_type TEXT,
  p_size_bytes BIGINT,
  p_sha256_hash TEXT,
  p_actor_type TEXT,
  p_actor_id TEXT,
  p_correlation_id UUID,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.record_payment_upload_tx(
    p_registrant_id, p_sender_bank, p_sender_name, p_payment_date, p_amount_rp,
    p_object_path, p_file_name, p_mime_type, p_size_bytes, p_sha256_hash,
    p_actor_type, p_actor_id, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_switch_payment_method(
  p_registrant_id UUID,
  p_method TEXT,
  p_cash_note TEXT DEFAULT '',
  p_sender_bank TEXT DEFAULT '',
  p_sender_name TEXT DEFAULT '',
  p_actor_type TEXT DEFAULT 'parent',
  p_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.switch_payment_method_tx(
    p_registrant_id, p_method, p_cash_note, p_sender_bank, p_sender_name,
    p_actor_type, p_actor_id, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_committee_verify_registrant(
  p_registrant_id UUID,
  p_new_status TEXT,
  p_committee_notes TEXT DEFAULT '',
  p_verifier_user_id UUID DEFAULT NULL,
  p_verifier_name TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.committee_verify_registrant_tx(
    p_registrant_id, p_new_status, p_committee_notes,
    p_verifier_user_id, p_verifier_name, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_committee_verify_file(
  p_registrant_id UUID,
  p_doc_key TEXT,
  p_revision_status TEXT,
  p_notes TEXT DEFAULT '',
  p_verifier_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.committee_verify_file_tx(
    p_registrant_id, p_doc_key, p_revision_status, p_notes,
    p_verifier_actor_id, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_committee_verify_payment(
  p_registrant_id UUID,
  p_verification_status TEXT,
  p_amount_rp BIGINT DEFAULT NULL,
  p_treasurer_notes TEXT DEFAULT '',
  p_verifier_user_id UUID DEFAULT NULL,
  p_verifier_name TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.committee_verify_payment_tx(
    p_registrant_id, p_verification_status, p_amount_rp, p_treasurer_notes,
    p_verifier_user_id, p_verifier_name, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_rollover_academic_year(
  p_new_code TEXT,
  p_new_prefix_year TEXT,
  p_new_label TEXT,
  p_waves JSONB DEFAULT NULL,
  p_admin_actor_id TEXT DEFAULT '',
  p_correlation_id UUID DEFAULT NULL,
  p_ip_hash TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;
  RETURN spmb_internal.rollover_academic_year_tx(
    p_new_code, p_new_prefix_year, p_new_label, p_waves,
    p_admin_actor_id, p_correlation_id, p_ip_hash
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.spmb_rpc_waves_summary(p_academic_year_id UUID DEFAULT NULL)
RETURNS TABLE (
  wave_id UUID,
  academic_year_id UUID,
  code TEXT,
  name TEXT,
  start_date DATE,
  end_date DATE,
  quota_max INTEGER,
  used_count INTEGER,
  remaining_quota INTEGER,
  status TEXT,
  notes TEXT,
  sort_order SMALLINT
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_year_id UUID := p_academic_year_id;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF v_year_id IS NULL THEN
    SELECT y.id INTO v_year_id FROM public.spmb_academic_years y WHERE y.status = 'active' LIMIT 1;
  END IF;

  RETURN QUERY
  SELECT
    w.id,
    w.academic_year_id,
    w.code,
    w.name,
    w.start_date,
    w.end_date,
    w.quota_max,
    coalesce(c.cnt, 0)::integer AS used_count,
    CASE
      WHEN w.quota_max <= 0 THEN -1
      ELSE greatest(w.quota_max - coalesce(c.cnt, 0)::integer, 0)
    END AS remaining_quota,
    w.status,
    w.notes,
    w.sort_order
  FROM public.spmb_admission_waves w
  LEFT JOIN (
    SELECT r.wave_id, pg_catalog.count(*)::integer AS cnt
      FROM public.spmb_registrants r
     WHERE r.registration_status NOT IN ('DITOLAK', 'MENGUNDURKAN_DIRI')
     GROUP BY r.wave_id
  ) c ON c.wave_id = w.id
  WHERE w.academic_year_id = v_year_id
  ORDER BY w.sort_order ASC, w.start_date ASC;
END;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA spmb_internal FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA spmb_internal TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_create_registration(JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_create_registration(JSONB, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_record_file_upload(UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_record_file_upload(UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_record_payment_upload(UUID, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_record_payment_upload(UUID, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_switch_payment_method(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_switch_payment_method(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_committee_verify_registrant(UUID, TEXT, TEXT, UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_committee_verify_registrant(UUID, TEXT, TEXT, UUID, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_committee_verify_file(UUID, TEXT, TEXT, TEXT, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_committee_verify_file(UUID, TEXT, TEXT, TEXT, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_committee_verify_payment(UUID, TEXT, BIGINT, TEXT, UUID, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_committee_verify_payment(UUID, TEXT, BIGINT, TEXT, UUID, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_rollover_academic_year(TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_rollover_academic_year(TEXT, TEXT, TEXT, JSONB, TEXT, UUID, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.spmb_rpc_waves_summary(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spmb_rpc_waves_summary(UUID) TO service_role;

-- RLS wajib aktif pada semua tabel schema public
ALTER TABLE public.spmb_academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_admission_waves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_year_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_committee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_ref_schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_registrants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_registrant_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spmb_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.spmb_year_counters FROM anon;
REVOKE ALL ON TABLE public.spmb_committee_profiles FROM anon;
REVOKE ALL ON TABLE public.spmb_registrants FROM anon;
REVOKE ALL ON TABLE public.spmb_registrant_files FROM anon;
REVOKE ALL ON TABLE public.spmb_payments FROM anon;
REVOKE ALL ON TABLE public.spmb_audit_logs FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.spmb_audit_logs FROM PUBLIC, anon, authenticated, service_role;

-- Eksplisit hak akses Data API (least privilege, dikawal RLS per baris)
GRANT SELECT ON TABLE public.spmb_academic_years TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.spmb_academic_years TO authenticated;
GRANT ALL ON TABLE public.spmb_academic_years TO service_role;

GRANT SELECT ON TABLE public.spmb_admission_waves TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.spmb_admission_waves TO authenticated;
GRANT ALL ON TABLE public.spmb_admission_waves TO service_role;

GRANT SELECT ON TABLE public.spmb_ref_schools TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.spmb_ref_schools TO authenticated;
GRANT ALL ON TABLE public.spmb_ref_schools TO service_role;

GRANT SELECT ON TABLE public.spmb_year_counters TO authenticated;
GRANT ALL ON TABLE public.spmb_year_counters TO service_role;

GRANT SELECT, INSERT, UPDATE ON TABLE public.spmb_committee_profiles TO authenticated;
GRANT ALL ON TABLE public.spmb_committee_profiles TO service_role;

GRANT SELECT, UPDATE ON TABLE public.spmb_registrants TO authenticated;
GRANT ALL ON TABLE public.spmb_registrants TO service_role;

GRANT SELECT, UPDATE ON TABLE public.spmb_registrant_files TO authenticated;
GRANT ALL ON TABLE public.spmb_registrant_files TO service_role;

GRANT SELECT, UPDATE ON TABLE public.spmb_payments TO authenticated;
GRANT ALL ON TABLE public.spmb_payments TO service_role;

GRANT SELECT ON TABLE public.spmb_audit_logs TO authenticated;
GRANT SELECT, INSERT ON TABLE public.spmb_audit_logs TO service_role;

DROP POLICY IF EXISTS spmb_years_select_anon ON public.spmb_academic_years;
CREATE POLICY spmb_years_select_anon
  ON public.spmb_academic_years
  FOR SELECT
  TO anon
  USING (status IN ('active', 'upcoming'));

DROP POLICY IF EXISTS spmb_years_select_auth ON public.spmb_academic_years;
CREATE POLICY spmb_years_select_auth
  ON public.spmb_academic_years
  FOR SELECT
  TO authenticated
  USING (
    status IN ('active', 'upcoming')
    OR (select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA')
  );

DROP POLICY IF EXISTS spmb_years_insert_admin ON public.spmb_academic_years;
CREATE POLICY spmb_years_insert_admin
  ON public.spmb_academic_years
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_years_update_admin ON public.spmb_academic_years;
CREATE POLICY spmb_years_update_admin
  ON public.spmb_academic_years
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_waves_select_anon ON public.spmb_admission_waves;
CREATE POLICY spmb_waves_select_anon
  ON public.spmb_admission_waves
  FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.spmb_academic_years y
      WHERE y.id = academic_year_id AND y.status IN ('active', 'upcoming')
    )
  );

DROP POLICY IF EXISTS spmb_waves_select_auth ON public.spmb_admission_waves;
CREATE POLICY spmb_waves_select_auth
  ON public.spmb_admission_waves
  FOR SELECT
  TO authenticated
  USING (
    (select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA')
    OR EXISTS (
      SELECT 1 FROM public.spmb_academic_years y
      WHERE y.id = academic_year_id AND y.status IN ('active', 'upcoming')
    )
  );

DROP POLICY IF EXISTS spmb_waves_insert_admin ON public.spmb_admission_waves;
CREATE POLICY spmb_waves_insert_admin
  ON public.spmb_admission_waves
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_waves_update_admin ON public.spmb_admission_waves;
CREATE POLICY spmb_waves_update_admin
  ON public.spmb_admission_waves
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_schools_select_anon ON public.spmb_ref_schools;
CREATE POLICY spmb_schools_select_anon
  ON public.spmb_ref_schools
  FOR SELECT
  TO anon
  USING (true);

DROP POLICY IF EXISTS spmb_schools_select_auth ON public.spmb_ref_schools;
CREATE POLICY spmb_schools_select_auth
  ON public.spmb_ref_schools
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS spmb_schools_insert_committee ON public.spmb_ref_schools;
CREATE POLICY spmb_schools_insert_committee
  ON public.spmb_ref_schools
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'));

DROP POLICY IF EXISTS spmb_schools_update_committee ON public.spmb_ref_schools;
CREATE POLICY spmb_schools_update_committee
  ON public.spmb_ref_schools
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'))
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'));

DROP POLICY IF EXISTS spmb_counters_select_committee ON public.spmb_year_counters;
CREATE POLICY spmb_counters_select_committee
  ON public.spmb_year_counters
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA'));

DROP POLICY IF EXISTS spmb_committee_select_auth ON public.spmb_committee_profiles;
CREATE POLICY spmb_committee_select_auth
  ON public.spmb_committee_profiles
  FOR SELECT
  TO authenticated
  USING (
    (select auth.uid()) = user_id
    OR (select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA')
  );

DROP POLICY IF EXISTS spmb_committee_insert_admin ON public.spmb_committee_profiles;
CREATE POLICY spmb_committee_insert_admin
  ON public.spmb_committee_profiles
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_committee_update_admin ON public.spmb_committee_profiles;
CREATE POLICY spmb_committee_update_admin
  ON public.spmb_committee_profiles
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN')
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') = 'ADMIN');

DROP POLICY IF EXISTS spmb_registrants_select_committee ON public.spmb_registrants;
CREATE POLICY spmb_registrants_select_committee
  ON public.spmb_registrants
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA'));

DROP POLICY IF EXISTS spmb_registrants_update_committee ON public.spmb_registrants;
CREATE POLICY spmb_registrants_update_committee
  ON public.spmb_registrants
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'))
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'));

DROP POLICY IF EXISTS spmb_files_select_committee ON public.spmb_registrant_files;
CREATE POLICY spmb_files_select_committee
  ON public.spmb_registrant_files
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA'));

DROP POLICY IF EXISTS spmb_files_update_committee ON public.spmb_registrant_files;
CREATE POLICY spmb_files_update_committee
  ON public.spmb_registrant_files
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'))
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN'));

DROP POLICY IF EXISTS spmb_payments_select_committee ON public.spmb_payments;
CREATE POLICY spmb_payments_select_committee
  ON public.spmb_payments
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA'));

DROP POLICY IF EXISTS spmb_payments_update_treasurer ON public.spmb_payments;
CREATE POLICY spmb_payments_update_treasurer
  ON public.spmb_payments
  FOR UPDATE
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'BENDAHARA'))
  WITH CHECK ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'BENDAHARA'));

DROP POLICY IF EXISTS spmb_audit_select_committee ON public.spmb_audit_logs;
CREATE POLICY spmb_audit_select_committee
  ON public.spmb_audit_logs
  FOR SELECT
  TO authenticated
  USING ((select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA'));

-- Bucket privat Storage (tanpa perintah ALTER pada storage.objects karena kepemilikan sistem Supabase)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'spmb-private',
  'spmb-private',
  false,
  4194304,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id)
DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS spmb_private_select_committee ON storage.objects;
CREATE POLICY spmb_private_select_committee
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'spmb-private'
    AND (select auth.jwt() -> 'app_metadata' ->> 'spmb_role') IN ('ADMIN', 'PELAYANAN', 'BENDAHARA')
  );
