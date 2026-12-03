# ULTIMATE RAG: SMP IT Thoriqul Jannah Website

> **Versi:** 3.5 | **Diperbarui:** 3 Desember 2026
> **Dokumen ini adalah sumber kebenaran arsitektur tunggal (Single Source of Truth) bagi seluruh pengembang dan AI agent di repositori ini.**
> Untuk kontrak baku **Jalur 1 (Portal SPMB)**, baca [SPMB_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_CANONICAL_CONTRACT.md).
> Untuk kontrak baku **Jalur 2 (Supabase CMS Web)** dan **Jalur 3 (Cloudinary Media CDN)**, baca [CMS_CLOUDINARY_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/CMS_CLOUDINARY_CANONICAL_CONTRACT.md).
> Untuk kontrak baku **Pengalaman Publik, Gate/Hero, Tirai Tersinkron, Ruang Baca Artikel & Antislop**, baca [PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md).
> Untuk kontrak baku **Subdomain 1 Pintu (`spmb.`), SSO Cookie `.smpit-thoriquljannah.sch.id`, & Saklar Mode Persiapan**, baca [DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md).
> Untuk panduan pengoperasian non-teknis bagi operator/staf admin CMS Web & panitia SPMB sekolah, baca [docs/PANDUAN_CMS_WEB_DAN_SPMB.md](file:///Users/rakizu/Development/Project/school/web/docs/PANDUAN_CMS_WEB_DAN_SPMB.md).

---

## 1. Identitas & Misi Proyek

| Properti | Nilai |
|---|---|
| **Nama Resmi** | Website SMP IT Thoriqul Jannah (NPSN `70054289`) |
| **Tujuan** | Landing page editorial sekolah Islam + Studio CMS (`/admin/*`) + Portal SPMB terintegrasi (`/spmb/*`) |
| **Target Audiens** | Orang tua, calon siswa, dan panitia sekolah di Indonesia |
| **Dualitas Visual** | Publik & SPMB: **Model 1 (Alabaster `#F8F7F4`, Navy `#0B1E4D`, Royale `#1B45B4`, Gold)** / Studio CMS `/admin/*`: **Clean Enterprise Light Mode** |

---

## 2. Tech Stack Aktual

| Package | Versi / Spesifikasi | Fungsi |
|---|---|---|
| `next` | `^16.4.6` (App Router, Turbopack `next build`) | Framework SSR/SSG + ISR (`revalidate = 60`) + BFF Route Handlers (Vercel region `sin1`) |
| `react` / `react-dom` | `^19.3.1` | UI Library |
| `tailwindcss` | `^4` (`@tailwindcss/postcss`, `@theme inline`) | Pure Tailwind v4 utility system |
| `@supabase/supabase-js` / `@supabase/ssr` | `^2.87.x` / `^0.8.x` | Backend database PostgreSQL, Auth panitia, dan private storage `spmb-private` |
| `jspdf` / `qrcode` / `jszip` | Lazy dynamic import saat ekspor | Cetak bukti PDF F4 (`215x330 mm`), QR verifikasi, dan Cold Archive ZIP |
| `gsap` / `@gsap/react` | `^3.15.0` / `^2.1.2` | Animasi GPU & ScrollTrigger via `useGSAP` pada landing page |
| `lenis` | `^1.3.25` | Single-stage smooth scroll (`lerp: 0.09`, nonaktif di `/admin` & `/spmb`) |
| `page-flip` | `^2.0.7` | Buku lipat interaktif pada `HallOfFameCrown` |
| `lucide-react` | `^1.23.0` | Ikon antarmuka |
| `zod` | `^4.4.3` | Validasi payload API CMS (`identitas`, `konten`) dan API SPMB (`lib/spmb/schemas.ts`) |

*Catatan Penyimpanan (Arsitektur 3 Jalur):*
1. **Jalur 1 (Supabase SPMB):** Seluruh data pendaftar, gelombang, pembayaran, dan berkas privat siswa berjalan di Supabase (`spmb_*` + bucket privat `spmb-private`, [202612010001_spmb_core_schema.sql](file:///Users/rakizu/Development/Project/school/web/supabase/migrations/202612010001_spmb_core_schema.sql)).
2. **Jalur 2 (Supabase CMS Website):** Artikel, pendidik, fasilitas, ekskul, prestasi, alumni, identitas sekolah, dan pengaturan konten disimpan di tabel `cms_*` ([202612020001_cms_core_schema.sql](file:///Users/rakizu/Development/Project/school/web/supabase/migrations/202612020001_cms_core_schema.sql)) lewat [lib/cms/repository.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/repository.ts), dengan [content/data.json](file:///Users/rakizu/Development/Project/school/web/content/data.json) sebagai seed/fallback baca aman.
3. **Jalur 3 (Cloudinary Media CDN):** Seluruh unggahan gambar publik website melalui `/api/upload` dikirim ke folder kanonikal `smpit-tj/web/...` di Cloudinary ([lib/cloudinary/naming.ts](file:///Users/rakizu/Development/Project/school/web/lib/cloudinary/naming.ts) & [lib/cloudinary/server.ts](file:///Users/rakizu/Development/Project/school/web/lib/cloudinary/server.ts)) dan dicatat ke `cms_media_assets`. Salinan lokal `public/uploads/school-logo.png` & `yayasan-logo.png` dipertahankan untuk cetak PDF F4 offline.

---

## 3. Arsitektur & Urutan Halaman Publik

### 3.1 Root & Halaman Artikel
- [app/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/layout.tsx): Memuat Google Fonts (`Plus_Jakarta_Sans`, `Outfit`, `Lora`), `globals.css`, metadata default, dan skrip prarender `<head>` (`hasPreloaded_v4` & `hasPreloaded_ts_v4` TTL 12 jam untuk memasang class `tj-gate-skip` sebelum cat pertama). Bebas shell editorial agar tidak bercampur dengan `/admin` atau `/spmb`.
- [app/(publik)/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/(publik)/layout.tsx): Route group layout publik (`Static/ISR`) yang memasang `CustomCursor`, `Navbar`, `SmoothScroll`, `{children}`, dan `Footer` dari `getIdentitasData()`, `getKontenData()`, serta `getPublicSectionAvailability()`.
- [app/(publik)/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/(publik)/page.tsx): Server Component (`export const revalidate = 60`). Merender section terstruktur dari Supabase CMS (`listCmsArticles({ publishedOnly: true })` dll.) dan `getPublicSpmbSummary()` dengan `GatePageV4` + `HeroCinematicV2` yang tersinkron terhadap `tj-gate-skip` / `getPreloadSnapshot()`.
- [app/(publik)/artikel/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/(publik)/artikel/layout.tsx): Shared Server Layout (`revalidate = 60`) yang memuat daftar ringkas artikel terbit untuk [ArticleReaderShell.tsx](file:///Users/rakizu/Development/Project/school/web/components/artikel/ArticleReaderShell.tsx) (`IslamicPattern fixed`, *reading progress bar* zero-reflow, tombol balik mobile & desktop `Kembali ke Berita`, `ArticleExplore` persisten, serta panel `Sebelumnya`/`Selanjutnya`).
- [app/(publik)/artikel/[id]/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/(publik)/artikel/%5Bid%5D/page.tsx): Server Component (`revalidate = 60`, `dynamicParams = true`) dengan `generateMetadata` dinamis, `getCmsArticleById(id)` ter-cache per request (`React.cache`), foto sampul lebar `max-w-[1400px]` (`data-curtain-hero`), serta lembaran kertas baca `#FDFCFA` berisi Server Component `ArticleContent`.

### 3.2 Urutan Section Landing Page (`app/(publik)/page.tsx`)

| # | Komponen | Anchor ID | Sumber Data | Tema |
|---|---|---|---|---|
| 1 | `GatePageV4` | `-` | `sekolah`, `targetLulusan` | Dark (preloader) |
| 2 | `HeroCinematicV2` | `-` | `sekolah`, `targetLulusan` | Light (`bg-canvas`) |
| 3 | `StoryVisionMission` | `#visi` | `konten.visiMisi` | Light (`bg-card-bg`) |
| 4 | `EditorialTeachers` | `#guru` | `data.guru[]` | Dark (`bg-navy`) |
| 5 | `CurriculumTree` | `#kurikulum` | `konten.kurikulum` | Light (`bg-canvas`) |
| 6 | `EkskulAkademik` | `#ekskul-akademik` | `data.ekskul` (filter `Akademik`) | Light (`bg-canvas`) |
| 7 | `EkskulNonAkademik` | `#ekskul-non-akademik` | `data.ekskul` (filter `Non-Akademik`) | Dark (`bg-dark-ink-2`) |
| 8 | `FacilityGrid` | `#fasilitas` | `data.fasilitas[]` | Light (`bg-canvas`) |
| 9 | `HallOfFameCrown` | `#hall-of-fame` | `data.prestasi[]` | Royal Dark (`#0A0604`, pengecualian tema kitab) |
| 10 | `ArticleHighlight` | `#artikel` | `data.artikel[]` (`status !== 'Draft'`) | Dark (`bg-dark-ink-2`) |
| 11 | `AdmissionForm` | `#daftar` | `konten.spmbConfig`, `sekolah.tahunAjaran` | Dark (`bg-navy`) |

---

## 4. Design System Model 1 (`app/globals.css`)

### 4.1 Token Warna Publik (`@theme inline`)

| Token CSS | Nilai | Utilitas Tailwind v4 | Penggunaan |
|---|---|---|---|
| `--background` | `#F8F7F4` | `bg-canvas` | Latar alabaster ivory utama |
| `--foreground` | `#141D33` | `text-ink` | Teks utama kontras tinggi |
| `--card` | `#FDFCFA` | `bg-card-bg` | Permukaan kartu & panel terang |
| `--muted` | `#E6EAF2` | `bg-muted` | Permukaan netral sekunder |
| `--muted-fg` | `#4D5B7C` | `text-muted-fg` | Teks sekunder pada dasar terang |
| `--mist` | `#A8B4CC` | `text-mist` | Teks sekunder pada dasar gelap |
| `--navy` | `#0B1E4D` | `bg-navy` | Latar Navy Blue Royale (`#guru`, `#daftar`, tirai depan) |
| `--royale` | `#1B45B4` | `text-royale`, `bg-royale` | Aksen aktif biru royale |
| `--ink` | `#091229` | `bg-dark-ink` | Midnight Oxford gelap |
| `--ink-2` | `#050B1C` | `bg-dark-ink-2` | Midnight Abyssal (tirai utama, footer, ekskul non-akademik, artikel) |
| `--gold` | `#c79a45` | `text-gold`, `bg-gold` | Emas Islami utama |
| `--gold-soft` | `#e3c179` | `text-gold-soft` | Emas lembut di atas dasar gelap |
| `--gold-deep` | `#8c6419` | `text-gold-deep` | Emas gelap (AA `4.96:1` di atas `#F8F7F4`) |
| `--border-clr` | `rgba(11, 30, 77, 0.12)` | `border-border` | Garis tepi halus |

*Pengecualian desain:* `HallOfFameCrown.tsx` mempertahankan tema kitab royal (`#0A0604`, `#D4AF37`, `#FCF5E5`) sesuai identitas bagian tersebut.

### 4.2 Dualitas Admin Studio (`/admin/*`)
Seluruh rute di bawah `/admin/*` wajib memakai tampilan korporat bersih (**Clean Enterprise Light Mode**): latar `bg-[#FAFAFA]`, header `bg-white`, garis tepi `border-slate-200`, tipografi `text-slate-900`/`text-slate-600`, dan tombol biru/slate standar SaaS. Dilarang memakai tema gelap sinematik atau Lenis smooth scroll di rute admin. Preview publik pada `ArticleLivePreview.tsx` dan `RichToolbar.tsx` selaras dengan palet Model 1 (`#F8F7F4`, `#091229`, `#1B45B4`).

---

## 5. Arsitektur Animasi, Performa 60fps & Motif Islami

### 5.1 Zero-CLS Sticky Tracks (Pengganti `pin: true`)
`EkskulAkademik.tsx`, `EkskulNonAkademik.tsx`, dan `HallOfFameCrown.tsx` **tidak menggunakan GSAP `pin: true` maupun `anticipatePin`**, karena penyuntikan spacer pin memicu *ForcedReflow* dan *Cumulative Layout Shift* tinggi. Sebagai gantinya, kontainer luar mencadangkan tinggi statis eksplisit ($H_{\text{track}} = H_{\text{viewport}} + H_{\text{travel}}$), elemen dalam memakai `position: sticky; top: 0; height: 100dvh`, dan `ScrollTrigger` menggunakan `scrub: true`.

### 5.2 Single-Stage Lenis (`SmoothScroll.tsx`)
- `lerp: 0.09`, `wheelMultiplier: 1.0`, `smoothWheel: true`, `autoRaf: false`.
- Dependency inisialisasi hanya pada `[isDisabledRoute]`, sehingga satu instance `Lenis` tetap persisten saat berpindah rute publik (`/` <-> `/artikel/[id]` maupun `/artikel/ar1` <-> `/artikel/ar2`) tanpa teardown ulang, dan hanya nonaktif pada `/admin/*`, `/spmb/*`, atau `prefers-reduced-motion: reduce`.

### 5.3 Navbar Dropdown & GPU Curved Wave Curtain (`Navbar.tsx` + `CurtainLink.tsx`)
- **Desktop Dropdown:** Dikendalikan oleh state eksplisit `activeDropdown` (`onMouseEnter` / `onMouseLeave` pada tiap `[data-nav-item]` & `<nav>`), membuka untuk fokus keyboard `:focus-visible` saja, membersihkan fokus (`blur()`) pada `handleNav` agar submenu tidak tersangkut pasca-klik, serta mendukung `Escape`, `pointerdown` luar, dan `window.blur`.
- **Prefetch & Image Warm:** [CurtainLink.tsx](file:///Users/rakizu/Development/Project/school/web/components/ui/CurtainLink.tsx) memanggil `router.prefetch()` dan pramuatan `preloadImage` saat hover/focus/klik sebelum memicu `CustomEvent('navigate-curtain')`.
- **Two-Phase Wave Curtain:** Dua panel GPU `translate3d` (`bg-navy` -> `bg-dark-ink-2`) turun (`Drop`), menjalankan navigasi di balik layar tertutup, menunggu rute baru terpasang serta foto `[data-curtain-hero="..."]` selesai `img.decode()` (batas aman `1800 ms`), baru terangkat (`Lift`) ke bawah.
- Menghentikan sementara `window.__lenis` (`stop()`), menjalankan `lenis.resize()` + `ScrollTrigger.refresh()` sebelum melompat ke target scroll/hash (`/#artikel` saat kembali dari artikel), lalu memulihkan scroll mulus setelah tirai terbuka.

### 5.4 Halaman Khusus Artikel (`/artikel/[id]`)
- `app/artikel/layout.tsx` & `ArticleReaderShell.tsx`: Mengikat progress bar pasif berbasis `ResizeObserver` + `requestAnimationFrame` (`scale3d`), tombol navigasi kembali ramah sentuh (`44px`), `ArticleExplore` persisten (menyaring artikel aktif via `useParams`), dan banner `Sebelumnya`/`Selanjutnya` rapat ke global `Footer`.
- `ArticleContent.tsx`: Server Component murni tanpa `ScrollTrigger` maupun mutasi `IntersectionObserver` per paragraf, memakai `text-left` alami, serta `transition-[transform,opacity]` tanpa `transition-all`.
- `ArticleExplore.tsx`: Grid `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` menggunakan `<CurtainLink preloadImage={a.image}>`.

### 5.5 Kalibrasi Motif Geometri Islami (`IslamicPattern.tsx`)
Dirender lewat satu ubin SVG *khatam* terenkode CSS `mask-image` berukuran `72px x 72px` (`strokeWidth="1.35"`) dengan opsi `vignette="radial-soft"` dan mode `fixed` (`fixed inset-0 h-[100dvh]`) di ruang baca artikel agar raster GPU dibatasi seukuran viewport:

| Lokasi Pemakaian | Warna & Opasitas | Kontras Motif (CR) | CIELAB $\Delta E$ | Kontras Teks Utama |
|---|---|---|---|---|
| `HeroCinematicV2` (`#F8F7F4`) | `#0B1E4D @ 0.058` (`radial-soft`) | `1.12:1` | `4.66` | `13.98:1` |
| `CurriculumTree` (`#F8F7F4`) | `#0B1E4D @ 0.055` (`radial-soft`) | `1.11:1` | `4.42` | `14.06:1` |
| Halaman Artikel (`#F8F7F4`) | `#0B1E4D @ 0.060` (`radial-soft`) | `1.12:1` | `4.82` | `13.92:1` |
| `EditorialTeachers` & `AdmissionForm` (`#0B1E4D`) | `#C79A45 @ 0.095` | `1.14:1` | `11.10` | `13.20:1` |

---

## 6. Data Layer, Admin Studio & Keamanan RBAC

### 6.1 Struktur Berkas CMS & Media 3 Jalur
- **Repository Supabase & Fallback JSON:** [lib/cms/repository.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/repository.ts) (tabel `cms_*`, dengan fallback baca ke [content/data.json](file:///Users/rakizu/Development/Project/school/web/content/data.json) bila belum termigrasi), serta skrip migrasi [scripts/migrate-cms-and-cloudinary.mjs](file:///Users/rakizu/Development/Project/school/web/scripts/migrate-cms-and-cloudinary.mjs).
- **Helper Media Cloudinary:** [lib/cloudinary/naming.ts](file:///Users/rakizu/Development/Project/school/web/lib/cloudinary/naming.ts) & [lib/cloudinary/server.ts](file:///Users/rakizu/Development/Project/school/web/lib/cloudinary/server.ts).
- **Normalisasi & Validasi:** [lib/cms/identitas.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/identitas.ts), [lib/validators/identitas.ts](file:///Users/rakizu/Development/Project/school/web/lib/validators/identitas.ts), [lib/cms/konten.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/konten.ts), dan [lib/validators/konten.ts](file:///Users/rakizu/Development/Project/school/web/lib/validators/konten.ts).

### 6.2 Perlindungan Rute & Matriks RBAC
- **Middleware Proxy ([proxy.ts](file:///Users/rakizu/Development/Project/school/web/proxy.ts)):** Melindungi `/admin/*` (kecuali `/admin/login`) via sesi Supabase Auth + `app_metadata.cms_role` (`publisher`, `writer`), mengarahkan `writer` ke `/admin/artikel` bila mencoba membuka modul non-artikel, dan melindungi `/spmb/panitia/*` (kecuali `/spmb/panitia/login`) via `app_metadata.spmb_role` (`ADMIN`, `PELAYANAN`, `BENDAHARA`).
- **Guard API Terpusat ([lib/auth/session.ts](file:///Users/rakizu/Development/Project/school/web/lib/auth/session.ts) & [lib/spmb/auth.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/auth.ts)):** Mengembalikan `401` bila sesi tidak ada dan `403` bila peran tidak diizinkan atau akun `is_active = false`, mendukung *Dual-Shield* (`Authorization: Bearer <token>` + cookie SSR):

| Endpoint | `GET` | `POST` / `PUT` / `PATCH` / `DELETE` |
|---|---|---|
| `/api/identitas`, `/api/konten` | Publik | Khusus `publisher` (Supabase Auth `cms_role`) |
| `/api/guru*`, `/api/ekskul*`, `/api/fasilitas*`, `/api/prestasi*` | Publik | Khusus `publisher` (Supabase Auth `cms_role`) |
| `/api/artikel*` | Publik | `publisher` (penuh `Draft`/`Published`), `writer` (hanya menyusun/ubah `Draft`) |
| `/api/upload` | `-` | `publisher` dan `writer` (Cloudinary signed upload `PNG`/`JPG`/`WebP` `<= 5 MB` tervalidasi *magic bytes*) |
| `/api/auth/login`, `/logout`, `/me`, `/profile` | `me` | Login `username`/`email` via Supabase Auth, profil diri `writer`/`publisher`, logout wajib `POST` |
| `/api/admin/team` | `publisher` | Khusus `publisher` (buat akun, atur `cms_role` & `spmb_role`, reset sandi, aktif/nonaktif, hapus) |
| `/api/spmb/bootstrap`, `/schools`, `/qr-verify` | Publik (termasking non-PII) | `-` |
| `/api/spmb/submit`, `/upload-sign`, `/upload-commit`, `/status`, `/update-profile`, `/switch-payment` | `-` | Pendaftar / orang tua terverifikasi bukti pendaftaran (`id` / `no_daftar` + 4 digit WA / NIK) |
| `/api/spmb/panitia/*` | `ADMIN`, `PELAYANAN`, `BENDAHARA` | Sesuai matriks peran (verifikasi berkas/status, bendahara bayar, gelombang/tim/rollover `ADMIN`) |
| `/api/cron/spmb-keepalive` | Header `Authorization: Bearer $CRON_SECRET` (`vercel.json` harian) | `-` |

### 6.3 Rute Studio CMS (`/admin/*`), Panduan & Portal SPMB (`/spmb/*`)
- **Studio CMS (Rute Login Rahasia `/admin/login`):** `AdminHeaderNav` menyaring navigasi per peran: `writer` melihat `Artikel` (`/admin/artikel`), `Profil Saya` (`/admin/profil`), dan `Panduan` (`/admin/panduan`); `publisher` melihat seluruh modul CMS + `Tim & Akun` (`/admin/tim`) + `Profil Saya` + `Panduan` + pintasan `Portal SPMB` (`/spmb/panitia`) bila memiliki `app_metadata.spmb_role`. Seluruh rute terautentikasi di `/admin/*` memasang `AdminOnboarding` (`OnboardingTour.tsx`) pada peluncuran perdana.
- **Portal SPMB (terisolasi dari `Navbar`, `SmoothScroll`, `CustomCursor`, dan editorial `Footer`):**
  - `/spmb` (Wizard 6 langkah pendaftar baru + tur pengenalan orang tua 3 kartu + cetak PDF F4; zero link ke konsol panitia; membaca live summary lewat `lib/spmb/public-summary.ts`)
  - `/spmb/cek-status` (Cek status, unggah berkas susulan, revisi biodata ringan, ubah metode bayar)
  - `/spmb/verifikasi` (Verifikasi QR 3 tier privasi: `PUBLIC`, `PARENT`, `COMMITTEE`)
  - `/spmb/panitia/login` & `/spmb/panitia` (Rute rahasia tidak ditautkan di halaman publik mana pun, `noindex, nofollow`; konsol 6 tab lintas tahun ajaran, tur pengenalan panitia per peran, ekspor 53 kolom `Siap_Dapodik` CSV & Cold Archive ZIP)

---

## 7. Performance Guardrails & Verifikasi

1. Jangan animasikan properti layout (`width`, `height`, `top`, `left`); animasikan `transform` dan `opacity`.
2. Jangan gunakan GSAP `pin: true` pada section besar landing page; pertahankan pola CSS Sticky Track.
3. Jangan tambahkan film grain, overlay fixed layar penuh di root `app/layout.tsx`, atau `backdrop-blur` pada elemen/track scroll; gunakan `IslamicPattern fixed` khusus di ruang baca `app/artikel/layout.tsx`.
4. Gunakan `min-h-[100dvh]` menggantikan `h-screen`, serta hindari `transition-all` pada komponen aktif (animasikan `transform` & `opacity` eksplisit).
5. Sebelum setiap commit, selalu jalankan:
   ```bash
   npx eslint app/layout.tsx app/page.tsx app/artikel app/api app/spmb components/artikel components/layout components/sections components/ui components/spmb lib proxy.ts scripts/migrate-cms-and-cloudinary.mjs
   npx tsc --noEmit
   rm -rf .next && npm run build
   ```
