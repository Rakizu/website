# Canonical Contract: SPMB Ringkas, Pengarahan WA Panitia, QR Berlogo Sekolah, & Cetak Urutan Realtime

Dokumen ini menjadi sumber kebenaran tunggal (*Single Source of Truth*) untuk alur pendaftaran ringkas 1 halaman, pengarahan chat WhatsApp ke Panitia Pelayanan, halaman khusus QR Link SPMB berlogo sekolah, serta sistem cetak F4 panitia (pilih berurutan realtime dan blangko kosong offline) pada proyek [web](file:///Users/rakizu/Development/Project/school/web/). Dokumen ini melengkapi [SPMB_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_CANONICAL_CONTRACT.md) dan [DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md).

---

## 1. Peta Arsitektur End-to-End & Topologi Rute

```mermaid
flowchart TD
  QrShowcase["/spmb/qr atau spmb.domain/qr (QR Berlogo Sekolah + Poster)"] -->|"Pindai kamera / Klik CTA"| ExpressForm["/spmb atau spmb.domain/ (Formulir 1 Halaman)"]
  ExpressForm -->|"5 Data Wajib + Metode Bayar + Bukti TF Opsional"| SubmitApi["POST /api/spmb/submit -> spmb_rpc_create_registration"]
  SubmitApi -->|"Terbit No. Urut YYYY/SPMB/XXXX"| ProofUpload["Opsional: /api/spmb/upload-sign -> spmb-private -> /api/spmb/upload-commit"]
  ProofUpload --> SuccessWa["Layar Sukses: Kartu WA Panitia + Hitung Mundur 5 Detik"]
  SuccessWa -->|"https://wa.me/{wa_intl}?text=..."| WaPanitia["HP Panitia Pelayanan Terima Chat Terstruktur + Link Verifikasi"]
  SubmitApi -->|"Auto-sync 20s / Banner Pendaftar Baru"| PanitiaQueue["/spmb/panitia: Antrean Urut Realtime"]
  PanitiaQueue -->|"Pilih 1 atau banyak -> POST /api/spmb/panitia/print-batch"| BatchPrint["Cetak F4 Berurutan (4 x N Lembar) + Catat printed_count"]
  PanitiaQueue -->|"Persiapan Offline"| BlankPrint["Cetak Blangko F4 Kosong (4 Lembar)"]
```

---

## 2. Kontrak Formulir Pendaftaran Ringkas 1 Halaman (`/spmb`)

### 2.1 Lima Kolom Wajib Pemblokir (*Blocking Required Fields*)
Hanya komponen berikut yang boleh memblokir pengiriman formulir awal di [SpmbWizard.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbWizard.tsx), [schemas.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/schemas.ts), dan `spmb_internal.create_registration_tx`:
1. **Gelombang Aktif (`wave_code`):** Berstatus `BUKA` pada tanggal WITA (`Asia/Makassar`) dengan sisa kuota tahunan (`kuota_total_spmb`) dan kuota gelombang mencukupi.
2. **Nama Lengkap Anak (`siswa.namaLengkap`):** Minimal 2 karakter (sesuai Akta Kelahiran / Ijazah).
3. **Jenis Kelamin (`siswa.jenisKelamin`):** `Laki-laki` atau `Perempuan` (`CHECK (gender IN ('Laki-laki', 'Perempuan'))` tetap `NOT NULL` di Postgres).
4. **Nama Orang Tua / Wali:** Minimal salah satu dari `ayah.nama`, `ibu.nama`, atau `wali.nama` terisi minimal 2 karakter (validasi SQL: `NAMA_ORTU_WAJIB`). Pemilih peran cepat (`Ayah` / `Ibu` / `Wali`) di antarmuka otomatis memetakan ke kolom tujuan dan menyetel `tinggalBersama = 'Wali'` bila `Wali` dipilih.
5. **Nomor WhatsApp Aktif (`siswa.noHpWa`):** Dinormalisasi ke format `08...`, minimal 8 digit angka (`NOMOR_WA_AKTIF_WAJIB`).
6. **Asal Sekolah SD/MI (`sekolahAsal.nama`):** Minimal 2 karakter (validasi SQL: `ASAL_SEKOLAH_WAJIB`). Boleh diketik bebas maupun dipilih dari saran referensi `spmb_ref_schools`.
7. **Metode Pembayaran & Pernyataan (`pembayaran.metode`, `pernyataan.agreed = true`):**
   - `TRANSFER_BANK`: Menampilkan rekening resmi (`bank_nama`, `bank_rekening`, `bank_atas_nama`, `nominal_pendaftaran`), tombol `Salin Rekening`, serta unggah foto `07_BUKTI_TRANSFER__v1.{ext}` langsung bila sudah mentransfer (opsional jika transfer menyusul).
   - `BAYAR_TUNAI_SEKOLAH`: Keterangan default otomatis (`Akan dibayar tunai di Kantor TU Sekolah`) apabila tidak ada pilihan khusus yang diketik/dipilih.

### 2.2 Data Pelengkap & Tulis Tangan di F4
- Kolom `birth_place` (default `''`) dan `birth_date` (`NULL`) tidak wajib saat pendaftaran awal (diatur oleh migrasi [202612030002_spmb_express_form_and_print_tracking.sql](file:///Users/rakizu/Development/Project/school/web/supabase/migrations/202612030002_spmb_express_form_and_print_tracking.sql)).
- Seluruh kolom pelengkap Bagian A sampai D dan berkas (`PAS_FOTO_3X4`, `AKTA_KELAHIRAN`, `KARTU_KELUARGA`, `KTP_ORTU_WALI`, `SKL_IJAZAH`, `SERTIFIKAT_PRESTASI`) tampil sebagai kotak isian kosong yang rapi pada cetakan F4 agar mudah ditulis tangan menggunakan pulpen hitam, sekaligus tetap bisa dilengkapi secara daring melalui `/cek-status` (`PATCH /api/spmb/update-profile`) maupun oleh panitia (`PATCH /api/spmb/panitia/detail`).

---

## 3. Kontrak Pengarahan Chat WhatsApp Panitia Pelayanan (Tanpa Server Email)

Karena tidak semua akun panitia tertaut email SMTP, pemberitahuan real-time dilakukan melalui dua lapis tanpa ketergantungan server email:

1. **Pengarahan WhatsApp Otomatis Orang Tua ([StepReviewAndSuccess.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/wizard/StepReviewAndSuccess.tsx) & [constants.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/constants.ts)):**
   - Fungsi terpusat `buildParentWaConfirmationUrl(bundle, originUrl, contactIndex)` menyusun tautan `https://wa.me/{wa_intl}?text=...` menuju kontak pertama pada `school_settings.wa_pelayanan` (kontak ke-2 ditampilkan sebagai alternatif).
   - Isi pesan wajib terstruktur rapi tanpa simbol dekoratif: `No. Pendaftaran`, `Gelombang`, `Nama Anak`, `Jenis Kelamin`, `Nama Orang Tua`, `No. WhatsApp`, `Asal Sekolah`, `Pembayaran`, dan tautan verifikasi QR `Cek Data Panitia` (`/verifikasi?no=...&scan=...`).
   - Layar sukses menjalankan hitung mundur **5 detik** untuk membuka tab WhatsApp (`window.open(..., '_blank', 'noopener,noreferrer')`) sambil mempertahankan halaman sukses agar Nomor Pendaftaran dan tombol Cetak F4 tetap terlihat, serta menyediakan tombol pembatalan `Tetap di Halaman Ini`.
   - Untuk unggah bukti transfer susulan di [SpmbCheckStatusClient.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbCheckStatusClient.tsx), tersedia tombol `Kabari WA Panitia` via `buildParentPaymentProofWaUrl`.
2. **Live Monitor Konsol Panitia ([PanitiaConsoleClient.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/panitia/PanitiaConsoleClient.tsx)):**
   - Melakukan sinkronisasi senyap setiap 20 detik saat tab aktif (dapat dijeda melalui tombol `Live Sync Aktif / Dijeda`).
   - Membandingkan `stats.latestSequenceNo` dengan penanda lokal `tj_spmb_ack_seq_v1:{yearId}`; bila ada nomor urut lebih baru, tampilkan banner `Ada X pendaftar baru masuk` beserta tombol `Lihat Pendaftar Terbaru`.

---

## 4. Kontrak Halaman Khusus QR Link SPMB Berlogo Sekolah (`/spmb/qr`)

1. **Rute & Aksesibilitas Host:**
   - Halaman di [app/spmb/qr/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/spmb/qr/page.tsx) (ditangani [SpmbQrLandingClient.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbQrLandingClient.tsx)) otomatis tersedia di `https://spmb.smpit-thoriquljannah.sch.id/qr`, `https://smpit-thoriquljannah.sch.id/spmb/qr` (redirect bersih ke subdomain), serta `http://spmb.localhost:3000/qr`.
   - Tetap dapat diakses publik meskipun `mode_persiapan = true` (dengan status jujur `Mode Persiapan`) sehingga panitia dapat mencetak brosur, spanduk, dan poster sebelum pendaftaran dibuka.
   - Dilarang menampilkan tautan ke `/panitia` atau `/admin` pada halaman ini.
2. **Spesifikasi Teknis QR Berlogo ([qr-branded.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/qr-branded.ts)):**
   - Wajib menggunakan `errorCorrectionLevel: 'H'` (kapasitas pemulihan 30%) pada kanvas `1200 x 1200 px` dengan zona tenang (*quiet zone*) `4` modul.
   - Perisai putih berbingkai halus di tengah menempati maksimal `23%` lebar area modul QR (aman di bawah batas koreksi `H` `30%`) untuk menampilkan `/uploads/school-logo.png` secara proporsional.
   - Pilihan warna modul: `Navy Resmi (#0B1E4D)` untuk media warna atau `Hitam Cetak (#111827)` untuk printer monokrom.
   - Menyediakan unduhan **QR PNG (`1200 x 1200 px`)**, **Poster Cetak PNG (`1240 x 1754 px`)** berbingkai Navy-Gold lengkap dengan kop yayasan, alamat situs, dan WA Pelayanan, serta tombol **Cetak Poster QR** langsung dari browser.

---

## 5. Kontrak Cetak Urutan Realtime, Cetak Massal & Blangko Offline

1. **Pelacakan Cetak di Database:**
   - Kolom `printed_at`, `printed_count`, dan `printed_by` pada `public.spmb_registrants` mencatat setiap eksekusi cetak panitia.
   - Endpoint `POST /api/spmb/panitia/print-batch` ([print-batch/route.ts](file:///Users/rakizu/Development/Project/school/web/app/api/spmb/panitia/print-batch/route.ts)) mengembalikan hingga `50` bundel pendaftar dalam urutan eksak `sequence_no` (`seq_asc` atau `seq_desc`), menaikkan `printed_count`, dan menulis log audit `FORM_F4_PRINTED`. Jika kolom `42703` belum tersedia sebelum migrasi dijalankan, endpoint tetap mengembalikan bundel cetak tanpa galat 500.
2. **Antrean & Kontrol Panitia ([RegistrantsAndTreasurerTabs.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/panitia/RegistrantsAndTreasurerTabs.tsx)):**
   - `GET /api/spmb/panitia/list` mendukung parameter `sort=seq_desc|seq_asc` dan `printFilter=ALL|UNPRINTED|PRINTED`, serta pencarian lintas nama anak, nama orang tua, nomor daftar, WA, NIK, dan asal sekolah.
   - Setiap baris menyediakan tombol langsung 1-klik **`Cetak F4`** (membuka jendela cetak sinkron sebelum fetch agar bebas blokir pop-up) dan checkbox untuk **`Cetak Terpilih`** atau **`Cetak Semua Belum Dicetak`** (otomatis urut `seq_asc` dari `0001` ke nomor tertinggi).
   - Cetak massal merender seluruh `4 x N` lembar F4 dalam satu dokumen cetak via `openBatchSpmbF4PrintWindow` dengan pemisah halaman `f4-sheet-break` di awal pendaftar kedua dan seterusnya.
   - Panel **Persiapan Formulir Offline** di bagian atas tab menyediakan pemilih gelombang opsional plus tombol **`Cetak Blangko F4 Kosong`** dan **`Unduh PDF Kosong`**.

---

## 6. Standar UI, Kontras & Antislop

- **Dials:** `ENERGY 1` pada formulir & konsol panitia, `ENERGY 2` pada halaman showcase `/spmb/qr`, `RHYTHM 2`, dan `MOTION 1` (tanpa animasi loop atau efek kaca berlebih).
- **Ergonomi Wajib:** Input minimal `16px` (`text-base`), target sentuh minimal `44px-48px` (`min-h-11` / `min-h-12`), `<label>` terlihat untuk semua input, `<fieldset>` & `<legend>` pada grup radio, fokus keyboard `:focus-visible` kontras tinggi, nol overflow horizontal dari `390px` sampai desktop, tanpa em-dash, tanpa emoji dekoratif, dan tanpa metrik atau data fiktif.
