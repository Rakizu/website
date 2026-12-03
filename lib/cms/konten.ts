import type {
  FooterConfigCms,
  KontenPayload,
  KurikulumConfigCms,
  SectionCopyCms,
  SpmbConfigCms,
  VisiMisiCms,
} from '@/lib/validators/konten';
import {
  getSiteSettingsBatch,
  readLocalCmsJsonFallback,
  upsertSiteSettingsBatch,
} from '@/lib/cms/repository';

// Nilai bawaan berikut hanya dipakai sebagai bootstrap saat baris cms_site_settings belum terisi.
export const DEFAULT_VISI_MISI: VisiMisiCms = {
  eyebrow: 'Target Lulusan',
  headlineLines: [
    'Menguasai ilmu dunia,',
    'kuat dalam akidah,',
    'dan siap menjadi penerus',
    'yang mandiri, kreatif,',
    'serta berprestasi.',
  ],
  highlightIndex: 2,
  deskripsi:
    'Setiap anak membawa potensi yang berbeda. Kami mendampingi siswa membangun kebiasaan ibadah, kemandirian, dan karya akademik secara bertahap.',
  image: '',
  imageAlt: 'Kegiatan belajar siswa SMP IT Thoriqul Jannah',
};

export const DEFAULT_KURIKULUM_CONFIG: KurikulumConfigCms = {
  badge: 'Struktur Pembelajaran',
  judul: 'Proses Terpadu.',
  subjudul:
    'Kurikulum kami dirancang untuk menyeimbangkan keunggulan akademik nasional dengan pembentukan karakter Islami yang kuat.',
  konsep: 'Full Day School',
  fokusKonsep:
    'Sistem terpadu yang memastikan setiap jam yang dihabiskan siswa bernilai ibadah dan ilmu.',
  sesi: [
    {
      nama: 'Nasional',
      waktu: '07.30 - 12.30',
      fokus: 'Penuntasan materi akademik sesuai standar kurikulum nasional',
    },
    {
      nama: 'Pesantren',
      waktu: '12.30 - 16.30',
      fokus: 'Diniyah, Tahfidz, dan Pembinaan Karakter. Pulang setelah Ashar berjamaah',
    },
  ],
};

export const DEFAULT_SPMB_CONFIG: SpmbConfigCms = {
  judul: 'Waktunya Memilih.',
  deskripsi:
    'Pendaftaran siswa baru dibuka setiap tahun ajaran. Cek gelombang aktif dan kuota terkini di portal SPMB.',
  whatsapp: '',
  emailKontak: 'smpitthoriquljannah@gmail.com',
};

export const DEFAULT_SECTION_COPY: SectionCopyCms = {
  guru: {
    eyebrow: 'Para Pendidik',
    judul: 'Di Balik Setiap Perjalanan Hebat.',
  },
  fasilitas: {
    judul: 'Ruang Tumbuh.',
    deskripsi: 'Fasilitas modern yang disiapkan untuk menunjang kegiatan belajar siswa.',
  },
  ekskulAkademik: {
    eyebrow: 'Minat & Bakat',
    judul: 'Ekskul Akademik',
  },
  ekskulNonAkademik: {
    eyebrow: 'PENGEMBANGAN KARAKTER & BAKAT',
    watermark: 'EKSTRAKURIKULER',
    buttonLabel: 'Lihat Kegiatan',
    gallerySubtitle: 'Galeri kegiatan dan dokumentasi siswa',
  },
  prestasi: {
    coverTitle: 'Hall of Fame',
    arabicTitle: 'كتاب الشرف',
    subtitle: 'Kitab Kehormatan',
    closingQuote: 'Setiap prestasi lahir dari latihan yang tekun.',
    closingSubtitle: 'Teruslah Berkarya',
  },
  artikel: {
    judul: 'Cerita & Kabar Terbaru.',
    ctaLabel: 'Lihat Semua Artikel',
  },
};

export const DEFAULT_FOOTER_CONFIG: FooterConfigCms = {
  bigHeadline: 'Mari Melangkah',
  taglineSuffix: '',
  whatsapp: '',
  instagramUrl: '',
  youtubeUrl: '',
  facebookUrl: '',
  tiktokUrl: '',
  copyrightText: '',
};

interface RawKontenContainer {
  visiMisi?: Partial<VisiMisiCms> | null;
  kurikulum?: Partial<KurikulumConfigCms> | null;
  spmb?: (Partial<SpmbConfigCms> & Record<string, unknown>) | null;
  sectionCopy?: Partial<{
    guru?: Partial<SectionCopyCms['guru']>;
    fasilitas?: Partial<SectionCopyCms['fasilitas']>;
    ekskulAkademik?: Partial<SectionCopyCms['ekskulAkademik']>;
    ekskulNonAkademik?: Partial<SectionCopyCms['ekskulNonAkademik']>;
    prestasi?: Partial<SectionCopyCms['prestasi']>;
    artikel?: Partial<SectionCopyCms['artikel']>;
  }> | null;
  footerConfig?: Partial<FooterConfigCms> | null;
}

export function normalizeKonten(raw: RawKontenContainer): KontenPayload {
  const vm = raw.visiMisi || {};
  const rawLines = Array.isArray(vm.headlineLines) ? vm.headlineLines : [];
  const headlineLines = DEFAULT_VISI_MISI.headlineLines.map(
    (fallback, idx) => rawLines[idx]?.trim() || fallback
  );

  const visiMisi: VisiMisiCms = {
    eyebrow: vm.eyebrow?.trim() || DEFAULT_VISI_MISI.eyebrow,
    headlineLines,
    highlightIndex:
      typeof vm.highlightIndex === 'number' &&
      vm.highlightIndex >= 0 &&
      vm.highlightIndex <= 4
        ? vm.highlightIndex
        : DEFAULT_VISI_MISI.highlightIndex,
    deskripsi: vm.deskripsi?.trim() || DEFAULT_VISI_MISI.deskripsi,
    image: typeof vm.image === 'string' ? vm.image.trim() : DEFAULT_VISI_MISI.image,
    imageAlt: vm.imageAlt?.trim() || DEFAULT_VISI_MISI.imageAlt,
  };

  const kr = raw.kurikulum || {};
  const rawSesi = Array.isArray(kr.sesi) ? kr.sesi : [];
  const sesi =
    rawSesi.length > 0
      ? rawSesi
          .map((item) => ({
            nama: item?.nama?.trim() || '',
            waktu: item?.waktu?.trim() || '',
            fokus: item?.fokus?.trim() || '',
          }))
          .filter((item) => item.nama && item.waktu && item.fokus)
      : DEFAULT_KURIKULUM_CONFIG.sesi;

  const kurikulum: KurikulumConfigCms = {
    badge: kr.badge?.trim() || DEFAULT_KURIKULUM_CONFIG.badge,
    judul: kr.judul?.trim() || DEFAULT_KURIKULUM_CONFIG.judul,
    subjudul: kr.subjudul?.trim() || DEFAULT_KURIKULUM_CONFIG.subjudul,
    konsep: kr.konsep?.trim() || DEFAULT_KURIKULUM_CONFIG.konsep,
    fokusKonsep: kr.fokusKonsep?.trim() || DEFAULT_KURIKULUM_CONFIG.fokusKonsep,
    sesi: sesi.length > 0 ? sesi : DEFAULT_KURIKULUM_CONFIG.sesi,
  };

  const sp = raw.spmb || {};
  const spmbConfig: SpmbConfigCms = {
    judul: typeof sp.judul === 'string' && sp.judul.trim() ? sp.judul.trim() : DEFAULT_SPMB_CONFIG.judul,
    deskripsi:
      typeof sp.deskripsi === 'string' && sp.deskripsi.trim()
        ? sp.deskripsi.trim()
        : DEFAULT_SPMB_CONFIG.deskripsi,
    whatsapp:
      typeof sp.whatsapp === 'string' && sp.whatsapp.trim()
        ? sp.whatsapp.trim()
        : DEFAULT_SPMB_CONFIG.whatsapp,
    emailKontak:
      typeof sp.emailKontak === 'string' && sp.emailKontak.trim()
        ? sp.emailKontak.trim()
        : DEFAULT_SPMB_CONFIG.emailKontak,
  };

  const sc = raw.sectionCopy || {};
  const sectionCopy: SectionCopyCms = {
    guru: {
      eyebrow: sc.guru?.eyebrow?.trim() || DEFAULT_SECTION_COPY.guru.eyebrow,
      judul: sc.guru?.judul?.trim() || DEFAULT_SECTION_COPY.guru.judul,
    },
    fasilitas: {
      judul: sc.fasilitas?.judul?.trim() || DEFAULT_SECTION_COPY.fasilitas.judul,
      deskripsi: sc.fasilitas?.deskripsi?.trim() || DEFAULT_SECTION_COPY.fasilitas.deskripsi,
    },
    ekskulAkademik: {
      eyebrow: sc.ekskulAkademik?.eyebrow?.trim() || DEFAULT_SECTION_COPY.ekskulAkademik.eyebrow,
      judul: sc.ekskulAkademik?.judul?.trim() || DEFAULT_SECTION_COPY.ekskulAkademik.judul,
    },
    ekskulNonAkademik: {
      eyebrow:
        sc.ekskulNonAkademik?.eyebrow?.trim() || DEFAULT_SECTION_COPY.ekskulNonAkademik.eyebrow,
      watermark:
        sc.ekskulNonAkademik?.watermark?.trim() || DEFAULT_SECTION_COPY.ekskulNonAkademik.watermark,
      buttonLabel:
        sc.ekskulNonAkademik?.buttonLabel?.trim() ||
        DEFAULT_SECTION_COPY.ekskulNonAkademik.buttonLabel,
      gallerySubtitle:
        sc.ekskulNonAkademik?.gallerySubtitle?.trim() ||
        DEFAULT_SECTION_COPY.ekskulNonAkademik.gallerySubtitle,
    },
    prestasi: {
      coverTitle: sc.prestasi?.coverTitle?.trim() || DEFAULT_SECTION_COPY.prestasi.coverTitle,
      arabicTitle: sc.prestasi?.arabicTitle?.trim() || DEFAULT_SECTION_COPY.prestasi.arabicTitle,
      subtitle: sc.prestasi?.subtitle?.trim() || DEFAULT_SECTION_COPY.prestasi.subtitle,
      closingQuote:
        sc.prestasi?.closingQuote?.trim() || DEFAULT_SECTION_COPY.prestasi.closingQuote,
      closingSubtitle:
        sc.prestasi?.closingSubtitle?.trim() || DEFAULT_SECTION_COPY.prestasi.closingSubtitle,
    },
    artikel: {
      judul: sc.artikel?.judul?.trim() || DEFAULT_SECTION_COPY.artikel.judul,
      ctaLabel: sc.artikel?.ctaLabel?.trim() || DEFAULT_SECTION_COPY.artikel.ctaLabel,
    },
  };

  const fc = raw.footerConfig || {};
  const footerConfig: FooterConfigCms = {
    bigHeadline: fc.bigHeadline?.trim() || DEFAULT_FOOTER_CONFIG.bigHeadline,
    taglineSuffix: typeof fc.taglineSuffix === 'string' ? fc.taglineSuffix.trim() : '',
    whatsapp: typeof fc.whatsapp === 'string' ? fc.whatsapp.trim() : '',
    instagramUrl: typeof fc.instagramUrl === 'string' ? fc.instagramUrl.trim() : '',
    youtubeUrl: typeof fc.youtubeUrl === 'string' ? fc.youtubeUrl.trim() : '',
    facebookUrl: typeof fc.facebookUrl === 'string' ? fc.facebookUrl.trim() : '',
    tiktokUrl: typeof fc.tiktokUrl === 'string' ? fc.tiktokUrl.trim() : '',
    copyrightText: typeof fc.copyrightText === 'string' ? fc.copyrightText.trim() : '',
  };

  return { visiMisi, kurikulum, spmbConfig, sectionCopy, footerConfig };
}

export async function getKontenData(): Promise<KontenPayload> {
  const batch = await getSiteSettingsBatch([
    'visi_misi',
    'kurikulum',
    'spmb_config',
    'section_copy',
    'footer_config',
  ]);
  if (
    batch &&
    (batch.visi_misi ||
      batch.kurikulum ||
      batch.spmb_config ||
      batch.section_copy ||
      batch.footer_config)
  ) {
    return normalizeKonten({
      visiMisi: (batch.visi_misi as Partial<VisiMisiCms> | undefined) || null,
      kurikulum: (batch.kurikulum as Partial<KurikulumConfigCms> | undefined) || null,
      spmb: (batch.spmb_config as Partial<SpmbConfigCms> | undefined) || null,
      sectionCopy: (batch.section_copy as RawKontenContainer['sectionCopy']) || null,
      footerConfig: (batch.footer_config as Partial<FooterConfigCms> | undefined) || null,
    });
  }

  const local = readLocalCmsJsonFallback();
  return normalizeKonten({
    visiMisi: local.visiMisi as Partial<VisiMisiCms> | undefined,
    kurikulum: local.kurikulum as Partial<KurikulumConfigCms> | undefined,
    spmb: local.spmb as Partial<SpmbConfigCms> | undefined,
  });
}

export async function updateKontenData(
  payload: Partial<KontenPayload> & {
    visiMisi: VisiMisiCms;
    kurikulum: KurikulumConfigCms;
    spmbConfig: SpmbConfigCms;
  },
  updatedBy?: string | null
): Promise<KontenPayload> {
  const normalized = normalizeKonten({
    visiMisi: payload.visiMisi,
    kurikulum: payload.kurikulum,
    spmb: payload.spmbConfig,
    sectionCopy: payload.sectionCopy,
    footerConfig: payload.footerConfig,
  });

  await upsertSiteSettingsBatch(
    [
      { key: 'visi_misi', value: normalized.visiMisi },
      { key: 'kurikulum', value: normalized.kurikulum },
      { key: 'spmb_config', value: normalized.spmbConfig },
      { key: 'section_copy', value: normalized.sectionCopy },
      { key: 'footer_config', value: normalized.footerConfig },
    ],
    updatedBy
  );

  return normalized;
}
