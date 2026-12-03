# Panduan Pengelolaan Konten Website & SPMB SMP IT Thoriqul Jannah

Dokumen ini menjadi pegangan praktis bagi admin, tim redaksi, dan panitia penerimaan siswa baru dalam mengoperasikan Studio CMS (`/admin`) serta Portal SPMB (`/spmb` dan `/spmb/panitia`).

---

## Bagian A: Panduan Pengelolaan Konten Website (Studio CMS `/admin`)

### 1. Akses Masuk & Peran Akun (RBAC)

Masuk ke Studio CMS melalui alamat rahasia `/admin/login` menggunakan **Username atau Email** dan kata sandi akun staf yang terdaftar di Supabase Auth. Seluruh panel dilindungi oleh cookie sesi terenkripsi dan header `noindex`.

| Peran Akun | Menu yang Dapat Diakses | Batasan Keamanan |
|---|---|---|
| **Publisher (Admin)** | Seluruh menu CMS (`Artikel`, `Ekskul`, `Prestasi`, `Pendidik`, `Fasilitas`, `Identitas`, `Konten`, `Tim & Akun`, `Profil Saya`, `Panduan`) + pintasan `Portal SPMB` bila memiliki akses panitia | Kontrol penuh mutasi data dan penerbitan |
| **Writer (Penulis)** | `Artikel` (`/admin/artikel`), `Profil Saya` (`/admin/profil`), dan `Panduan` (`/admin/panduan`) | Hanya bisa menyunting naskah berstatus `Draft`, hanya boleh mengunggah gambar slot artikel, tidak bisa menghapus entri atau menerbitkan ke `Published` |

**Catatan keamanan:** Selalu klik tombol **Keluar** (`POST /api/auth/logout`) di pojok kanan atas setelah selesai bekerja di perangkat bersama.

### 2. Tur Pengenalan Awal & Menu Panduan

Saat pertama kali membuka Studio CMS di sebuah perangkat, aplikasi menampilkan dialog tur pengenalan singkat berbentuk kartu geser (*swipeable onboarding*), mirip aplikasi mobile:
- **Publisher** melihat 6 kartu panduan alur CMS.
- **Writer** melihat 4 kartu panduan fokus penulisan artikel.
- Anda bisa menggeser ke kiri/kanan pada layar sentuh, menekan **Lanjut** atau **Kembali**, atau menekan **Lewati**.
- Kapan saja Anda membutuhkan panduan ulang, buka menu **Panduan** (`/admin/panduan`) lalu klik tombol **Lihat Tur Pengenalan Lagi**.

### 3. Peta Halaman Web Publik vs Menu Studio CMS

Seluruh bagian website utama (`/`) membaca data langsung dari Supabase CMS, Cloudinary Media CDN, dan data live SPMB. Tidak ada lagi foto contoh statis atau teks pengisi fiktif di kode tampilan publik.

**Aturan section kosong:** Jika salah satu koleksi (misalnya `Pendidik`, `Fasilitas`, `Ekskul Akademik`, `Ekskul Non-Akademik`, `Prestasi`, atau `Artikel Published`) belum memiliki satu pun data aktif, bagian tersebut **otomatis disembunyikan** dari halaman beranda serta tautannya dihapus dari menu `Navbar` dan `Footer` agar pengunjung tidak menemui bagian kosong.

| Bagian Website Publik | Menu Pengelolaan | Data yang Diatur |
|---|---|---|
| **Gerbang Pembuka (`Gate`), Hero (`#hero`), 4 Pilar Motto** | `/admin/identitas` | Nama sekolah, NPSN, alamat, jam operasional, tagline, logo sekolah, foto Hero, tahun ajaran, dan 4 pilar (`Sholeh`, `Mandiri`, `Kreatif`, `Berprestasi`) |
| **Visi & Misi (`#visi`), Kurikulum (`#kurikulum`), Tajuk Section & Footer** | `/admin/konten` | 5 baris narasi Visi-Misi + gambar pendamping, jadwal Full Day School, teks judul/eyebrow untuk tiap section beranda, tautan WhatsApp, Instagram, YouTube, Facebook, TikTok, dan hak cipta footer |
| **Para Pendidik (`#guru`)** | `/admin/guru` | Nama pendidik, peran/mata pelajaran, kutipan singkat, dan foto potret |
| **Fasilitas Sekolah (`#fasilitas`)** | `/admin/fasilitas` | Nama fasilitas, kategori, deskripsi, dan foto bangunan/ruang |
| **Ekstrakurikuler (`#ekskul-akademik` & `#ekskul-non-akademik`)** | `/admin/ekskul` | Kategori `Akademik` atau `Non-Akademik`, deskripsi singkat, sampul utama, dan galeri kegiatan |
| **Kitab Prestasi (`#hall-of-fame`)** | `/admin/prestasi` | Nama siswa, judul kejuaraan, tingkat lomba, tahun, kutipan, dan foto |
| **Cerita & Kabar Terbaru (`#artikel` & `/artikel/[id]`)** | `/admin/artikel` | Berita kegiatan atau artikel edukasi beserta kategori, tags, penulis, sampul, dan isi artikel |
| **Penerimaan Siswa Baru (`#daftar`)** | `/admin/konten` + `/spmb/panitia` | Judul, deskripsi singkat, dan email kontak diatur lewat `/admin/konten`; gelombang aktif, kuota tersisa, serta nomor WhatsApp tim pelayanan mengikuti status langsung dari `/spmb/panitia` |

**Catatan koleksi cadangan:** Tabel `cms_alumni` di database sudah disiapkan untuk pengembangan fitur **Alumni Berprestasi** pada tahap berikutnya dan sengaja belum ditampilkan di halaman publik saat ini.

### 4. Cara Menulis & Menerbitkan Artikel

1. Buka `/admin/artikel` lalu klik **Tulis Baru**, atau klik tombol edit pada artikel yang sudah ada. Gunakan kotak pencarian serta filter **Semua / Published / Draft** untuk menemukan naskah dengan cepat.
2. Lengkapi judul, kategori (`Edukasi`, `Berita`, atau `Kegiatan`), nama penulis, dan gambar sampul utama.
3. Susun isi artikel pada editor teks:
   - Seluruh teks artikel menggunakan rata kiri (*text-left*) agar mudah dibaca pada layar ponsel maupun desktop.
   - Gunakan tombol **Kutipan** untuk hadits atau kutipan tokoh.
   - Gunakan tombol **Mutiara Hikmah** untuk menyorot poin utama tulisan.
   - Sisipkan gambar pendukung di tengah artikel lewat tombol unggah gambar editor.
4. Periksa panel **Pratinjau Publik** untuk memastikan ejaan, foto, dan tata letak sudah rapi.
5. **Kontrol tayang:**
   - **Draft:** naskah tersimpan di CMS tetapi disembunyikan dari halaman utama maupun rute `/artikel/[id]` (akses langsung API publik terhadap artikel `Draft` mengembalikan `404`).
   - **Published:** naskah langsung tayang ke halaman utama dan halaman pembaca artikel. Perubahan langsung menyegarkan cache website lewat `revalidatePath`.

### 5. Aturan Standar Foto & Media Cloudinary

Seluruh foto yang diunggah lewat Studio CMS dikirim secara aman ke Cloudinary pada namespace terstruktur `smpit-tj/web/...` dan dikembalikan sebagai URL CDN teroptimasi (`f_auto,q_auto`).

- **Format diizinkan:** `.png`, `.jpg` / `.jpeg`, dan `.webp`.
- **Ukuran maksimal:** `5 MB` per berkas (server memeriksa *magic bytes* asli berkas sebelum mengunggah).
- **Pembatasan slot berdasarkan peran:**
  - `Publisher` bisa mengunggah gambar untuk semua slot (`artikel-cover`, `artikel-inline`, `artikel-avatar`, `guru`, `fasilitas`, `ekskul`, `prestasi`, `identitas`, `konten`).
  - `Writer` hanya diizinkan mengunggah untuk slot artikel (`artikel-cover`, `artikel-inline`, `artikel-avatar`).
- **Rasio yang disarankan:**
  - Foto Hero dan Visi-Misi: rasio vertikal `4:5` atau `3:4` (lebar minimal `800 px`).
  - Foto Pendidik: potret vertikal `3:4`.
  - Logo Sekolah: `.png` latar transparan (`>= 256 x 256 px`).
  - Sampul Artikel, Fasilitas, dan Ekskul: landscape `16:9` atau `4:3` (`800 - 1400 px`).

### 6. Manajemen Tim Staf & Profil Pribadi

- **`/admin/tim` (khusus `Publisher`):** membuat akun staf baru, menetapkan peran CMS (`publisher` / `writer`) serta peran panitia SPMB (`ADMIN` / `PELAYANAN` / `BENDAHARA`), mengubah kata sandi, mengaktifkan/menonaktifkan akun, dan mengirim detail login via WhatsApp.
- **`/admin/profil` (`Publisher` & `Writer`):** memperbarui nama tampilan dan mengganti kata sandi akun sendiri.

---

## Bagian B: Panduan Sistem SPMB (Pengunjung/Orang Tua & Panitia)

Portal SPMB (`/spmb/*`) berjalan terpisah dari alur editorial website dan terhubung langsung ke basis data privat `spmb_*` serta bucket penyimpanan dokumen `spmb-private`.

### 1. Alur Orang Tua / Calon Siswa (`/spmb`, `/spmb/cek-status`, `/spmb/verifikasi`)

1. **Panduan Pembuka Orang Tua:** Saat membuka `/spmb` pertama kali, muncul pengenalan singkat 3 kartu yang menjelaskan berkas awal, formulir 6 langkah, dan penyimpanan nomor pendaftaran. Tombol **Panduan Singkat** di pita atas formulir dapat diklik kapan saja untuk membuka kembali ringkasan ini.
2. **Syarat Pendaftaran Bisa Dimulai:** Minimal 1 gelombang berstatus `BUKA` dengan tanggal WITA berada dalam rentang `start_date` s.d. `end_date` dan kuota belum penuh. Jika belum ada gelombang buka, `/spmb` dan section `#daftar` di beranda otomatis menampilkan jadwal pembukaan berikutnya atau informasi WhatsApp pelayanan resmi serta tautan **Cek Status**.
3. **Pengisian Formulir 6 Langkah (Auto-Save Draf):**
   - **Langkah 1 (Data Pokok):** Pilih gelombang buka, isi nama anak, jenis kelamin, tempat dan tanggal lahir, serta nomor WhatsApp aktif orang tua/wali. Isian otomatis tersimpan sebagai draf lokal di perangkat bila peramban tertutup sebelum selesai. Tersedia tombol **Langsung ke Pembayaran** bila berkas pelengkap belum dipegang.
   - **Langkah 2-4 (Pelengkap):** Data sekolah asal (dengan pencarian referensi SD/MI), kesehatan & tahfidz (disertai opsi hitung jarak rumah via GPS perangkat), serta data orang tua/wali. Data pelengkap atau foto berkas boleh diisi langsung atau disusulkan nanti.
   - **Langkah 5 (Pembayaran):** Pilih metode `TRANSFER_BANK` (tersedia tombol **Salin Rekening** 1-klik; foto bukti transfer dapat langsung diunggah dengan pratinjau thumbnail atau menyusul di Cek Status) atau `BAYAR_TUNAI_SEKOLAH` (tulis keterangan rencana bayar di sekretariat).
   - **Langkah 6 (Pernyataan & Kirim):** Tersedia ringkasan 4 kartu dengan tombol **Ubah** 1-klik per bagian, slot berkas opsional, serta pad tanda tangan layar HP opsional (Orang Tua/Wali dan Calon Murid). Setujui pernyataan lalu kirim untuk mendapatkan **Nomor Pendaftaran** instan (`YYYY/SPMB/XXXX`), unduhan **PDF F4 4-lembar**, atau **Cetak Langsung F4**.
4. **Melengkapi Berkas & Cek Status (`/spmb/cek-status`):** Orang tua memasukkan nomor pendaftaran dan verifikasi **4 digit akhir nomor WA/NIK** untuk melihat status berkas/pembayaran, mengunggah dokumen susulan/revisi, atau mengubah metode bayar jika masih belum lunas.
5. **Verifikasi QR Publik (`/spmb/verifikasi`):** Memindai kode QR pada PDF bukti pendaftaran menampilkan status pendaftaran tanpa memaparkan data pribadi sensitif kepada pihak luar.

### 2. Alur Konsol Panitia SPMB (`/spmb/panitia`)

Masuk melalui rute rahasia `/spmb/panitia/login` (atau melalui tautan **Portal SPMB** pada bilah atas Studio CMS bila akun memiliki peran SPMB). Konsol dilengkapi tombol **Tur Panduan** serta pengenalan otomatis saat pertama kali dibuka.

| Peran Panitia | Tab yang Tersedia | Tugas Utama |
|---|---|---|
| **ADMIN** | Seluruh 6 tab (`Pendaftar & Berkas`, `Loket Bendahara`, `Gelombang & Pengaturan`, `Referensi Sekolah Asal`, `Dapodik, Tim & Audit`, `Tutup Buku & Arsip`) | Kendali penuh operasional SPMB, pembukaan gelombang, pengaturan kuota, tim panitia, ekspor Dapodik, dan rollover tahun ajaran (tidak dapat menurunkan peran `ADMIN` milik sendiri) |
| **PELAYANAN** | `Pendaftar & Berkas`, `Referensi Sekolah Asal`, `Dapodik, Tim & Audit` | Memeriksa kelengkapan berkas (KK, Akta, NISN, pas foto), mengubah status ke `TERVERIFIKASI` / `PERLU_REVISI` / `DITERIMA`, menulis catatan revisi bagi orang tua, dan mengelola daftar sekolah asal |
| **BENDAHARA** | `Pendaftar & Berkas`, `Loket Bendahara`, `Dapodik, Tim & Audit` | Memverifikasi bukti transfer bank (termasuk deteksi hash SHA-256 duplikat) dan mengesahkan pembayaran tunai di sekolah ke status `LUNAS` |

Setiap unggahan atau commit berkas dari konsol panitia mewajibkan sesi aktif pada `spmb_committee_profiles` (`is_active = true`).

### 3. Daftar Periksa Pembukaan Tahun Ajaran Baru, Mode Persiapan & Subdomain SPMB

#### A. Kontrol Mode Persiapan (Saat Portal Masih Disempurnakan)
Website sekolah dapat dirilis lebih dulu sementara Portal SPMB dikunci bagi masyarakat memakai saklar **Mode Persiapan**:
1. Masuk ke Konsol Panitia SPMB (`/spmb/panitia` di domain lokal/preview atau `spmb.smpit-thoriquljannah.sch.id/panitia` di produksi) dengan akun **`ADMIN`**.
2. Buka tab **Gelombang & Pengaturan**, lihat panel paling atas berjudul **Status Publikasi Portal SPMB**.
3. Pilih **Mode Persiapan (Publik Ditutup)**, sesuaikan pesan pengantar bila perlu, lalu klik **Simpan Status Portal**.
4. Pengunjung umum yang membuka beranda (`#daftar`), `/spmb`, maupun `/cek-status` hanya melihat informasi resmi dan kontak WhatsApp pelayanan. Sementara panitia yang sudah login tetap dapat menekan **Pratinjau Formulir** untuk menguji seluruh alur formulir seperti biasa.
5. Jika sudah siap dibuka, ubah pilihan ke **Tayang Publik (Terbuka)**, simpan, dan pastikan minimal ada 1 gelombang berstatus `BUKA`.

#### B. Pengaturan Subdomain 1 Pintu (`spmb.smpit-thoriquljannah.sch.id`)
1. Pada **Vercel -> Project Settings -> Domains**, tambahkan domain `spmb.smpit-thoriquljannah.sch.id` ke proyek website yang sama dengan `smpit-thoriquljannah.sch.id`.
2. Pada panel DNS **JagoanHosting**, tambahkan record `CNAME` bernama `spmb` ke target DNS yang diberikan Vercel.
3. Setelah aktif, akses admin tetap melalui `smpit-thoriquljannah.sch.id/admin`, dan klik pintasan **Portal SPMB** otomatis membawa sesi login panitia ke `spmb.smpit-thoriquljannah.sch.id/panitia` tanpa login ulang.

#### C. Langkah Pembukaan Tahun Ajaran & Sinkronisasi Beranda
1. Buka tab **Tutup Buku & Arsip** di konsol panitia bila perlu membuat tahun ajaran baru lewat *rollover*, atau pastikan Tahun Ajaran target berstatus `active`.
2. Di tab **Gelombang & Pengaturan**:
   - Buat gelombang baru atau klik tombol **Edit** pada kartu gelombang untuk mengubah nama, rentang tanggal buka-tutup otomatis WITA, kuota maksimal, dan urutan tampil (gelombang tanpa pendaftar dapat dihapus lewat tombol **Hapus**).
   - Atur **Cap Kuota Total Tahun Ajaran**, **SPP Bulanan & Ekstrakurikuler** (tercetak otomatis pada Surat Pernyataan Lembar 4 F4), nomor rekening resmi, nominal pendaftaran, dan nomor WhatsApp tim pelayanan yang aktif.
   - Tab **Pendaftar & Berkas** juga menyediakan tombol **Unduh Blangko F4 (PDF)** dan **Cetak Blangko F4** untuk formulir kertas tatap muka di sekolah.
   - Menyimpan pengaturan ini langsung menyegarkan cache beranda (`/`) dan portal SPMB, sehingga badge tahun ajaran pada Hero dan kartu kuota pada section `#daftar` ikut terbarui otomatis.
3. Buka `/admin/identitas`: pastikan **Tahun Ajaran** dan detail identitas sekolah sesuai dengan tahun berjalan.
4. Buka `/admin/konten`: perbarui narasi ajakan pada panel **Formulir SPMB (#daftar)**, email kontak resmi, serta teks pengantar di Hero/Visi-Misi bila diperlukan.
5. Lakukan uji cepat pada `/` (cek section `#daftar`) lalu buka portal SPMB untuk memastikan tampilan sesuai status publikasi yang dipilih.

### 4. Pemecahan Masalah Cepat

- **Kartu `#daftar` atau portal SPMB menampilkan pemberitahuan "Sedang Dalam Persiapan":** Saklar **Mode Persiapan** masih aktif di tab **Gelombang & Pengaturan**. Ubah ke **Tayang Publik (Terbuka)** dan klik **Simpan Status Portal** bila portal sudah siap dibuka.
- **Kartu `#daftar` di beranda menampilkan status "Belum Dibuka" padahal sudah masuk masa pendaftaran:** Periksa tab **Gelombang & Pengaturan** di konsol panitia dan pastikan Mode Persiapan tidak aktif serta ada minimal satu gelombang berstatus `BUKA` pada Tahun Ajaran `active`.
- **Artikel `Draft` tidak muncul saat tautannya dibuka langsung:** Hal ini sesuai aturan keamanan; ubah status artikel ke `Published` terlebih dahulu di `/admin/artikel`.
- **Perubahan di Studio CMS belum terlihat pada halaman publik:** Pastikan tombol **Simpan** sudah selesai menampilkan konfirmasi berhasil, lalu muat ulang halaman publik (`Cmd+Shift+R` / `Ctrl+Shift+R`).
- **Akun Writer tidak bisa membuka menu `Identitas` atau `Pendidik`:** Akses `Writer` memang dibatasi hanya untuk `Artikel`, `Profil Saya`, dan `Panduan`. Hubungi pemegang akun `Publisher` bila membutuhkan perubahan izin di `/admin/tim`.
