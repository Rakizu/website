# CMS & Cloudinary Canonical Contract (`SMP IT Thoriqul Jannah`)

Dokumen ini merupakan sumber kebenaran baku (*Single Source of Truth*) untuk **Jalur 2 (Supabase CMS Website)** dan **Jalur 3 (Cloudinary Media CDN)** pada [web](file:///Users/rakizu/Development/Project/school/web/). Kontrak **Jalur 1 (SPMB)** terpisah di [SPMB_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_CANONICAL_CONTRACT.md) dan tidak boleh dicampur.

---

## 1. Peta Arsitektur 3 Jalur Backend & Batas Isolasi

| Jalur | Platform | Ruang Lingkup Data | Aturan Keamanan & Batas |
|---|---|---|---|
| **Jalur 1: SPMB** | Supabase (`spmb_*` + `spmb-private`) | Pendaftar, gelombang, pembayaran, audit log, dan berkas privat siswa (KK, Akta, KTP, pas foto peserta, struk transfer, PDF F4) | Zero-Trust RLS (`app_metadata.spmb_role`), tanpa akses `anon` ke PII, *Signed URL* <= 300 detik. Dilarang menyimpan dokumen PII SPMB di Cloudinary. |
| **Jalur 2: CMS Web** | Supabase (`cms_*` + Supabase Auth) | Data operasional website (`/`, `/artikel/[id]`, `/admin/*`): artikel, pendidik, fasilitas, ekskul, prestasi, alumni, identitas sekolah, target lulusan, visi-misi, kurikulum, kontak | Publik (`anon`) hanya membaca data terpublikasi (`status = 'Published'`). Mutasi wajib sesi Supabase Auth ber-role `app_metadata.cms_role` (`publisher` atau `writer`). |
| **Jalur 3: Media CDN** | Cloudinary (`res.cloudinary.com`) | Seluruh aset gambar publik website & artikel hasil unggahan Studio `/admin/*` | Server-only signed upload lewat `/api/upload` (validasi sesi + magic bytes <= 5 MB). Dilarang menyimpan biner upload CMS baru ke disk `public/uploads/*` (`EROFS` di serverless). |

*Pengecualian Aset Lokal Statis:* `/uploads/school-logo.png` dan `/uploads/yayasan-logo.png` dipertahankan sebagai salinan lokal statis untuk kestabilan rendering canvas cetak PDF F4 (`/spmb` & `/spmb/cek-status`) tanpa ketergantungan CORS eksternal.

---

## 2. Standar Penamaan Cloudinary (Jalur 3)

### 2.1 Namespace & Sanitasi Slug Baku
- **Namespace Root Bawaan:** `smpit-tj/web` (dapat ditimpa lewat env `CLOUDINARY_ROOT_FOLDER`).
- **Sanitasi `{SLUG}`:** Normalisasi `NFKD`, hapus diakritik, ubah ke huruf kecil ASCII `[a-z0-9-]`, karakter selain huruf/angka diganti `-`, tanda hubung beruntun diringkas menjadi `-`, pangkas `-` di awal/akhir, maksimal `48` karakter (fallback `'aset'`).
- **Suffix Integritas `{HASH8}`:** 8 karakter hex awal dari digest SHA-256 biner gambar (`crypto.createHash('sha256')`).
- **Kebijakan Immutability:** Parameter signed upload wajib menyertakan `overwrite: false` dan `unique_filename: false` agar URL CDN per versi tetap terdeteksi deterministik dan aman untuk cache agresif.

### 2.2 Taksonomi Folder & Pola `public_id` Kanonikal

| Domain (`domain`) | Sub-folder Cloudinary (`folder`) | Pola `public_id` (relatif terhadap `folder`) | Contoh Full `public_id` |
|---|---|---|---|
| `artikel-cover` | `{ROOT}/artikel/sampul/{YYYY-MM}` | `{YYYYMMDD}-{SLUG}-{HASH8}` | `smpit-tj/web/artikel/sampul/2026-12/20261201-juara-sains-a1b2c3d4` |
| `artikel-inline` | `{ROOT}/artikel/konten/{YYYY-MM}` | `inline-{SLUG}-{HASH8}` | `smpit-tj/web/artikel/konten/2026-12/inline-observatorium-f0e1d2c3` |
| `artikel-avatar` | `{ROOT}/artikel/penulis` | `penulis-{SLUG}-{HASH8}` | `smpit-tj/web/artikel/penulis/penulis-tim-redaksi-9a8b7c6d` |
| `guru` | `{ROOT}/guru` | `guru-{SLUG}-{HASH8}` | `smpit-tj/web/guru/guru-ahmad-fadillah-12ab34cd` |
| `fasilitas` | `{ROOT}/fasilitas` | `fasilitas-{SLUG}-{HASH8}` | `smpit-tj/web/fasilitas/fasilitas-lab-komputer-56ef78ab` |
| `ekskul` | `{ROOT}/ekskul/{SLUG}` | `media-{HASH8}` | `smpit-tj/web/ekskul/robotik/media-34ab56cd` |
| `prestasi` | `{ROOT}/prestasi/{YYYY}` | `prestasi-{SLUG}-{HASH8}` | `smpit-tj/web/prestasi/2026/prestasi-juara-osn-78cd90ef` |
| `alumni` | `{ROOT}/alumni` | `alumni-{SLUG}-{HASH8}` | `smpit-tj/web/alumni/alumni-muhammad-ali-11aa22bb` |
| `identitas` | `{ROOT}/identitas` | `{SLOT}-{HASH8}` (`hero`, `logo`, `pilar-sholeh`, dll.) | `smpit-tj/web/identitas/hero-33cc44dd` |
| `konten` | `{ROOT}/konten` | `{SLOT}-{HASH8}` (`visimisi`) | `smpit-tj/web/konten/visimisi-55ee66ff` |
| `umum` | `{ROOT}/umum/{YYYY-MM}` | `media-{YYYYMMDD}-{HASH8}` | `smpit-tj/web/umum/2026-12/media-20261201-77aa88bb` |

### 2.3 Format, Batas Ukuran & Transformasi Delivery
- **Tipe File Resmi `/api/upload`:** Hanya `image/png`, `image/jpeg`, `image/webp` maksimal `5 MB` (`5_242_880` byte), wajib lolos verifikasi *magic bytes* pada server sebelum diunggah ke Cloudinary. File SVG dan PDF diblokir dari endpoint gambar publik untuk mencegah XSS.
- **URL Delivery Terkanonikal:** Seluruh `secure_url` pada respon `/api/upload` dinormalisasi memakai transformasi delivery otomatis Cloudinary `/image/upload/f_auto,q_auto/` lewat helper `toOptimizedCloudinaryUrl()` di [lib/cloudinary/naming.ts](file:///Users/rakizu/Development/Project/school/web/lib/cloudinary/naming.ts).
- **Kunci Environment Wajib (Server-Only):** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` (atau alias `CLOUDINARY_API`), dan `CLOUDINARY_API_SECRET` (atau `CLOUDINARY_URL`). Dilarang memakai prefix `NEXT_PUBLIC_`.

---

## 3. Skema Supabase CMS (Jalur 2) & Keamanan RBAC

### 3.1 Daftar Tabel Baku (`public.cms_*`)
1. `cms_site_settings` (`key TEXT PRIMARY KEY`, `value JSONB`): menyimpan blok `'sekolah'`, `'target_lulusan'`, `'visi_misi'`, `'kurikulum'`, `'spmb_config'`, `'kontak'`, `'section_copy'`, dan `'footer_config'`.
2. `cms_articles` (`id TEXT PRIMARY KEY`): metadata lengkap artikel, HTML konten (`text-left`), status `'Published' | 'Draft'`, serta indeks parsial `WHERE status = 'Published'`.
3. `cms_teachers`, `cms_facilities`, `cms_extracurriculars`, `cms_achievements`, `cms_alumni`: koleksi master publik dengan `id TEXT PRIMARY KEY` yang menjaga kompatibilitas ID lama (`g1`, `f1`, `ea1`, `p1`, `al1`). Tabel `cms_alumni` dicadangkan dalam keadaan nonaktif untuk pengembangan fase **Alumni Berprestasi** di masa mendatang dan belum dirender di halaman publik.
4. `cms_media_assets` (`id UUID PRIMARY KEY`, `public_id TEXT UNIQUE`): registri teraudit untuk setiap gambar yang diunggah lewat `/api/upload` atau skrip migrasi.
5. `cms_staff_profiles` (`user_id UUID PRIMARY KEY REFERENCES auth.users(id)`): profil resmi staf CMS (`username` UNIQUE, `full_name`, `title`, `cms_role`, `wa_number`, `is_active`) untuk resolusi login `username` atau `email`, identitas penulis otomatis, serta manajemen tim `/admin/tim`.

### 3.2 Matriks Autentikasi, Profil & RBAC Studio `/admin/*`
- Autentikasi `/admin/login` memakai **Supabase Auth** (`/api/auth/login` -> HTTP-only Supabase SSR cookies, serta helper *Dual-Shield* Bearer JWT / SSR Cookie). Form login menerima **Username atau Email** (username tanpa `@` diresolve lewat `cms_staff_profiles`, fallback `@smpit-thoriquljannah.sch.id`). Kredensial demo hardcoded `'123'` dan cookie `tj_session` dilarang dipakai kembali.
- Otorisasi membaca `user.app_metadata.cms_role` (dilarang memakai `user_metadata`) dan memverifikasi `cms_staff_profiles.is_active = true`:
  - **`publisher`**: Akses penuh seluruh modul CMS (`identitas`, `konten`, `guru`, `fasilitas`, `ekskul`, `prestasi`, `artikel`, `upload`, `tim`, `profil`, `panduan`), berhak mengelola akun tim CMS/SPMB di `/admin/tim` dan menerbitkan atau menghapus artikel `Published`.
  - **`writer`**: Diarahkan hanya ke `Artikel` (`/admin/artikel`), `Profil Saya` (`/admin/profil`), dan `Panduan` (`/admin/panduan`) pada navbar; rute CMS lain di-redirect oleh [proxy.ts](file:///Users/rakizu/Development/Project/school/web/proxy.ts) dan ditolak `403 Forbidden` pada API. Di `/api/upload`, `writer` dibatasi hanya pada slot `artikel-cover`, `artikel-inline`, dan `artikel-avatar` (`403` untuk slot lain). Di modul artikel, `writer` hanya boleh menyusun/menyunting artikel `Draft`; penerbitan ke `Published` dilakukan oleh `publisher`.
- Endpoint publik `GET /api/artikel` dan `GET /api/artikel/[id]` memeriksa `getCmsSession(request)` terlebih dahulu; permintaan tanpa sesi valid hanya menerima artikel `status === 'Published'` dan mengembalikan `404` bila detail artikel masih berstatus `Draft`.
- Tur Pengenalan & Panduan Internal: `/admin/layout.tsx` memasang `AdminOnboarding` (`OnboardingTour` swipeable berbasis `localStorage` kunci `tj_onboarding_v1:cms:${userId}`) dengan slide berbeda untuk `publisher` dan `writer`, dan dapat diputar ulang melalui `/admin/panduan` (`docs/PANDUAN_CMS_WEB_DAN_SPMB.md`).
- Kebijakan RLS di SQL wajib memakai `(select auth.jwt() -> 'app_metadata' ->> 'cms_role')` dan `(select auth.uid())`, tanpa `auth.role()` dan tanpa fungsi `SECURITY DEFINER`.

### 3.3 Lapisan Pembacaan Publik & Migrasi Awal
- Seluruh halaman publik ([app/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/page.tsx), [app/artikel/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/artikel/layout.tsx), [app/artikel/[id]/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/artikel/%5Bid%5D/page.tsx)) membaca langsung dari [lib/cms/repository.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/repository.ts) (`Supabase PostgreSQL`). Fallback baca ke [content/data.json](file:///Users/rakizu/Development/Project/school/web/content/data.json) hanya berlaku saat klien Supabase belum terkonfigurasi atau tabel `cms_*` belum tersedia (`isMissingRelationError`), bukan saat tabel resmi memang berisi `0` baris. Daftar rekomendasi publik dan `Prev/Next` wajib memanggil `listCmsArticles({ publishedOnly: true })`.
- Setiap mutasi di Route Handler `/api/*` (`identitas`, `konten`, `artikel*`, `guru*`, `fasilitas*`, `ekskul*`, `prestasi*`) wajib memanggil `revalidatePath('/', 'layout')` / `revalidatePath('/')` dan path terkait (`revalidatePath('/artikel', 'layout')` dan `revalidatePath('/artikel/' + id)`) agar cache ISR serta metadata dinamis langsung segar.
- Skrip [scripts/migrate-cms-and-cloudinary.mjs](file:///Users/rakizu/Development/Project/school/web/scripts/migrate-cms-and-cloudinary.mjs) bersifat idempotent untuk mengunggah gambar awal (`/uploads/*` & URL eksternal) ke Cloudinary dan menyinkronkan `content/data.json` ke tabel `cms_*`.
- Seed default untuk blok `'section_copy'` dan `'footer_config'` pada `cms_site_settings` disediakan melalui migrasi idempoten [202612020003_cms_section_copy_footer_seed.sql](file:///Users/rakizu/Development/Project/school/web/supabase/migrations/202612020003_cms_section_copy_footer_seed.sql).
