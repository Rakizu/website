'use client';

import React, { useMemo } from 'react';
import {
  BookOpen,
  FileEdit,
  Globe,
  HelpCircle,
  Layers,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { OnboardingTour, type OnboardingSlide } from '@/components/onboarding/OnboardingTour';

interface AdminOnboardingProps {
  userId: string;
  role: 'publisher' | 'writer';
  fullName?: string;
}

/**
 * First-launch onboarding tour mounted in Studio CMS layout.
 */
export function AdminOnboarding({ userId, role, fullName }: AdminOnboardingProps) {
  const greetingName = fullName?.trim() || (role === 'publisher' ? 'Publisher' : 'Penulis');

  const slides: OnboardingSlide[] = useMemo(() => {
    if (role === 'writer') {
      return [
        {
          id: 'writer-welcome',
          eyebrow: 'Studio Redaksi',
          title: `Selamat Datang, ${greetingName}`,
          description:
            'Ruang ini disiapkan untuk menulis berita kegiatan, opini pendidikan, dan kabar terbaru sekolah langsung ke website resmi.',
          illustration: <Sparkles className="w-9 h-9 text-blue-700" />,
        },
        {
          id: 'writer-editor',
          eyebrow: 'Penulisan & Pratinjau',
          title: 'Tulis Sekaligus Lihat Hasilnya',
          description:
            'Gunakan editor teks untuk menyusun paragraf rata kiri, kutipan, blok Mutiara Hikmah, serta mengunggah foto langsung ke Cloudinary sambil memantau pratinjau di sampingnya.',
          illustration: <FileEdit className="w-9 h-9 text-slate-900" />,
        },
        {
          id: 'writer-status',
          eyebrow: 'Kontrol Tayang',
          title: 'Draft Tetap Aman Sampai Siap Tayang',
          description:
            'Simpan tulisan sebagai Draft selagi masih disempurnakan. Website publik hanya menampilkan artikel yang sudah diubah ke status Published.',
          illustration: <BookOpen className="w-9 h-9 text-emerald-700" />,
        },
        {
          id: 'writer-help',
          eyebrow: 'Profil & Panduan',
          title: 'Bantuan Selalu Tersedia di Menu Panduan',
          description:
            'Perbarui nama pena atau kata sandi melalui menu Profil Saya. Buka menu Panduan di bilah atas kapan saja untuk membaca alur kerja atau memutar ulang tur ini.',
          illustration: <UserCheck className="w-9 h-9 text-slate-900" />,
        },
      ];
    }

    return [
      {
        id: 'pub-welcome',
        eyebrow: 'Studio CMS Sekolah',
        title: `Selamat Datang, ${greetingName}`,
        description:
          'Setiap perubahan yang Anda simpan di Studio ini langsung terhubung ke website publik sekolah melalui Supabase dan Cloudinary.',
        illustration: <Globe className="w-9 h-9 text-slate-900" />,
      },
      {
        id: 'pub-identity-content',
        eyebrow: 'Identitas & Teks Beranda',
        title: 'Atur Identitas, Tajuk Section, dan Footer',
        description:
          'Kelola nama sekolah, logo, foto Hero, dan pilar motto di menu Identitas. Ubah narasi Visi-Misi, jadwal kurikulum, tajuk tiap section, serta footer di menu Konten.',
        illustration: <Layers className="w-9 h-9 text-blue-700" />,
      },
      {
        id: 'pub-collections',
        eyebrow: 'Koleksi Data Publik',
        title: 'Section Kosong Otomatis Disembunyikan',
        description:
          'Isi profil Pendidik, Fasilitas, Ekskul, dan Prestasi secara bertahap. Bila suatu koleksi belum memiliki entri, bagiannya tidak muncul di beranda agar tampilan tetap rapi.',
        illustration: <Sparkles className="w-9 h-9 text-amber-700" />,
      },
      {
        id: 'pub-articles',
        eyebrow: 'Artikel & Berita',
        title: 'Kontrol Draft dan Published Secara Penuh',
        description:
          'Tulis kabar kegiatan di menu Artikel, periksa pratinjau langsung, lalu ubah status ke Published saat siap dilihat orang tua dan masyarakat.',
        illustration: <FileEdit className="w-9 h-9 text-emerald-700" />,
      },
      {
        id: 'pub-team-spmb',
        eyebrow: 'Tim & Portal SPMB',
        title: 'Kelola Akun Staf dan Akses Panitia',
        description:
          'Tambah penulis artikel atau anggota panitia lewat menu Tim & Akun. Bila memiliki akses panitia, gunakan tombol Portal SPMB di bilah atas untuk mengelola PPDB.',
        illustration: <ShieldCheck className="w-9 h-9 text-slate-900" />,
      },
      {
        id: 'pub-guide',
        eyebrow: 'Pusat Panduan',
        title: 'Buka Menu Panduan Kapan Saja',
        description:
          'Daftar lengkap pemetaan section, aturan ukuran foto, dan daftar periksa tahun ajaran baru tersimpan rapi di menu Panduan.',
        illustration: <HelpCircle className="w-9 h-9 text-blue-700" />,
      },
    ];
  }, [role, greetingName]);

  return (
    <OnboardingTour
      storageKey={`tj_onboarding_v1:cms:${userId}`}
      slides={slides}
      theme="admin"
      finishLabel="Mulai Bekerja"
      replayEventName="tj-replay-admin-tour"
    />
  );
}
