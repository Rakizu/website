# Public & Editorial Frontend Canonical Contract (`SMP IT Thoriqul Jannah`)

Dokumen ini merupakan sumber kebenaran baku (*Single Source of Truth*) untuk arsitektur halaman publik (`app/(publik)/` pada `/` dan `/artikel/[id]`), sistem pramuatan gerbang & hero, navigasi tirai tersinkron gambar, ruang baca artikel modular (`/artikel/[id]`), guardrail performa 60fps, serta standar `/antislop` pada [web](file:///Users/rakizu/Development/Project/school/web/). Kontrak **Jalur 1 (SPMB)** terpisah di [SPMB_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/SPMB_CANONICAL_CONTRACT.md), **Jalur 2/3 (CMS & Cloudinary)** di [CMS_CLOUDINARY_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/CMS_CLOUDINARY_CANONICAL_CONTRACT.md), dan kontrak **Subdomain 1 Pintu & SSO Cookie** di [DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md](file:///Users/rakizu/Development/Project/school/web/DOMAIN_SUBDOMAIN_SSO_CANONICAL_CONTRACT.md).

---

## 1. Topologi Wilayah Publik & Ruang Baca Artikel

```mermaid
flowchart LR
  subgraph Edge["Edge, Layout Global, & Konfigurasi"]
    Vercel["vercel.json (regions: sin1 Singapura + Cron Daily Keepalive)"]
    RootLayout["app/layout.tsx (Font + Head Pre-paint tj-gate-skip + Shell Global)"]
    Smooth["SmoothScroll.tsx (1 Lenis Persisten [isDisabledRoute])"]
    Nav["Navbar.tsx (Dropdown State + 2-Phase Wave Curtain)"]
  end

  subgraph Home["Beranda Publik (app/page.tsx, ISR 60s)"]
    Gate["GatePageV4.tsx (12h Cache + Safe Sync __gateActive)"]
    Hero["HeroCinematicV2.tsx (Zero-Blank Hydration + Tab Pilar)"]
    Sections["StoryVisionMission -> EditorialTeachers -> CurriculumTree -> Ekskul -> FacilityGrid -> HallOfFameCrown"]
    Highlight["ArticleHighlight.tsx (CurtainLink + preloadImage)"]
    FormCTA["AdmissionForm.tsx -> /spmb"]
  end

  subgraph Article["Ruang Baca Artikel Modular (/artikel/*)"]
    ArtLayout["app/artikel/layout.tsx (ISR 60s + listCmsArticles publishedOnly)"]
    Shell["ArticleReaderShell.tsx (IslamicPattern fixed 100dvh + ResizeObserver Bar + 44px Kembali + ArticleExplore + Prev/Next)"]
    ArtPage["app/artikel/[id]/page.tsx (generateMetadata + Wide 1400px Hero + Kertas #FDFCFA)"]
    ArtBody["ArticleContent.tsx (Pure SSR Server Component, text-left)"]
  end

  RootLayout --> Smooth
  RootLayout --> Nav
  RootLayout --> Home
  RootLayout --> ArtLayout
  ArtLayout --> Shell
  Shell --> ArtPage
  ArtPage --> ArtBody
  Highlight -->|"Curtain + img.decode()"| ArtLayout
  Nav -->|"jumpToHashAfterRoute('/#artikel')"| Home
```

---

## 2. Kontrak Pramuatan Gerbang (`GatePageV4`) & Hidrasi `HeroCinematicV2`

1. **Pre-Paint Synchronous Skip (`app/layout.tsx`):** Skrip inline di `<head>` memeriksa `sessionStorage.getItem('hasPreloaded_v4') === 'true'` serta `localStorage.getItem('hasPreloaded_ts_v4')` dengan masa berlaku **12 jam (`43_200_000 ms`)** sebelum cat pertama. Bila masih berlaku, skrip menempelkan class `tj-gate-skip` pada `<html>` dan mengisi ulang `sessionStorage` agar pembukaan tab baru maupun hard refresh langsung menyembunyikan overlay gerbang lewat CSS (`app/globals.css`).
2. **Penjaga Hidrasi React 19:** [GatePageV4.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/GatePageV4.tsx) (`getPreloadSnapshot()`) dan [HeroCinematicV2.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/HeroCinematicV2.tsx) wajib membaca status cache secara langsung di dalam `useGSAP` / `useEffect` (tidak hanya mengandalkan state render awal SSR `false`).
3. **Larangan Blanking Ulang pada Kunjungan Berulang:** Pada kunjungan ke-2 atau hard refresh dalam 12 jam, `GatePageV4` dilarang menyetel `window.__gateActive = true`, wajib langsung memicu `gate:complete`, dan `HeroCinematicV2` mempertahankan judul `<h1>`, CTA, tab pilar, serta gambar courtyard pada `opacity: 1` sejak frame pertama tanpa menunggu timer fallback `7000ms`.

---

## 3. Kontrak Navigasi Navbar & Two-Phase Image-Synced Wave Curtain

### 3.1 Dropdown Desktop Bebas Stuck (`Navbar.tsx`)
- Visibilitas submenu desktop (`Profil`, `Program`) **dilarang** memakai CSS `group-focus-within` karena klik tautan anchor dalam halaman yang sama menahan `:focus` di dalam elemen induk dan membuat submenu stuck terbuka setelah kursor meninggalkan navbar.
- Dropdown dikontrol penuh oleh state `activeDropdown` (`onMouseEnter` / `onMouseLeave` tiap `[data-nav-item]` dan `<nav>`, `pointer-events-none` saat tertutup), dipisah dari klik pointer lewat pengecekan `:focus-visible` khusus navigasi keyboard `Tab`, memanggil `e.currentTarget.blur()` + `setActiveDropdown(null)` pada `handleNav`, serta menutup otomatis lewat `Escape` (mengembalikan fokus ke `[data-dropdown-trigger]` tanpa membuka ulang panel), klik luar (`pointerdown`), dan `window.blur`.

### 3.2 Transisi Tirai Tersinkron Gambar (`CurtainLink.tsx` & `Navbar.tsx`)
- **Prapemuatan Proaktif:** [CurtainLink.tsx](file:///Users/rakizu/Development/Project/school/web/components/ui/CurtainLink.tsx) menerima `preloadImage?: string`, menjalankan `router.prefetch(href)` serta pramuatan `new window.Image()` (`decoding = 'async'`) pada `onMouseEnter`, `onFocus`, dan `onClick`.
- **Dua Fase Eksekusi Tirai (`Navbar.tsx`):**
  1. **Fase 1 (`Drop`):** Menurunkan panel ganda GPU (`bg-navy` lalu `bg-dark-ink-2`, `~490ms`) sekaligus memicu `router.prefetch()` dan `warmHeroImage(preloadImage)`.
  2. **Tahan di Balik Tirai (`waitForRouteAndHero`):** Setelah layar tertutup, eksekusi `router.push()` dan tunggu sampai `window.location.pathname` cocok dengan rute tujuan **dan** gambar utama tujuan (`img[data-curtain-hero="<targetPath>"]`) memiliki `complete && naturalWidth > 0` serta selesai `img.decode()` (dengan batas pengaman maksimum **`1800ms`** agar koneksi lambat tidak mengunci tirai).
  3. **Fase 2 (`Lift`):** Mengangkat tirai ke bawah hanya setelah gambar & DOM rute baru siap, lalu memanggil `lenis.resize()`, `lenis.start()`, dan `ScrollTrigger.refresh()`.
- **Lompatan Lintas Halaman ke Beranda (`/#artikel`):** Saat kembali dari `/artikel/[id]` ke `/#artikel`, `jumpToHashAfterRoute` wajib menyetel cache skip gerbang (`tj-gate-skip`), lalu memanggil `activeLenis?.resize?.()` dan `ScrollTrigger.refresh()` sebelum `scrollTo(el, { immediate: true, force: true })` (plus re-snap singkat setelah track sticky beranda selesai terhitung) agar posisi gulir tidak terpotong batas tinggi halaman sebelumnya.

---

## 4. Kontrak Ruang Baca Artikel Modular "1 Kertas" (`/artikel/*`)

1. **Shell Persisten di Segment Layout (`app/artikel/layout.tsx` & `ArticleReaderShell.tsx`):**
   - [app/artikel/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/artikel/layout.tsx) adalah Server Component (`revalidate = 60`) yang membaca ringkasan artikel terbit (`listCmsArticles({ publishedOnly: true })`) sekali untuk mengisi [ArticleReaderShell.tsx](file:///Users/rakizu/Development/Project/school/web/components/artikel/ArticleReaderShell.tsx).
   - Shell ini tidak di-unmount saat berpindah antar-artikel (`/artikel/ar1` <-> `/artikel/ar2`): tetap menjaga latar [IslamicPattern.tsx](file:///Users/rakizu/Development/Project/school/web/components/ui/IslamicPattern.tsx) (`fixed` `100dvh`), progress bar pasif berbasis `ResizeObserver` + `requestAnimationFrame` (`scale3d`), tombol navigasi kembali (`Kembali ke Berita`, min `44px`, tampil di mobile & desktop), grid [ArticleExplore.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/ArticleExplore.tsx) (menyaring artikel aktif lewat `useParams().id`), serta banner `Sebelumnya` / `Selanjutnya` yang menyatu rapat dengan `Footer` global tanpa celah `pb-32`.
   - Tidak ada `app/artikel/[id]/loading.tsx` agar Next.js 16 mem-prefetch halaman artikel statis/ISR secara utuh dan transisi tetap dikawal murni oleh tirai tersinkron gambar.
2. **Halaman Detail Modular (`app/artikel/[id]/page.tsx` & `ArticleContent.tsx`):**
   - Mengekspor `generateMetadata` dinamis, `generateStaticParams` (`publishedOnly: true`), `dynamicParams = true`, serta `React.cache()` untuk `getCmsArticleById(id)`.
   - Mempertahankan foto sampul lebar elegan (`max-w-[1400px]`, `h-[44vh] sm:h-[54vh] md:h-[68vh]`, `rounded-2xl md:rounded-3xl`, `priority`, `loading="eager"`, `fetchPriority="high"`, `data-curtain-hero`) tepat di atas lembaran kertas fokus `#FDFCFA` (`bg-card-bg border border-ink/10 rounded-2xl md:rounded-3xl max-w-4xl`).
   - [ArticleContent.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/ArticleContent.tsx) berjalan sebagai **Server Component murni** (bebas GSAP `ScrollTrigger` maupun loop `IntersectionObserver` per paragraf saat scroll), memakai perataan kiri natural (`text-left`) tanpa `text-justify`.
3. **Kewajiban Invalidasi Layout:** Seluruh mutasi artikel pada `/api/artikel` (`POST`) dan `/api/artikel/[id]` (`PUT`, `DELETE`) wajib memanggil `revalidatePath('/artikel', 'layout')` bersama `revalidatePath('/')` dan `revalidatePath('/artikel/' + id)`.

---

## 5. Kontrak Performa 60fps, Antislop, & Kebersihan Workspace

1. **Single Persistent Lenis (`SmoothScroll.tsx`):** Dependency inisialisasi hanya `[isDisabledRoute]`, menjaga satu instance `Lenis` (`lerp: 0.09`, `smoothWheel: true`) aktif di seluruh rute publik dan hanya mati di `/admin/*`, `/spmb/*`, atau `prefers-reduced-motion: reduce`.
2. **Guardrail Animasi & Komposisi GPU:**
   - Dilarang animasi layout (`width`, `height`, `top`, `left`); gunakan `transform` (`scale3d`, `scale-x`, `translate3d`) dan `opacity` dengan properti transisi eksplisit (dilarang `transition-all` pada komponen publik aktif).
   - Dilarang GSAP `pin: true` (gunakan CSS Sticky Track dengan tinggi eksplisit).
   - Dilarang `backdrop-blur` di atas elemen/track scroll (termasuk tombol tutup modal galeri [EkskulNonAkademik.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/EkskulNonAkademik.tsx)), dilarang overlay fixed penuh pada root `app/layout.tsx`, dan motif `IslamicPattern` pada ruang baca dibatasi ke `1` viewport (`fixed inset-0 h-[100dvh]`).
3. **Standar Tipografi, A11y, Konten Dinamis & Antislop:**
   - Tepat satu `<h1>` semantik per halaman (`HeroCinematicV2` di beranda, judul artikel di `/artikel/[id]`); watermark/sampul buku [HallOfFameCrown.tsx](file:///Users/rakizu/Development/Project/school/web/components/sections/HallOfFameCrown.tsx) memakai `<p>`/`<span aria-hidden>` tanpa `animate-pulse` dekoratif.
   - **Zero Static / Mock / Unsplash Fallbacks:** Metadata halaman ([app/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/layout.tsx), [app/artikel/[id]/page.tsx](file:///Users/rakizu/Development/Project/school/web/app/artikel/%5Bid%5D/page.tsx), [app/spmb/layout.tsx](file:///Users/rakizu/Development/Project/school/web/app/spmb/layout.tsx)) memakai `generateMetadata()` dinamis dari CMS/SPMB. Seluruh komponen section (`StoryVisionMission`, `EditorialTeachers`, `FacilityGrid`, `EkskulAkademik`, `EkskulNonAkademik`, `HallOfFameCrown`, `ArticleHighlight`, `AdmissionForm`, `Navbar`, `Footer`) dilarang menyimpan URL Unsplash, `mockPhotos`, `fallbackMainImages`, `fallbackDriftImages`, placeholder fiktif, maupun nomor WhatsApp hardcoded.
   - **Auto-Hide Koleksi Kosong & Copy Dinamis:** [lib/cms/repository.ts](file:///Users/rakizu/Development/Project/school/web/lib/cms/repository.ts) (`getPublicSectionAvailability()`) menghitung ketersediaan koleksi live sehingga section beranda yang berisi `0` data tidak dirender (`return null`) dan anchor terkait otomatis tersaring dari `Navbar` maupun `Footer`. Tajuk tiap section dan konfigurasi footer dikontrol penuh melalui kunci `section_copy` dan `footer_config` di `/admin/konten`.
   - Ukuran teks navigasi, kontrol utama, dan metadata publik minimal `13px - 14px` (target sentuh min `44px x 44px`, `0px` horizontal overflow di `390x844`), bebas karakter em-dash (`—`) pada seluruh teks UI, serta mematuhi kontras WCAG 2.2 AA (`>= 4.5:1` teks normal, `>= 3.0:1` teks besar, misalnya `#704E10/#FCF5E5 = 6.94:1` dan `#5C3D2E/#FCF5E5 = 8.94:1` pada lembaran kitab).
4. **Higiene Repositori & Infrastruktur:**
   - Vercel region dikunci ke Singapura (`sin1`) melalui [vercel.json](file:///Users/rakizu/Development/Project/school/web/vercel.json) dengan script build standar `next build` (Turbopack) pada [package.json](file:///Users/rakizu/Development/Project/school/web/package.json).
   - Dilarang meninggalkan berkas `.bak`/`.base`, komponen eksperimen yatim (`0` import), rute uji `/test-*` di build produksi, paket NPM menganggur (`three`, `@react-three/*`, `react-pageflip`), maupun residu variabel environment non-aktif di `.env.example` / `.env.local`.
