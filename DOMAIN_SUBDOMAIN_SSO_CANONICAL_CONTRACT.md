# Domain, Subdomain 1 Pintu, & SSO Cookie Canonical Contract (`SMP IT Thoriqul Jannah`)

Dokumen ini merupakan sumber kebenaran baku (*Single Source of Truth*) untuk topologi domain utama (`smpit-thoriquljannah.sch.id`), subdomain Portal SPMB (`spmb.smpit-thoriquljannah.sch.id`), isolasi Route Group, SSO cookie lintas-subdomain, serta **Saklar Mode Persiapan** pada [web](file:///Users/rakizu/Development/Project/school/web/).

Kontrak domain ini melengkapi:
- [SPMB_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_CANONICAL_CONTRACT.md) (Jalur 1 SPMB)
- [CMS_CLOUDINARY_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/CMS_CLOUDINARY_CANONICAL_CONTRACT.md) (Jalur 2 CMS & Jalur 3 Cloudinary)
- [PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/PUBLIC_EDITORIAL_CANONICAL_CONTRACT.md) (Frontend Editorial Publik)

---

## 1. Topologi Arsitektur 1 Pintu & Route Groups

```mermaid
flowchart TD
  MainHost["smpit-thoriquljannah.sch.id"] --> Proxy["proxy.ts (Host & RBAC Guard)"]
  SubHost["spmb.smpit-thoriquljannah.sch.id"] --> Proxy

  Proxy -->|"Host Utama: /, /artikel/*"| PubGroup["app/(publik)/layout.tsx (Navbar, Lenis, Footer, ISR 60s)"]
  Proxy -->|"Host Utama: /admin/*"| AdminGroup["app/admin/* (Studio CMS, SSO Cookie .smpit-thoriquljannah.sch.id)"]
  Proxy -->|"Host Utama: /spmb*"| RedirectSub["307 Redirect -> spmb.smpit-thoriquljannah.sch.id/..."]

  Proxy -->|"Host spmb.*: /, /cek-status, /verifikasi"| RewriteSpmb["Internal Rewrite -> app/spmb/* (Header x-spmb-host: 1)"]
  Proxy -->|"Host spmb.*: /panitia*"| SpmbAuth["Cek JWT spmb_role -> Rewrite app/spmb/panitia/* (noindex)"]
  Proxy -->|"Host spmb.*: /admin*"| RedirectMain["307 Redirect -> smpit-thoriquljannah.sch.id/admin*"]
```

### 1.1 Pemisahan Layout tanpa Pencampuran & Bebas Hydration Mismatch
1. **Root Shell ([app/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/layout.tsx)):** Hanya memuat Google Fonts (`Plus_Jakarta_Sans`, `Outfit`, `Lora`), `globals.css`, metadata default, dan skrip pre-paint `tj-gate-skip`. Tidak memanggil `headers()` dan tidak memasang `Navbar`/`Footer`.
2. **Route Group Publik ([app/(publik)/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/(publik)/layout.tsx)):** Membungkus khusus `/` (`app/(publik)/page.tsx`) dan `/artikel/*` (`app/(publik)/artikel/*`) dengan `CustomCursor`, `Navbar`, `SmoothScroll`, dan `Footer`. Halaman publik tetap **Static/ISR (`revalidate = 60`)**.
3. **Portal SPMB ([app/spmb/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/spmb/layout.tsx)) & Studio CMS ([app/admin/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/admin/layout.tsx)):** Berjalan dengan shell masing-masing (`SpmbPortalShell` dan header Clean Enterprise) tanpa ketergantungan pada shell editorial.

---

## 2. Matriks Host Routing, Redirect & URL Helper (`lib/site-urls.ts` & `proxy.ts`)

Seluruh aturan host berada di [site-urls.ts](file:///Users/rakizu/Development/Project/school/web/lib/site-urls.ts) dan dieksekusi sebelum render oleh [proxy.ts](file:///Users/rakizu/Development/Project/school/web/proxy.ts).

| Kondisi Host Masuk | Path Diminta | Perilaku Baku | Keterangan |
|---|---|---|---|
| `smpit-thoriquljannah.sch.id` (atau `www.`) | `/`, `/artikel/*`, `/admin/*` | Passthrough (`NextResponse.next()`) | Publik bebas auth; `/admin/*` melewati guard `cms_role` |
| `smpit-thoriquljannah.sch.id` | `/spmb` atau `/spmb/...` | **307 Redirect** ke `https://spmb.smpit-thoriquljannah.sch.id/...` | Query string (`?nama=`, `?no=`, `?scan=`) dipertahankan penuh |
| `spmb.smpit-thoriquljannah.sch.id` atau `spmb.localhost` | `/`, `/cek-status`, `/verifikasi` | **Internal Rewrite** ke `/spmb`, `/spmb/cek-status`, `/spmb/verifikasi` + header `x-spmb-host: 1` | URL browser tetap bersih tanpa awalan `/spmb` |
| `spmb.smpit-thoriquljannah.sch.id` atau `spmb.localhost` | `/panitia`, `/panitia/login` | Guard `spmb_role` -> **Rewrite** ke `/spmb/panitia*` + `X-Robots-Tag: noindex, nofollow, noarchive` | Belum login diarahkan ke `/panitia/login` |
| `spmb.smpit-thoriquljannah.sch.id` atau `spmb.localhost` | `/spmb` atau `/spmb/...` | **307 Redirect** ke path tanpa awalan `/spmb` | Mencegah URL ganda `spmb.../spmb/...` |
| `spmb.smpit-thoriquljannah.sch.id` atau `spmb.localhost` | `/admin/*` | **307 Redirect** ke domain utama (`https://smpit-thoriquljannah.sch.id/admin/*`) | Studio CMS hanya dilayani di domain utama |
| `localhost:3000` atau `*.vercel.app` | `/`, `/admin/*`, `/spmb/*` | Berfungsi penuh melalui jalur `/spmb/*` tanpa redirect paksa | Memastikan pengembangan lokal & Preview URL selalu bekerja |

**Aturan Link Anti Hydration Mismatch:**
- Di sisi server ([app/spmb/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/spmb/layout.tsx)), prop `onSpmbHost` dan `schoolHomeUrl` diteruskan ke [SpmbPortalShell.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbPortalShell.tsx) (`useSpmbPortalUrls()`), dan pencocokan tab aktif `isNavActive` mencocokkan baik `/` maupun `/spmb` (dan `/cek-status` maupun `/spmb/cek-status`) agar SSR dan CSR menghasilkan state identik saat di-rewrite.
- Di domain utama ([AdmissionForm.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/AdmissionForm.tsx)), host dibaca lewat `useSyncExternalStore` agar aman dari warning `set-state-in-effect` maupun hydration mismatch.

---

## 3. Kontrak SSO Cookie Lintas-Subdomain (1 Login untuk `/admin` & `/panitia`)

1. **Lingkup Domain Cookie (`getSharedCookieDomain` di [site-urls.ts](file:///Users/rakizu/Development/Project/school/web/lib/site-urls.ts)):**
   - Pada domain produksi (`smpit-thoriquljannah.sch.id`, `www.smpit-thoriquljannah.sch.id`, `spmb.smpit-thoriquljannah.sch.id`), `createServerClient`, `createBrowserClient`, dan `proxy.ts` menetapkan `cookieOptions: { domain: '.smpit-thoriquljannah.sch.id' }`.
   - Pada `localhost`, `spmb.localhost`, `127.0.0.1`, dan `*.vercel.app` (Public Suffix List), `domain` wajib dikembalikan `undefined` (*host-only cookie*). Dilarang keras meng-hardcode `domain: '.vercel.app'`.
2. **Navigasi Lintas-Subdomain dari Admin ke Panitia:**
   - Pintasan **Portal SPMB** pada [AdminHeaderNav.tsx](file:///Users/rakizu/Development/Project/school/web/components/admin/AdminHeaderNav.tsx) dan [PanduanClient.tsx](file:///Users/rakizu/Development/Project/school/web/components/admin/PanduanClient.tsx) wajib memakai elemen `<a href="/spmb/panitia">` (navigasi dokumen penuh), **bukan** `<Link>`, agar perpindahan dari `smpit-thoriquljannah.sch.id` ke `spmb.smpit-thoriquljannah.sch.id` tidak memicu request client RSC lintas-origin (CORS) dan langsung membawa cookie `.smpit-thoriquljannah.sch.id`.

---

## 4. Kontrak Saklar Mode Persiapan Portal SPMB

Untuk mengunci akses formulir publik selama perbaikan berlangsung tanpa men-deploy ulang aplikasi:

1. **Penyimpanan Pengaturan (`spmb_academic_years.school_settings`):**
   - `mode_persiapan` (`boolean`, default `false`)
   - `pesan_persiapan` (`string`, maksimal `400` karakter)
   - Dikelola langsung oleh peran `ADMIN` melalui panel **Status Publikasi Portal SPMB** pada tab **Gelombang & Pengaturan** di [WavesAndSchoolsTabs.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/panitia/WavesAndSchoolsTabs.tsx) (`PATCH /api/spmb/panitia/settings`).
2. **Perilaku Saat `mode_persiapan = true`:**
   - **Beranda (`#daftar` di [AdmissionForm.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/AdmissionForm.tsx)):** Menampilkan badge `Portal SPMB sedang dalam persiapan`, pesan `pesan_persiapan`, dan tombol WhatsApp resmi tanpa merender form pra-isi.
   - **Halaman `/spmb` & `/spmb/cek-status` untuk Pengunjung Umum:** Memeriksa `getOptionalCommitteeSession()` ([lib/spmb/auth.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/auth.ts)). Tanpa sesi panitia aktif, kedua halaman hanya merender [SpmbMaintenanceCard.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/SpmbMaintenanceCard.tsx) tanpa `SpmbWizard`, tanpa form Cek Status, dan tanpa dialog onboarding orang tua.
   - **API Pendaftaran (`POST /api/spmb/submit`):** Mengembalikan `HTTP 503 Service Unavailable` apabila `mode_persiapan === true` dan pemanggil tidak memiliki sesi panitia aktif.
   - **Mode Pratinjau Panitia (`/spmb` & `/spmb/cek-status` dengan Sesi Panitia Aktif):** Menampilkan `SpmbPreviewBanner` penanda pratinjau sambil tetap membuka `SpmbWizard`, `SpmbCheckStatusClient`, dan `POST /api/spmb/submit` secara penuh untuk uji coba internal panitia.
   - **QR Verifikasi (`/verifikasi`):** Tetap aktif selama masa perbaikan agar kartu bukti PDF yang sudah ada tetap dapat diverifikasi.

---

## 5. Kompatibilitas QR Code PDF F4

- [lib/spmb/pdf-f4.ts](file:///Users/rakizu/Development/Project/school/web/lib/spmb/pdf-f4.ts) dan [StepReviewAndSuccess.tsx](file:///Users/rakizu/Development/Project/school/web/components/spmb/wizard/StepReviewAndSuccess.tsx) menghasilkan tautan QR sesuai host aktif:
  - Pada subdomain `spmb.smpit-thoriquljannah.sch.id` -> `https://spmb.smpit-thoriquljannah.sch.id/verifikasi?scan=...`
  - Pada localhost/preview -> `${origin}/spmb/verifikasi?scan=...`
- Tautan cetak lama berformat `https://smpit-thoriquljannah.sch.id/spmb/verifikasi?scan=...` otomatis di-redirect `307` oleh `proxy.ts` ke `https://spmb.smpit-thoriquljannah.sch.id/verifikasi?scan=...`.

---

## 6. SOP Aktivasi Produksi (Vercel & JagoanHosting)

1. **Environment Variables (Opsional, sudah punya default aman):**
   - `NEXT_PUBLIC_ROOT_DOMAIN=smpit-thoriquljannah.sch.id`
   - `NEXT_PUBLIC_SPMB_SUBDOMAIN_ENABLED=true` (set ke `'false'` sementara hanya jika kode ingin di-deploy sebelum DNS `spmb.` dikonfigurasi).
2. **Vercel Project Domains (1 Proyek yang Sama):**
   - Tambahkan `smpit-thoriquljannah.sch.id` (dan `www.`) serta `spmb.smpit-thoriquljannah.sch.id` pada **Project Settings -> Domains**. Pastikan `spmb.smpit-thoriquljannah.sch.id` tidak disetel redirect ke apex domain, melainkan langsung terhubung ke deployment production yang sama.
3. **DNS JagoanHosting:**
   - Buat record `CNAME` untuk subdomain `spmb` menuju target host DNS yang ditampilkan Vercel (`cname.vercel-dns.com` atau target spesifik proyek Vercel).
4. **Prosedur Go-Live SPMB:**
   - Selama masa perbaikan, biarkan `mode_persiapan = true` (disetel awal oleh [scripts/sync-release-readiness.mjs](file:///Users/rakizu/Development/Project/school/web/scripts/sync-release-readiness.mjs)).
   - Saat siap dibuka untuk masyarakat: masuk ke `https://spmb.smpit-thoriquljannah.sch.id/panitia`, lengkapi rekening bank, nominal, sekolah asal, dan buat minimal `1` gelombang `BUKA` pada tab **Gelombang & Pengaturan**, lalu ubah status ke **Tayang Publik (Terbuka)** dan klik **Simpan Status Portal**.

---

## 7. Checklist Verifikasi Wajib Sebelum Rilis

```bash
npx eslint app components/layout components/sections components/spmb components/admin/AdminHeaderNav.tsx components/admin/PanduanClient.tsx components/admin/TeamManagementClient.tsx lib proxy.ts scripts/sync-release-readiness.mjs
npx tsc --noEmit
rm -rf .next && npm run build
```

Pastikan pada output `next build` rute `/` tetap berjenis `○ (Static)` (ISR `1m`) dan `/artikel/[id]` tetap `● (SSG)`.
