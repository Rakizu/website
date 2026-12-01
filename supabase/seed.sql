-- Seed awal TA 2027/2028: profil sekolah dan kontak WhatsApp pelayanan resmi.

INSERT INTO public.spmb_academic_years (code, prefix_year, label, status, school_settings)
VALUES (
  '2027/2028',
  '2027',
  'Tahun Ajaran 2027/2028',
  'active',
  '{
    "nama_yayasan": "YAYASAN AT THORIQ AL JANNAH",
    "nama_sekolah": "SMP IT Thoriqul Jannah",
    "npsn": "70054289",
    "alamat": "Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai, Sulawesi Selatan 92615",
    "email": "smpitthoriquljannah@gmail.com",
    "website": "smpit-thoriquljannah.sch.id",
    "tempat_ttd": "Sinjai",
    "wa_pelayanan": [
      { "nama": "Kurniati, S.Pd.", "nomor": "085326999906", "wa_intl": "6285326999906" },
      { "nama": "Muhammad Lutfil Hakim, S.Pd.", "nomor": "082243624515", "wa_intl": "6282243624515" }
    ]
  }'::jsonb
)
ON CONFLICT (code)
DO UPDATE SET
  label = EXCLUDED.label,
  school_settings = EXCLUDED.school_settings;

INSERT INTO public.spmb_year_counters (academic_year_id, last_seq)
SELECT y.id, 0
FROM public.spmb_academic_years y
WHERE y.code = '2027/2028'
ON CONFLICT (academic_year_id) DO NOTHING;
