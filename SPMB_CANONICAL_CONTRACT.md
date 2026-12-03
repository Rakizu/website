# SPMB Canonical Contract (`SMP IT Thoriqul Jannah`)

Dokumen ini merupakan satu-satunya sumber kebenaran (*Single Source of Truth*) untuk pengembangan UI/UX, integrasi backend Next.js + Pure Supabase, konvensi penamaan folder dan berkas, audit keamanan, serta pemeliharaan lintas tahun **Jalur 1 (Portal SPMB)** pada [web](file:///Users/rakizu/Development/Project/school/web/). Untuk kontrak lanjutan **Formulir Ringkas 1 Halaman, Pengarahan WA Panitia, Halaman QR `/spmb/qr`, & Cetak Massal Urutan Realtime**, baca [SPMB_EXPRESS_QR_PRINT_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_EXPRESS_QR_PRINT_CANONICAL_CONTRACT.md). Untuk **Jalur 2 (Supabase CMS Website)** dan **Jalur 3 (Cloudinary Media CDN)**, baca [CMS_CLOUDINARY_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/CMS_CLOUDINARY_CANONICAL_CONTRACT.md). Untuk topologi subdomain `spmb.smpit-thoriquljannah.sch.id`, SSO cookie, dan **Saklar Mode Persiapan**, baca [DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md).

---

## 1. Identitas Sistem, Kontak Resmi & Isolasi Proyek Lama

- **Rute Aplikasi:** `/spmb`, `/spmb/qr`, `/spmb/cek-status`, `/spmb/verifikasi`, `/spmb/panitia`, `/spmb/panitia/login`
- **Judul Resmi:** `SPMB - SMP IT Thoriqul Jannah <TAHUN_AJARAN>` (aktif awal: `SPMB - SMP IT Thoriqul Jannah 2027/2028`)
- **Profil Lembaga Resmi (`spmb_academic_years.school_settings`):**
  - `nama_yayasan`: `YAYASAN AT THORIQ AL JANNAH`
  - `nama_sekolah`: `SMP IT Thoriqul Jannah`
  - `npsn`: `70054289`
  - `alamat`: `Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kab. Sinjai, Sulawesi Selatan 92615`
  - `email`: `smpitthoriquljannah@gmail.com`
  - `website`: `smpit-thoriquljannah.sch.id`
  - `tempat_ttd`: `Sinjai`
- **Kontak Pelayanan WA Resmi (`wa_pelayanan`, bukan `Ketua Panitia`):**
  - `Kurniati, S.Pd.` (`085326999906` / `6285326999906`)
  - `Muhammad Lutfil Hakim, S.Pd.` (`082243624515` / `6282243624515`)
- **Backend & Storage Baku:** Pure Supabase (`PostgreSQL + Auth + Private Bucket spmb-private` di region `ap-southeast-1`) yang diakses melalui Route Handlers Next.js 16 App Router (`/api/spmb/*`).
- **Isolasi Proyek Lama:** Folder [gas_jurnal_harian](file:///Users/rakizu/Development/Project/school/gas_jurnal_harian/) dan [spmb_smpit_thoriqul_jannah](file:///Users/rakizu/Development/Project/school/spmb_smpit_thoriqul_jannah/) harus tetap utuh dan tidak diubah oleh perubahan pada `web/`.

---

## 2. Alur End-to-End (E2E) Pendaftaran, Verifikasi & Rollover

```mermaid
flowchart TD
  AdminSetup["0. Admin buat Gelombang BUKA di /spmb/panitia"] --> Entry["1. Orang Tua buka Beranda lalu ke /spmb"]
  Entry --> Bootstrap["GET /api/spmb/bootstrap: Tahun Aktif, Gelombang BUKA & WA Pelayanan"]
  Bootstrap --> Step1["2. Langkah 1: Kartu Pokok 2 Menit (5 Field Wajib)"]
  Step1 -->|"Lompat cepat"| Step5["Langkah 5: Pilih Metode Bayar"]
  Step1 -->|"Atau isi opsional A-D"| Step24["Langkah 2-4: Sekolah Asal, Kesehatan, Ortu/Wali"]
  Step24 --> Step5
  Step5 -->|"TRANSFER_BANK / BAYAR_TUNAI_SEKOLAH"| Step6["Langkah 6: Centang Pernyataan & Berkas Opsional"]
  Step6 --> SubmitApi["3. POST /api/spmb/submit -> spmb_rpc_create_registration"]
  SubmitApi -->|"Terbit No. Daftar 2027/SPMB/0001"| SignApi["4. Jika ada file: POST /api/spmb/upload-sign"]
  SignApi --> DirectUpload["Browser uploadToSignedUrl biner ke bucket spmb-private"]
  DirectUpload --> CommitApi["POST /api/spmb/upload-commit -> SHA-256 + Audit Log"]
  CommitApi --> SuccessView["5. Layar Sukses: Nomor Daftar, QR & Unduh PDF F4"]
  SuccessView -->|"Susulan / revisi"| CekStatus["/spmb/cek-status (4 digit akhir WA/NIK)"]
  SuccessView -->|"Scan QR PDF"| QrVerify["/spmb/verifikasi?scan=... (Publik/Ortu/Panitia)"]
  CekStatus --> PanitiaVerify["6. Pelayanan & Bendahara verifikasi di /spmb/panitia"]
  QrVerify --> PanitiaVerify
  PanitiaVerify --> YearlyOps["Ekspor CSV Siap Dapodik, Rollover & Cold Backup Drive"]
```

### 2.1 Ringkasan Alur Langkah per Tahap
0. **Pra-Syarat Admin & Persiapan Offline:** Admin membuat gelombang berstatus `BUKA` dari `/spmb/panitia`, dapat mencetak **Blangko F4 Kosong** untuk pendaftar tatap muka, serta mengunduh poster/QR berlogo dari `/spmb/qr`. Jika belum ada gelombang `BUKA`, `/spmb` menampilkan info resmi agar menghubungi WA Pelayanan.
1. **Inisialisasi (`/spmb`):** Memanggil data tahun ajaran aktif, gelombang `BUKA` WITA, referensi sekolah asal, dan rekening resmi sekolah.
2. **Pengisian Formulir Ringkas 1 Halaman:** Orang tua cukup mengisi **5 Data Pokok Wajib** (Nama Anak, Jenis Kelamin, Nama Orang Tua/Wali, No. WhatsApp Aktif, Asal Sekolah SD/MI) serta memilih metode pembayaran dan mengunggah foto bukti transfer opsional bila sudah transfer; seluruh data pelengkap lain ditulis tangan pada formulir cetak F4 atau disusulkan lewat `/spmb/cek-status`.
3. **Transaksi Backend (`/api/spmb/submit`):** Validasi Zod, hitung `ip_hash` (HMAC satu arah), lalu panggil `public.spmb_rpc_create_registration` (`idempotency_key` UUID sesi form mencegah penomoran ganda saat jaringan lambat).
4. **Unggah Privat Langsung (`/api/spmb/upload-sign` -> `uploadToSignedUrl` -> `/api/spmb/upload-commit`):** File dikompresi di browser menjadi biner + dihitung `SHA-256`, diunggah memakai *Signed Upload URL* ke `spmb-private`, lalu diverifikasi keberadaannya di storage oleh server sebelum dikomit ke Postgres (`spmb_rpc_record_file_upload` atau `spmb_rpc_record_payment_upload`).
5. **Pengarahan WA Panitia & Pasca Daftar:** Layar sukses langsung mengarahkan orang tua mengirim pesan konfirmasi otomatis ke WhatsApp Panitia Pelayanan (`buildParentWaConfirmationUrl`), menampilkan tombol Cetak/Unduh F4 (`215x330mm`), melengkapi berkas/biodata di `/spmb/cek-status`, atau memindai QR di `/spmb/verifikasi`.
6. **Cetak Realtime Panitia, Verifikasi & Tutup Buku:** Panitia memantau Live Sync di `/spmb/panitia`, mencetak 1 atau banyak formulir F4 sekaligus sesuai urutan nomor daftar (`/api/spmb/panitia/print-batch`), mengesahkan berkas dan pembayaran, lalu mengekspor `Siap_Dapodik` serta menjalankan `spmb_rpc_rollover_academic_year` + *Cold Backup* tahunan.

---

## 3. Penomoran Pendaftaran & Konvensi Storage (`spmb-private`)

### 3.1 Format Nomor Pendaftaran Lintas Tahun
- Pola baku: `{PREFIX_YEAR}/SPMB/{XXXX}` (contoh: `2027/SPMB/0001`, melewati 9999 menjadi `2027/SPMB/10000`, dan reset ke `2028/SPMB/0001` saat rollover tahun ajaran baru).
- Nomor hanya boleh diterbitkan oleh fungsi atomik `spmb_internal.create_registration_tx` yang mengunci baris gelombang (`FOR UPDATE`) lalu melakukan `INSERT ... ON CONFLICT DO UPDATE` pada `spmb_year_counters`.

### 3.2 Struktur Path & Nama File Kanonikal di `spmb-private`
- Bucket bersifat **privat** (`public = false`, batas ukuran `4194304` byte = `4 MB`, MIME yang diizinkan: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`).
- Pola folder pendaftar:
  `{TAHUN_CODE_STRIP}/{REG_NO_UNDERSCORE}__{NAMA_KAPITAL_UNDERSCORE}`
  Contoh: `2027-2028/2027_SPMB_0001__RAISYA_PUTRI`
- Aturan sanitasi `{NAMA_KAPITAL_UNDERSCORE}`: huruf kapital ASCII `[A-Z0-9]+` diganti `_`, karakter `_` di awal/akhir dipangkas, panjang maksimal `48` karakter (fallback `PENDAFTAR`).
- Pola nama file versi-terurut (`upsert: false` wajib pada `createSignedUploadUrl`, revisi baru menaikkan akhiran `__v1`, `__v2`, dst. tanpa menimpa arsip lama):

| Kode Jenis (`doc_key`) | `standard_code` | Format Nama File di Bucket |
|---|---|---|
| `PAS_FOTO_3X4` | `01_PAS_FOTO_3X4` | `01_PAS_FOTO_3X4__v{N}.{ext}` |
| `AKTA_KELAHIRAN` | `02_AKTA_KELAHIRAN` | `02_AKTA_KELAHIRAN__v{N}.{ext}` |
| `KARTU_KELUARGA` | `03_KARTU_KELUARGA` | `03_KARTU_KELUARGA__v{N}.{ext}` |
| `KTP_ORTU_WALI` | `04_KTP_ORTU_WALI` | `04_KTP_ORTU_WALI__v{N}.{ext}` |
| `SKL_IJAZAH` | `05_SKL_IJAZAH` | `05_SKL_IJAZAH__v{N}.{ext}` |
| `SERTIFIKAT_PRESTASI` | `06_SERTIFIKAT_PRESTASI` | `06_SERTIFIKAT_PRESTASI__v{N}.{ext}` |
| Bukti Transfer Bank (`spmb_payments`) | `07_BUKTI_TRANSFER` | `07_BUKTI_TRANSFER__v{N}.{ext}` |
| Tanda Tangan Orang Tua (Opsional PNG) | `08_TTD_ORTU` | `08_TTD_ORTU__v{N}.png` |
| Tanda Tangan Calon Murid (Opsional PNG) | `09_TTD_SISWA` | `09_TTD_SISWA__v{N}.png` |
| Formulir Cetak F4 | `99_FORMULIR_F4` | `99_FORMULIR_F4__v{N}.pdf` |

### 3.3 Larangan Base64 & Kompresi Biner
- **Dilarang keras** menyimpan string Base64 / Data URL biner foto, KK, akta, KTP, bukti transfer, atau tanda tangan ke dalam kolom Postgres maupun Google Sheet.
- Foto dari peramban dikompresi melalui `HTMLCanvasElement` ke biner `Blob` JPEG (target `~200-350 KB`), dihitung digest `SHA-256` lewat `crypto.subtle.digest`, lalu diunggah langsung lewat `uploadToSignedUrl`.
- Pratinjau berkas di `/spmb/cek-status`, `/spmb/verifikasi`, dan `/spmb/panitia` wajib memakai *Signed Download URL* (`createSignedUrl`) dengan masa berlaku maksimal `300` detik.

---

## 4. Kontrak Formulir, Blocking Rules & Ekspor `Siap_Dapodik`

### 4.1 Field Wajib Blocking vs Boleh Menyusul
Hanya field berikut yang boleh memblokir pengiriman formulir awal:
1. Gelombang aktif pada tahun ajaran berjalan (berstatus `BUKA`)
2. Nama Lengkap Anak (`>= 2` karakter)
3. Jenis Kelamin (`Laki-laki` | `Perempuan`)
4. Nama Orang Tua / Wali (`ayah.nama` / `ibu.nama` / `wali.nama` >= `2` karakter)
5. Nomor HP/WA Aktif Orang Tua/Wali (dinormalisasi ke `08...`, minimal `8` digit)
6. Asal Sekolah SD/MI (`sekolahAsal.nama >= 2` karakter)
7. Metode Pembayaran (`TRANSFER_BANK` atau `BAYAR_TUNAI_SEKOLAH`)
8. Persetujuan Pernyataan Keabsahan Data (`declaration_agreed = true`)

Seluruh field pelengkap Bagian A (TTL, NIK, NISN, No. KK, No. Akta, alamat lengkap, koordinat), Bagian B lanjutan (NPSN, nomor seri ijazah), Bagian C (Kesehatan, Periodik & Tahfidz), Bagian D lanjutan, serta unggahan foto/PDF **diizinkan menyusul** (ditulis tangan pada cetakan formulir F4 atau diperbarui lewat `/spmb/cek-status`).

### 4.2 Keunikan Lintas Tahun
- `student_nik`: unik per `academic_year_id` apabila tidak kosong (`spmb_registrants_year_nik_uidx`), sehingga alumni pendaftar tahun lalu dapat mendaftar ulang pada tahun ajaran berbeda.
- `sha256_hash` bukti transfer (`spmb_payments`): unik per `academic_year_id` untuk metode `TRANSFER_BANK` (`spmb_payments_year_transfer_sha256_uidx`) untuk mencegah satu struk diklaim pendaftar lain.

### 4.3 Daftar Baku 53 Header Ekspor `Siap_Dapodik`
Urutan dan nama kolom ekspor CSV/Excel `Siap_Dapodik`:
1. `No_Pendaftaran`, `Gelombang`, `Nama_Lengkap`, `Jenis_Kelamin`, `NISN`, `NIK`, `No_KK`, `Tempat_Lahir`, `Tanggal_Lahir`, `No_Reg_Akta_Lahir`, `Agama`, `Kewarganegaraan`, `Berkebutuhan_Khusus`
2. `Alamat_Jalan`, `RT`, `RW`, `Desa_Kelurahan`, `Kecamatan`, `Kabupaten`, `Provinsi`, `Kode_Pos`, `Lintang`, `Bujur`, `Tempat_Tinggal`, `Moda_Transportasi`, `Anak_Ke`, `Penerima_KPS_PKH_KIP`, `No_HP`, `Email`
3. `Sekolah_Asal`, `NPSN_Sekolah_Asal`, `No_Seri_Ijazah`, `Tinggi_Badan_cm`, `Berat_Badan_kg`, `Lingkar_Kepala_cm`, `Jarak_Ke_Sekolah_km`, `Jumlah_Saudara_Kandung`
4. `Ayah_Nama`, `Ayah_NIK`, `Ayah_Tahun_Lahir`, `Ayah_Pendidikan`, `Ayah_Pekerjaan`, `Ayah_Penghasilan`
5. `Ibu_Nama`, `Ibu_NIK`, `Ibu_Tahun_Lahir`, `Ibu_Pendidikan`, `Ibu_Pekerjaan`, `Ibu_Penghasilan`
6. `Wali_Nama`, `Wali_Hubungan`, `Wali_Pekerjaan`, `Wali_HP`

---

## 5. Enum Baku, RPC Database & Kode Error

### 5.1 Daftar Status Baku
- `academic_year.status`: `active`, `upcoming`, `archived`
- `wave.status` (database): `BUKA`, `TUTUP`, `PENUH` (evaluasi real-time WITA juga mengembalikan `BELUM_BUKA` bila tanggal berjalan `< start_date`, serta otomatis menjadi `TUTUP` melewati `end_date` atau `PENUH` bila kuota tahunan `kuota_total_spmb` terpenuhi)
- `registration_status`: `MENUNGGU_VERIFIKASI`, `PERLU_REVISI`, `TERVERIFIKASI`, `DITERIMA`, `DITOLAK`, `MENGUNDURKAN_DIRI`
- `payment_status`: `MENUNGGU_PEMBAYARAN`, `BAYAR_TUNAI_BELUM_LUNAS`, `MENUNGGU_VERIFIKASI_BAYAR`, `LUNAS`, `DITOLAK`
- `payment.method`: `TRANSFER_BANK`, `BAYAR_TUNAI_SEKOLAH`
- `payment.verification_status`: `MENUNGGU_VERIFIKASI`, `BAYAR_TUNAI_BELUM_LUNAS`, `TERVERIFIKASI_LUNAS`, `DITOLAK`
- `file.file_status`: `BELUM_UNGGAH`, `MENYUSUL`, `TERUNGGAH`, `REVISI_DITERIMA`
- `file.revision_status`: `BELUM_ADA`, `MENUNGGU_CEK`, `VALID`, `PERLU_UNGGAH_ULANG`
- `spmb_role` (tersimpan di `raw_app_meta_data`): `ADMIN`, `PELAYANAN`, `BENDAHARA`

### 5.2 Daftar RPC `public.spmb_rpc_*` (Hanya `service_role`)
Seluruh fungsi transaksi berada di schema privat `spmb_internal`, dipanggil oleh Route Handler server Next.js via wrapper `SECURITY INVOKER` + `SET search_path = ''`:
- `spmb_rpc_waves_summary(p_academic_year_id)`
- `spmb_rpc_create_registration(p_payload, p_ip_hash)`
- `spmb_rpc_record_file_upload(...)`
- `spmb_rpc_record_payment_upload(...)`
- `spmb_rpc_switch_payment_method(...)`
- `spmb_rpc_committee_verify_registrant(...)`
- `spmb_rpc_committee_verify_file(...)`
- `spmb_rpc_committee_verify_payment(...)`
- `spmb_rpc_rollover_academic_year(...)`

### 5.3 Kode Error Domain dari Postgres
Kode exception yang harus dipetakan ke pesan ramah pengguna oleh Route Handler `/api/spmb/*`:
- Pendaftaran: `IDEMPOTENCY_KEY_TIDAK_VALID`, `IDEMPOTENCY_KEY_WAJIB`, `TAHUN_AJARAN_AKTIF_TIDAK_DITEMUKAN`, `GELOMBANG_WAJIB_DIPILIH`, `GELOMBANG_TIDAK_AKTIF_ATAU_DITUTUP`, `GELOMBANG_BELUM_DIBUKA`, `GELOMBANG_SUDAH_BERAKHIR`, `KUOTA_TAHUNAN_PENUH`, `KUOTA_GELOMBANG_PENUH`, `NAMA_LENGKAP_ANAK_WAJIB`, `JENIS_KELAMIN_WAJIB`, `NAMA_ORTU_WAJIB`, `NOMOR_WA_AKTIF_WAJIB`, `ASAL_SEKOLAH_WAJIB`, `NIK_SUDAH_TERDAFTAR_TAHUN_INI`, `PERNYATAAN_WAJIB_DISETUJUI`, `METODE_PEMBAYARAN_TIDAK_VALID`, `OPSI_BAYAR_TUNAI_DINONAKTIFKAN`
- Berkas & Bayar: `JENIS_BERKAS_TIDAK_DITEMUKAN`, `DATA_PEMBAYARAN_TIDAK_DITEMUKAN`, `SHA256_BUKTI_TRANSFER_WAJIB`, `BUKTI_TRANSFER_DUPLIKAT`, `PEMBAYARAN_SUDAH_LUNAS`
- Panitia & Rollover: `STATUS_PENDAFTARAN_TIDAK_VALID`, `PENDAFTAR_TIDAK_DITEMUKAN`, `STATUS_REVISI_TIDAK_VALID`, `BERKAS_TIDAK_DITEMUKAN`, `STATUS_VERIFIKASI_BAYAR_TIDAK_VALID`, `FORMAT_TAHUN_AJARAN_TIDAK_VALID`, `TAHUN_AJARAN_SUDAH_ADA`, `forbidden`

---

## 6. Keamanan Zero-Trust, Privasi & Audit Trail

1. **RLS & Privileges:** Seluruh 9 tabel di `public` mengaktifkan RLS. Tabel PII (`spmb_registrants`, `spmb_registrant_files`, `spmb_payments`, `spmb_audit_logs`, `spmb_year_counters`, `spmb_committee_profiles`) memiliki `REVOKE ALL FROM anon` serta 0 policy untuk `anon`.
2. **Larangan `user_metadata` & `SECURITY DEFINER`:** Policy RLS hanya membaca `(select auth.jwt() -> 'app_metadata' ->> 'spmb_role')` dan `(select auth.uid())`, tanpa `auth.role()` dan tanpa fungsi `SECURITY DEFINER`.
3. **Isolasi Kunci Server:** `SUPABASE_SERVICE_ROLE_KEY`, `SPMB_IP_HASH_SECRET`, dan `CRON_SECRET` wajib disimpan di environment server tanpa prefix `NEXT_PUBLIC_`.
4. **Privasi QR `/spmb/verifikasi` (3 Tingkat):**
   - `PUBLIC`: hanya status pendaftaran, gelombang, tahun ajaran, dan inisial nama tersamar tanpa PII.
   - `PARENT`: terbuka setelah verifikasi kepemilikan (4 digit akhir `parent_wa_phone` atau `student_nik`).
   - `COMMITTEE`: akses penuh bila memiliki sesi Supabase Auth valid dengan `spmb_role` panitia.
5. **Audit Immutable:** `spmb_audit_logs` dikunci trigger `BEFORE UPDATE OR DELETE` (`spmb_internal.prevent_audit_mutation`) dan pencabutan hak `UPDATE, DELETE, TRUNCATE` untuk seluruh role, mencatat `correlation_id`, `actor_type`, `actor_id`, `old_state`, `new_state`, dan `ip_hash`.

---

## 7. Kontrak UI/UX, Filter `Antislop` & Isolasi Tema `web/`

- **Sistem Warna & WCAG 2.2 AA Terukur:** Mengikuti token [globals.css](file:///Users/rakizu/Development/Project/school/web/app/globals.css): kanvas `#F8F7F4`, permukaan kartu `#FDFCFA`, tinta `#141D33` (`15.64:1`), navy `#0B1E4D` (`15.67:1` di kartu / teks putih `16.07:1`), teks sekunder `#4D5B7C` (`6.60:1`), royale `#1B45B4` (teks putih `8.21:1`), gold deep `#8c6419` di terang (`4.96:1`), gold soft `#e3c179` di navy (`9.31:1`), border input aktif `#7B89A6` (`3.43:1 >= 3.0:1`), serta status `#065F46`/`#ECFDF5` (`7.29:1`), `#78350F`/`#FEF3C7` (`8.15:1`), `#991B1B`/`#FEF2F2` (`7.60:1`).
- **Tipografi & Motif Identitas:** Memakai `Plus Jakarta Sans`, `Outfit`, dan `Lora` italic dari [layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/layout.tsx), plus motif [IslamicPattern.tsx](file:///Users/rakizu/Development/Project/school/web/components/ui/IslamicPattern.tsx) (`opacity <= 0.08`) hanya pada pita tajuk Navy `#0B1E4D`.
- **Ergonomi & Kualitas Antislop:** Minimal *touch target* `48px` (`min-h-12`), input minimal `16px` (`text-base`), label visible pada setiap field, state `Loading`/`Empty`/`Error` yang jujur tanpa data fiktif, navigasi keyboard lengkap (`Tab`/`Enter`/`Escape` dengan `:focus-visible` 3px), tanpa em-dash, dan tanpa animasi berat yang mengabaikan `prefers-reduced-motion`.
- **Isolasi Layout `web/`:** [Navbar.tsx](file:///Users/rakizu/Development/Project/school/web/components/layout/Navbar.tsx), [SmoothScroll.tsx](file:///Users/rakizu/Development/Project/school/web/components/layout/SmoothScroll.tsx), [CustomCursor.tsx](file:///Users/rakizu/Development/Project/school/web/components/ui/CustomCursor.tsx), dan footer editorial nonaktif ketika `pathname?.startsWith('/spmb')`.
- **Cetak F4 Dinamis 4 Lembar (1:1 GAS `PrintSpmbF4.html`):** `jspdf` dan `qrcode` wajib dimuat lewat *dynamic `import()`* saat user mengunduh PDF ([lib/spmb/pdf-f4.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/pdf-f4.ts)) atau membuka cetak browser langsung ([lib/spmb/print-f4-html.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/print-f4-html.ts)) dengan pemetaan terpusat di [lib/spmb/print-f4-context.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/print-f4-context.ts). Ukuran kertas `215mm x 330mm` (margin `11mm x 15mm`), berisi **4 lembar**: (1) Kop Yayasan kiri `/uploads/yayasan-logo.png` & Sekolah kanan `/uploads/school-logo.png`, kotak 1-huruf-per-kotak Bagian A-C + QR stamp `15mm`; (2) Bagian D-F + 3 kolom TTD; (3) Kartu Bukti Pendaftaran, Verifikasi QR `38mm` & Pembayaran; dan (4) Surat Pernyataan Peserta Didik Baru ber-kop hijau `#14452F` + tabel kewajiban bulanan dinamis (`spp_bulanan_rp`, `ekskul_bulanan_rp`). Tersedia pula fitur unduh/cetak Blangko F4 kosong di konsol panitia.

---

## 8. Tata Kelola Admin & SOP Operasional Lintas Tahun

1. **Rute Login Rahasia & Akses Terpisah (`Secret Login Routes`):** Dilarang keras memajang tombol, menu, atau tautan ke `/spmb/panitia`, `/spmb/panitia/login`, `/admin`, maupun `/admin/login` di halaman publik (`/`, `/artikel/*`, `/spmb`, `/spmb/cek-status`, `/spmb/verifikasi`), navbar, footer, maupun antar-halaman login. Kedua rute memakai Supabase Auth terpisah lewat [proxy.ts](file:///Users/rakizu/Development/Project/school/web/proxy.ts) disertai header `X-Robots-Tag: noindex, nofollow, noarchive`. Tautan pintas `Portal SPMB` di [AdminHeaderNav.tsx](file:///Users/rakizu/Development/Project/school/web/components/admin/AdminHeaderNav.tsx) hanya ditampilkan setelah autentikasi dan khusus bagi akun yang memiliki `app_metadata.spmb_role`.
2. **Aktivasi Admin Pertama, Tim Panitia & Penjaga Self-Demotion:** Akun `ADMIN` pertama dibuat di **Supabase Authentication -> Users** lalu ditetapkan `"spmb_role": "ADMIN"` pada `raw_app_meta_data` dan `spmb_committee_profiles`; akun staf `PELAYANAN` dan `BENDAHARA` berikutnya dibuat langsung oleh `ADMIN` melalui panel **Tim Panitia** di `/spmb/panitia` atau `/admin/tim`. Endpoint `/api/spmb/panitia/team` melarang `ADMIN` menurunkan peran `ADMIN` miliknya sendiri, dan `/api/spmb/upload-sign` serta `/api/spmb/upload-commit` untuk mode panitia wajib melewati `requireCommitteeSession(['ADMIN', 'PELAYANAN', 'BENDAHARA'])` (memverifikasi `spmb_committee_profiles.is_active = true`).
3. **Sinkronisasi Beranda & Revalidasi Cache:** [lib/spmb/public-summary.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/public-summary.ts) (`getPublicSpmbSummary()`) menyediakan ringkasan non-PII tahun ajaran aktif, gelombang berstatus `BUKA`, sisa kuota, dan kontak `wa_pelayanan` untuk Hero, section `#daftar` ([AdmissionForm.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/AdmissionForm.tsx)), serta metadata `/spmb`. Setiap mutasi pada `/api/spmb/panitia/waves`, `/api/spmb/panitia/settings`, dan `/api/spmb/panitia/rollover` wajib memanggil `revalidatePath('/')` dan `revalidatePath('/spmb', 'layout')`.
4. **Onboarding Tur Mobile First-Launch:** Orang tua di `/spmb` menerima tur pengenalan 3 kartu (`tj_onboarding_v1:spmb-parent`) di [SpmbWizard.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbWizard.tsx) (tidak tampil di `/spmb/cek-status` dan `/spmb/verifikasi`), sementara panitia di `/spmb/panitia` menerima tur sesuai peran `ADMIN`/`PELAYANAN`/`BENDAHARA` (`tj_onboarding_v1:spmb:${userId}`) dengan tombol **Tur Panduan** untuk memutar ulang.
5. **Enam Tab Operasional `/spmb/panitia`:** (1) Antrean Pendaftar & Verifikasi Berkas; (2) Loket Bendahara (Transfer SHA-256 vs Tunai TU); (3) Gelombang, Rekening & Profil Sekolah; (4) Referensi Sekolah Asal `spmb_ref_schools`; (5) Ekspor `Siap_Dapodik`, Tim Panitia & Audit Log; (6) Tutup Buku & Cold Archive Lintas Tahun.
6. **Anti-Pause Harian:** Endpoint `/api/cron/spmb-keepalive` terjadwal `0 2 * * *` di `vercel.json` (otentikasi `CRON_SECRET`) agar proyek Supabase Free aktif sepanjang libur sekolah (`> 7` hari).
7. **Tutup Buku & Cold Backup Drive:** Pada pergantian tahun ajaran, `ADMIN` menjalankan `spmb_rpc_rollover_academic_year`, mengunduh bundel arsip CSV `Siap_Dapodik` + JSON + berkas `spmb-private` tahun lama untuk disimpan di Google Drive resmi sekolah (`100 GB belajar.id` / akun sekolah), mengisi `archive_exported_at` + `archive_drive_url` pada `spmb_academic_years`, baru membersihkan file lama di `spmb-private` dan mencatat `storage_pruned_at`.
