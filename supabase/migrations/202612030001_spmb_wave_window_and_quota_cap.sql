-- Idempotent migration: Real-time WITA (Asia/Makassar) wave date window & annual quota cap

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
  v_today_wita DATE := (pg_catalog.now() AT TIME ZONE 'Asia/Makassar')::date;
  v_year_quota_total INTEGER := 0;
  v_year_used_count INTEGER := 0;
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

  -- Lock wave row first so quota checks remain linearizable under concurrent submissions
  SELECT w.*
    INTO v_wave
    FROM public.spmb_admission_waves w
   WHERE w.academic_year_id = v_year.id
     AND (pg_catalog.upper(w.code) = pg_catalog.upper(v_wave_input) OR pg_catalog.lower(w.name) = pg_catalog.lower(v_wave_input))
   LIMIT 1
   FOR UPDATE;

  IF NOT FOUND OR v_wave.status = 'TUTUP' THEN
    RAISE EXCEPTION 'GELOMBANG_TIDAK_AKTIF_ATAU_DITUTUP';
  END IF;

  IF v_today_wita < v_wave.start_date THEN
    RAISE EXCEPTION 'GELOMBANG_BELUM_DIBUKA';
  END IF;

  IF v_today_wita > v_wave.end_date THEN
    RAISE EXCEPTION 'GELOMBANG_SUDAH_BERAKHIR';
  END IF;

  IF v_wave.status = 'PENUH' THEN
    RAISE EXCEPTION 'KUOTA_GELOMBANG_PENUH';
  END IF;

  IF v_wave.status <> 'BUKA' THEN
    RAISE EXCEPTION 'GELOMBANG_TIDAK_AKTIF_ATAU_DITUTUP';
  END IF;

  v_year_quota_total := greatest(
    coalesce(spmb_internal.parse_numeric_safe(v_year.school_settings->>'kuota_total_spmb')::integer, 0),
    0
  );

  IF v_year_quota_total > 0 THEN
    SELECT pg_catalog.count(*)::integer
      INTO v_year_used_count
      FROM public.spmb_registrants r
     WHERE r.academic_year_id = v_year.id
       AND r.registration_status NOT IN ('DITOLAK', 'MENGUNDURKAN_DIRI');

    IF v_year_used_count >= v_year_quota_total THEN
      RAISE EXCEPTION 'KUOTA_TAHUNAN_PENUH';
    END IF;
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
  v_today_wita DATE := (pg_catalog.now() AT TIME ZONE 'Asia/Makassar')::date;
  v_year_quota_total INTEGER := 0;
  v_year_used INTEGER := 0;
  v_year_remaining INTEGER := -1;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  IF v_year_id IS NULL THEN
    SELECT y.id INTO v_year_id FROM public.spmb_academic_years y WHERE y.status = 'active' LIMIT 1;
  END IF;

  SELECT greatest(coalesce(spmb_internal.parse_numeric_safe(y.school_settings->>'kuota_total_spmb')::integer, 0), 0)
    INTO v_year_quota_total
    FROM public.spmb_academic_years y
   WHERE y.id = v_year_id;

  IF v_year_quota_total > 0 THEN
    SELECT pg_catalog.count(*)::integer
      INTO v_year_used
      FROM public.spmb_registrants r
     WHERE r.academic_year_id = v_year_id
       AND r.registration_status NOT IN ('DITOLAK', 'MENGUNDURKAN_DIRI');

    v_year_remaining := greatest(v_year_quota_total - coalesce(v_year_used, 0), 0);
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
      WHEN v_year_quota_total > 0 AND w.quota_max > 0 THEN
        least(v_year_remaining, greatest(w.quota_max - coalesce(c.cnt, 0)::integer, 0))
      WHEN v_year_quota_total > 0 THEN
        v_year_remaining
      WHEN w.quota_max <= 0 THEN
        -1
      ELSE
        greatest(w.quota_max - coalesce(c.cnt, 0)::integer, 0)
    END AS remaining_quota,
    CASE
      WHEN w.status = 'TUTUP' THEN 'TUTUP'
      WHEN v_today_wita > w.end_date THEN 'TUTUP'
      WHEN v_year_quota_total > 0 AND coalesce(v_year_used, 0) >= v_year_quota_total THEN 'PENUH'
      WHEN w.status = 'PENUH' THEN 'PENUH'
      WHEN w.quota_max > 0 AND coalesce(c.cnt, 0)::integer >= w.quota_max THEN 'PENUH'
      WHEN v_today_wita < w.start_date THEN 'BELUM_BUKA'
      ELSE 'BUKA'
    END AS status,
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
