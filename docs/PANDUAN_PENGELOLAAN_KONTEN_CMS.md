# Panduan Pengelolaan Konten Website SMPIT Thoriqul Jannah (Studio CMS)

Dokumen ini ditujukan untuk operator dan staf pengelola konten sekolah agar dapat memperbarui teks, gambar, berita, dan data sekolah secara aman melalui Studio CMS di alamat `/admin`.

---

## 1. Akses Masuk & Perbedaan Hak Akses (RBAC)

Masuk ke Studio CMS melalui halaman `/admin/login`. Sistem memiliki dua tingkat peran akun:

| Peran | Menu yang Bisa Diedit | Akses yang Dibatasi |
|---|---|---|
| **Publisher (Admin)** | Seluruh menu (`/admin/artikel`, `/admin/ekskul`, `/admin/prestasi`, `/admin/guru`, `/admin/fasilitas`, `/admin/identitas`, `/admin/konten`) | Tidak ada batasan mutasi konten |
| **Writer (Penulis)** | Menulis, mengedit, dan menghapus artikel (`/admin/artikel`), serta mengunggah foto artikel | Hanya dapat melihat (mode baca saja) menu Identitas dan Konten; tidak dapat mengubah data master |

**Catatan sesi:** Cookie `tj_session` melindungi seluruh panel admin. Untuk keluar secara aman, selalu tekan tombol **Keluar** di pojok kanan atas (`POST /api/auth/logout`).

---

## 2. Peta Bagian Website vs Menu CMS

| Bagian pada Website Publik | Menu Pengelolaan di Admin | Keterangan Utama |
|---|---|---|
| **Gerbang Pembuka (`Gate`), Tajuk Utama (`Hero`), 4 Pilar Target Lulusan, Logo & Foto Hero** | `/admin/identitas` | Mengubah nama sekolah, NPSN, alamat, jam operasional, tagline, kuota, tahun ajaran aktif, logo, foto Hero, dan keempat pilar motto (`Sholeh`, `Mandiri`, `Kreatif`, `Berprestasi`) |
| **Visi & Misi (`#visi`), Kurikulum Terpadu (`#kurikulum`), Formulir SPMB (`#daftar`) & Email Footer** | `/admin/konten` | Mengubah 5 baris narasi Visi & Misi + foto pendamping, jadwal sesi kurikulum harian, nomor WhatsApp tujuan pendaftaran SPMB, dan email resmi sekolah |
| **Para Pendidik (`#guru`)** | `/admin/guru` | Menambah, memperbarui, dan menghapus profil guru, mata pelajaran, kutipan, serta foto potret |
| **Ekstrakurikuler Akademik & Non-Akademik (`#ekskul-akademik`, `#ekskul-non-akademik`)** | `/admin/ekskul` | Memilih kategori `Akademik` atau `Non-Akademik`, foto sampul utama, deskripsi singkat, dan galeri foto kegiatan |
| **Fasilitas Sekolah (`#fasilitas`)** | `/admin/fasilitas` | Mengelola kartu bento fasilitas utama sekolah (Masjid, Laboratorium, Perpustakaan, dan lain-lain) |
| **Hall of Fame / Kitab Prestasi (`#hall-of-fame`)** | `/admin/prestasi` | Mengelola torehan prestasi siswa (nama siswa, judul kejuaraan, tingkat, tahun, kutipan, dan foto) yang tampil di kitab lipat interaktif |
| **Cerita & Kabar Terbaru (`#artikel` & `/artikel/[id]`)** | `/admin/artikel` | Menulis, menjadwalkan status `Draft`/`Published`, mengelola tags, foto sampul, dan membaca pratinjau real-time |

---

## 3. Aturan Standar Gambar & Unggahan

- **Format diizinkan:** `.png`, `.jpg` / `.jpeg`, atau `.webp`.
- **Ukuran maksimal:** `5 MB` per file. Sistem memvalidasi *magic bytes* file secara otomatis di server untuk keamanan.
- **Lokasi penyimpanan:** Berkas yang diunggah lewat panel Admin otomatis tersimpan di folder `public/uploads/` dan dapat langsung dipakai tanpa mengetik ulang URL secara manual.
- **Rasio yang disarankan:**
  - Foto Utama Hero (`#hero`) dan Visi & Misi (`#visi`): orientasi vertikal `4:5` atau `3:4` (lebar minimal `800 px`).
  - Logo Sekolah: format `.png` transparan resolusi cukup (`>= 256 x 256 px`).
  - Gambar Artikel, Fasilitas, dan Ekskul: orientasi landscape `4:3` atau `16:9` (lebar `800 - 1400 px`).

---

## 4. Cara Menulis & Menerbitkan Artikel yang Rapi

1. Buka `/admin/artikel` lalu klik **Tulis Baru** (atau **Edit** pada artikel yang ada).
2. Lengkapi judul, kategori (`Edukasi`, `Berita`, atau `Kegiatan`), penulis, dan gambar utama.
3. Pada editor isi artikel, Anda dapat menggunakan dua fitur bantu dari toolbar:
   - **Kutipan (`>` / Blockquote):** Memformat hadits atau kutipan tokoh secara miring dengan garis tepi emas.
   - **Mutiara Hikmah (`💡`):** Menambahkan kotak sorotan bernuansa biru royale Model 1 untuk nasihat utama.
   - **Pemisah Paragraf:** Sisipkan satu baris kosong (`Enter` dua kali) antarparagraf. Paragraf pertama otomatis mendapat huruf awal besar (*Drop Cap*) di halaman pembaca.
4. Periksa panel kanan (**Pratinjau Publik Real-time**) untuk memastikan ejaan, gambar inline, dan tag sudah rapi sesuai tampilan pembaca website.
5. Gunakan status **`Draft`** bila artikel masih disunting dan ubah ke **`Published`** saat siap ditayangkan ke publik (`/` dan `/artikel/[id]`).

---

## 5. Daftar Periksa Pembaruan Tahun Ajaran / Masa SPMB

Saat membuka pendaftaran siswa baru untuk tahun ajaran baru:
1. Buka `/admin/identitas`:
   - Perbarui kolom **Tahun Ajaran** (contoh: `2027/2028`). Perubahan ini otomatis memperbarui badge Hero, Gate pembuka, dan tombol **`Daftar SPMB ...`**.
   - Sesuaikan **Kuota Siswa Baru** bila berubah.
2. Buka `/admin/konten`:
   - Perbarui **Subjudul Penerimaan Siswa Baru** pada panel **Formulir SPMB (#daftar)**.
   - Verifikasi **WhatsApp Panitia (Format 628...)** menggunakan angka tanpa spasi, tanda `+`, atau tanda hubung (contoh: `6285326999906`).
   - Pastikan **Email Resmi Footer** aktif dan benar.
3. Simpan perubahan lalu buka halaman utama publik dan uji klik tombol **Daftar SPMB** serta kirim simulasi formulir ke WhatsApp untuk memastikan nomor tujuan tepat.

---

## 6. Penyimpanan Data & Prosedur Backup Berkala

- Seluruh data terstruktur website tersimpan di [content/data.json](file:///Users/rakizu/Development/Project/school/web/content/data.json), sedangkan gambar unggahan admin berada di folder `public/uploads/`.
- Sistem tidak menggunakan layanan Sanity jarak jauh; seluruh proses penyuntingan tersinkron langsung di server web aplikasi (`Node.js` dengan izin tulis disk).
- **Rekomendasi backup:** Salin file `content/data.json` dan folder `public/uploads/` minimal sepekan sekali (atau sebelum memperbarui kode server/aplikasi) ke penyimpanan cadangan terpisah.
