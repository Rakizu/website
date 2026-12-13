<!-- SPDX-License-Identifier: MIT -->
# EXCat Canonical Assets Contract (`excat/v1`)

Dokumen ini mengunci standar penamaan, struktur folder Cloudinary, pemetaan `resource_type`, deduplikasi `etag`, serta kebijakan **Zero Code-Synthesis** untuk seluruh aset organik EXCat (`public/excat-assets-manifest.json`).

---

## 1. Namespace & Pohon 32 Folder Kanonik di Cloudinary

Seluruh aset EXCat diisolasi penuh di bawah prefix root **`excat/v1`** (terpisah total dari namespace CMS sekolah `smpit-tj/web`).

| Domain | Resource Type | Format Web-Safe | Subkategori (32 Leaf Folders) |
|---|---|---|---|
| `sfx` | `video` | `.mp3` (128k) | `excat/v1/audio/sfx/{transition,cinematic,impact,ui,comedy,foley,ambience,musical,action,horror,animal,scifi,traffic}` (13) |
| `lut` | `raw` | `.cube` / `.xmp` | `excat/v1/lut/cube/{cinematic,film,camera-log,pack}` + `excat/v1/lut/xmp/hdr` (5) |
| `overlay` | `video` | `.mp4` (H.264 `<=1080p`) | `excat/v1/overlay/{flare,film,matte}` (3) |
| `greenscreen` | `video` | `.mp4` (H.264 `<=1080p`) | `excat/v1/greenscreen/{arrows,icons,effects}` (3) |
| `background` | `video` | `.mp4` (H.264 `<=1080p`) | `excat/v1/background/{loop,grid,standard,intro-outro}` (4) |
| `sticker` | `image` (`.png`/`.gif`) / `video` (`.mov` -> awebp) | `.webp` | `excat/v1/sticker/{animated,png,icons,highlights}` (4) |

---

## 2. Grammar & Regex Validasi Ketat

- **Slug Rules:** lowercase ASCII `[a-z0-9-]`, karakter non-alfanumerik diganti `-`, bebas `--`, maks. `40` karakter (`sanitizeAssetSlug`).
- **Hash Deterministik (`id8`):** `sha256(driveFileId || localRelPath).slice(0, 8)` (atau SHA-256 konten untuk aset lokal).
- **Canonical Asset ID:** `<domain>:<subcategory>:<slug>-<id8>`
  ```regex
  /^(sfx|lut|overlay|greenscreen|background|sticker):[a-z0-9-]+:[a-z0-9-]{1,40}-[a-f0-9]{8}$/
  ```
- **Canonical Cloudinary `public_id`:**
  - Media (`image`/`video`): `excat/v1/<path>/<slug>-<id8>` (tanpa ekstensi).
  - Raw (`lut/cube`, `lut/xmp`): `excat/v1/<path>/<slug>-<id8>.(cube|xmp)` (ekstensi wajib untuk raw delivery).
  ```regex
  /^excat\/v1\/(audio\/sfx|lut\/(cube|xmp)|overlay|greenscreen|background|sticker)\/[a-z0-9-]+\/[a-z0-9-]{1,40}-[a-f0-9]{8}(\.(cube|xmp))?$/
  ```

---

## 3. Kebijakan Zero-Synthesis & Deduplikasi

1. **Zero Oscillator / Procedural Art:** Dilarang menyintesis SFX dari `Math.sin` / noise (`synthesizeSfxById`, `synthesizeBuiltInSfx`) maupun menggambar stiker dekoratif prosedural di kode.
2. **Alat Fungsional Non-Stiker:** Hanya 3 overlay fungsional (`stk:blur-box`, `stk:pixel-bar`, `stk:audio-spectrum`) yang dipertahankan terpisah di `FUNCTIONAL_OVERLAY_SHAPES`.
3. **ETag Deduplication & Filtering:**
   - Buang otomatis sebelum upload: `._*`, `.DS_Store`, `.ffx`, `.look`, `.rar`, `.zip`, `.txt`, `.ai`, `.eps`, folder kosong, serta file di luar limit Cloudinary Free Tier (`> 10 MB` image/raw, `> 100 MB` video/audio).
   - Duplikat biner (`etag` identik di domain yang sama) dihancurkan dari Cloudinary segera dan digabungkan `legacyId`-nya di manifest.
4. **MIT Boundary & CORS:** `lib/excat/` tidak boleh mengimpor `@/lib/cloudinary`. Seluruh asset diunduh via `fetch(url, { mode: 'cors' })` + cache persisten berjenjang eksklusif (**Shared Local Vault** `.excat-vault-meta.json` jika di-mount lintas browser Chromium, atau **OPFS** `cache/assets/<etag>` sebagai fallback tanpa duplikasi tulis ganda), dengan bounded RAM LRU (`<= 2 MB`/item, max `50 MB`) dan lazy `FileSystemFileHandle.getFile()` untuk video.
