import type {
  KontenPayload,
  KurikulumConfigCms,
  SpmbConfigCms,
  VisiMisiCms,
} from '@/lib/validators/konten';
import {
  getSiteSettingsBatch,
  readLocalCmsJsonFallback,
  upsertSiteSettingsBatch,
} from '@/lib/cms/repository';

export const DEFAULT_VISI_MISI: VisiMisiCms = {
  eyebrow: 'Target Lulusan',
  headlineLines: [
    'Tidak sekadar menguasai',
    'ilmu dunia, mereka adalah',
    'penerus yang sholeh,',
    'mandiri, kreatif,',
    'dan berprestasi.',
  ],
  highlightIndex: 2,
  deskripsi:
    'Kami percaya setiap anak memiliki jalan cahayanya masing-masing. Tugas kami bukanlah menyeragamkan mereka, melainkan menuntun potensi unik mereka menjadi karya nyata di masa depan.',
  image:
    'https://images.unsplash.com/photo-1507842217343-583bb7270b66?q=80&w=800&auto=format&fit=crop',
  imageAlt: 'Perpustakaan Digital',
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
      waktu: '07.30 – 12.30',
      fokus: 'Penuntasan materi akademik sesuai standar kurikulum nasional',
    },
    {
      nama: 'Pesantren',
      waktu: '12.30 – 16.30',
      fokus: 'Diniyah, Tahfidz, & Pembinaan Karakter. Pulang setelah Ashar berjamaah',
    },
  ],
};

export const DEFAULT_SPMB_CONFIG: SpmbConfigCms = {
  judul: 'Waktunya Memilih.',
  deskripsi:
    'Pendaftaran siswa baru tahun ajaran 2026/2027 telah dibuka. Amankan kursi untuk putra-putri Anda.',
  whatsapp: '6285326999906',
  emailKontak: 'admin@thoriquljannah.sch.id',
};

interface RawKontenContainer {
  visiMisi?: Partial<VisiMisiCms> | null;
  kurikulum?: Partial<KurikulumConfigCms> | null;
  spmb?: (Partial<SpmbConfigCms> & Record<string, unknown>) | null;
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
    image: vm.image?.trim() || DEFAULT_VISI_MISI.image,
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

  return { visiMisi, kurikulum, spmbConfig };
}

export async function getKontenData(): Promise<KontenPayload> {
  const batch = await getSiteSettingsBatch(['visi_misi', 'kurikulum', 'spmb_config']);
  if (batch && (batch.visi_misi || batch.kurikulum || batch.spmb_config)) {
    return normalizeKonten({
      visiMisi: (batch.visi_misi as Partial<VisiMisiCms> | undefined) || null,
      kurikulum: (batch.kurikulum as Partial<KurikulumConfigCms> | undefined) || null,
      spmb: (batch.spmb_config as Partial<SpmbConfigCms> | undefined) || null,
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
  payload: KontenPayload,
  updatedBy?: string | null
): Promise<KontenPayload> {
  await upsertSiteSettingsBatch(
    [
      { key: 'visi_misi', value: payload.visiMisi },
      { key: 'kurikulum', value: payload.kurikulum },
      { key: 'spmb_config', value: payload.spmbConfig },
    ],
    updatedBy
  );

  return normalizeKonten({
    visiMisi: payload.visiMisi,
    kurikulum: payload.kurikulum,
    spmb: payload.spmbConfig,
  });
}
