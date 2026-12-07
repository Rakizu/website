export interface GuideMappingRow {
  area: string;
  route: string;
  notes: string;
}

export interface GuideSection {
  id: string;
  title: string;
  audience: 'all' | 'publisher';
  summary: string;
  bullets?: string[];
  table?: {
    headers: [string, string, string];
    rows: GuideMappingRow[];
  };
}

export const CMS_GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'akses-dan-peran',
    title: '1. Akses Studio CMS & Hak Peran',
    audience: 'all',
    summary:
      'Masuk ke Studio CMS melalui halaman /admin/login menggunakan akun staf aktif yang terdaftar di database sekolah. Seluruh menu editor terlindungi oleh sesi terenkripsi Supabase.',
    bullets: [
      'Publisher (Admin): mengelola seluruh konten beranda, identitas sekolah, guru, fasilitas, ekskul, prestasi, artikel, dan akun staf di /admin/tim.',
      'Writer (Penulis): fokus menulis dan menyunting berita atau artikel sekolah di /admin/artikel serta memperbarui profil pribadi di /admin/profil.',
      'Jika Anda memiliki akses panitia SPMB, tautan Portal SPMB akan muncul di bilah navigasi atas untuk berpindah ke /spmb/panitia tanpa login ulang.',
      'Selalu klik tombol Keluar (POST /api/auth/logout) setelah selesai bertugas di perangkat bersama.',
    ],
  },
  {
    id: 'peta-website-publik',
    title: '2. Peta Halaman Web Publik ke Menu CMS',
    audience: 'publisher',
    summary:
      'Seluruh bagian website publik membaca data langsung dari Supabase CMS dan Cloudinary CDN tanpa konten statis atau foto contoh. Bila sebuah koleksi belum memiliki entri sama sekali, bagian tersebut otomatis disembunyikan dari beranda dan menu navigasi agar pengunjung tidak melihat halaman kosong.',
    table: {
      headers: ['Bagian Web Publik', 'Menu Studio CMS', 'Kontrol & Efek Langsung'],
      rows: [
        {
          area: 'Gerbang (#gate), Hero (#hero), 4 Pilar Motto',
          route: '/admin/identitas',
          notes: 'Nama sekolah, NPSN, alamat, jam operasional, logo, foto Hero, target lulusan, dan badge tahun ajaran aktif.',
        },
        {
          area: 'Visi & Misi (#visi), Kurikulum (#kurikulum), Tajuk Section, Footer',
          route: '/admin/konten',
          notes: 'Narasi visi-misi, jadwal Full Day School, teks judul tiap section beranda, tautan media sosial, WhatsApp, dan hak cipta footer.',
        },
        {
          area: 'Para Pendidik (#guru)',
          route: '/admin/guru',
          notes: 'Daftar guru, peran atau mata pelajaran, kutipan singkat, dan foto potret Cloudinary.',
        },
        {
          area: 'Fasilitas Sekolah (#fasilitas)',
          route: '/admin/fasilitas',
          notes: 'Kartu fasilitas unggulan beserta kategori, kapasitas, dan dokumentasi foto.',
        },
        {
          area: 'Ekstrakurikuler (#ekskul-akademik & #ekskul-non-akademik)',
          route: '/admin/ekskul',
          notes: 'Program minat dan bakat, kategori Akademik atau Non-Akademik, sampul utama, serta galeri kegiatan.',
        },
        {
          area: 'Kitab Prestasi (#hall-of-fame)',
          route: '/admin/prestasi',
          notes: 'Catatan kejuaraan siswa, tingkat lomba, tahun perolehan, kutipan, dan foto penyerahan.',
        },
        {
          area: 'Cerita & Kabar Terbaru (#artikel & /artikel/[id])',
          route: '/admin/artikel',
          notes: 'Artikel dengan status Published tampil di publik; artikel berstatus Draft hanya terlihat di Studio CMS.',
        },
        {
          area: 'Panel Penerimaan Siswa Baru (#daftar)',
          route: '/spmb/panitia',
          notes: 'Judul, deskripsi pengantar, dan email kontak diatur dari /admin/konten, sedangkan gelombang aktif, kuota tersisa, dan WhatsApp pelayanan mengikuti data live SPMB.',
        },
      ],
    },
  },
  {
    id: 'menulis-artikel',
    title: '3. Alur Menulis & Menerbitkan Artikel',
    audience: 'all',
    summary:
      'Gunakan editor artikel untuk menyusun kabar kegiatan, prestasi, atau tulisan edukasi sekolah dengan pratinjau langsung di layar yang sama.',
    bullets: [
      'Buat tulisan baru dari tombol Tulis Baru di /admin/artikel dan simpan sebagai Draft bila naskah masih perlu diperiksa.',
      'Hanya artikel dengan status Published yang dikirim oleh API publik dan ditampilkan pada beranda maupun halaman pembaca /artikel/[id].',
      'Seluruh paragraf artikel selalu rata kiri agar nyaman dibaca di ponsel maupun desktop. Sisipkan satu baris kosong antarparagraf untuk jarak yang rapi.',
      'Gunakan toolbar Kutipan untuk hadits atau pesan tokoh, serta blok Mutiara Hikmah untuk ringkasan pesan utama.',
      'Pastikan foto sampul (cover) dan foto inline diunggah lewat tombol Unggah Foto di editor agar tersimpan aman di Cloudinary.',
    ],
  },
  {
    id: 'media-cloudinary',
    title: '4. Aturan Foto & Media Cloudinary CDN',
    audience: 'all',
    summary:
      'Setiap foto yang diunggah melalui panel admin disimpan di Cloudinary pada folder terstruktur milik sekolah sehingga tetap tahan saat deploy ulang dan cepat dimuat oleh pengunjung.',
    bullets: [
      'Format yang didukung: PNG, JPG/JPEG, dan WebP dengan ukuran maksimal 5 MB per berkas.',
      'Server memeriksa keaslian tipe berkas sebelum mengirimkannya ke Cloudinary.',
      'Akun Writer hanya diizinkan mengunggah foto untuk slot artikel (sampul, gambar inline, dan foto profil penulis). Slot identitas, guru, fasilitas, ekskul, dan prestasi khusus untuk Publisher.',
      'Rasio disarankan: 4:5 atau 3:4 untuk foto Hero, Visi-Misi, dan potret Guru; 16:9 atau 4:3 untuk artikel, fasilitas, dan ekskul; PNG transparan untuk logo sekolah.',
    ],
  },
  {
    id: 'spmb-dan-arsip',
    title: '5. Integrasi SPMB, Tahun Ajaran Baru & Koleksi Cadangan',
    audience: 'publisher',
    summary:
      'Website publik membaca status pendaftaran siswa baru secara real-time dari basis data SPMB. Saat mengganti tahun ajaran atau membuka gelombang baru, lakukan sinkronisasi di dua tempat berikut.',
    bullets: [
      'Di /spmb/panitia (peran ADMIN): aktifkan Tahun Ajaran berjalan, buka Gelombang pendaftaran beserta kuotanya, dan verifikasi nomor WhatsApp tim pelayanan.',
      'Panel #daftar di beranda otomatis menampilkan nama tahun ajaran aktif, sisa kuota gelombang buka, dan tombol Daftar Sekarang menuju /spmb.',
      'Jika belum ada gelombang yang dibuka, beranda otomatis menampilkan status pendaftaran belum dibuka bersama tautan Cek Status dan WhatsApp resmi panitia.',
      'Di /admin/konten: perbarui tajuk section beranda, jadwal kurikulum harian, dan tautan media sosial footer jika ada perubahan.',
      'Catatan skema masa depan: tabel cms_alumni disiapkan sebagai cadangan untuk fitur Alumni Berprestasi dan belum ditampilkan pada website publik saat ini.',
    ],
  },
  {
    id: 'pemecahan-masalah',
    title: '6. Pemecahan Masalah Cepat',
    audience: 'all',
    summary:
      'Gunakan daftar pemeriksaan ini sebelum menghubungi pengelola teknis jika menemui kendala harian.',
    bullets: [
      'Artikel sudah disimpan tetapi belum muncul di beranda: periksa kolom status pada daftar artikel dan pastikan nilainya sudah Published, bukan Draft.',
      'Section tertentu di beranda tidak tampil: pastikan koleksi terkait (Guru, Fasilitas, Ekskul Akademik/Non-Akademik, Prestasi, atau Artikel Published) memiliki minimal 1 data.',
      'Foto gagal diunggah: periksa ukuran berkas agar tidak melebihi 5 MB dan gunakan format JPG, PNG, atau WebP asli (bukan hasil ubah ekstensi manual).',
      'Tombol Lihat Tur Pengenalan Lagi di atas selalu tersedia kapan saja bila staf baru ingin mengulang pengenalan cepat.',
    ],
  },
  {
    id: 'studio-foto-kanonik',
    title: '7. Studio Foto Khusus, Penamaan Kanonik & Standar WebP',
    audience: 'all',
    summary:
      'Menu Studio Foto (/admin/studio-foto) menyediakan alat edit cepat (Hapus Background papan catur, Perbaiki Otomatis, Potong/Muatkan Utuh, Sensor Mozaik, dan Logo Sekolah) sekaligus pustaka hasil edit yang terhubung langsung ke seluruh form CMS.',
    bullets: [
      'Di halaman /admin/studio-foto: tentukan Tujuan Modul CMS dan Nama Subjek terlebih dahulu agar sistem membentuk path kanonik Cloudinary secara otomatis (contoh: smpit-tj/web/guru/guru-ustadz-ahmad-xxxx.webp).',
      'Seluruh hasil Studio Foto distandarisasi ke format WebP ringan (mendukung latar transparan dan kompresi aman di bawah batas 5 MB).',
      'Hasil yang sudah disimpan di Studio Foto otomatis tampil di tombol Dari Pustaka pada setiap form editor (Artikel, Pendidik, Prestasi, Fasilitas, Ekskul, Identitas, dan Konten) tanpa perlu mengunggah ulang.',
      'Akun Writer melihat dan mengelola aset domain artikel saja; akun Publisher mengelola seluruh 11 domain media sekolah.',
    ],
  },
];
