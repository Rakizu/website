import fs from 'fs';
import path from 'path';
import {
  PILLAR_IDS,
  type IdentitasPayload,
  type SekolahIdentitas,
  type TargetLulusanCmsItem,
} from '@/lib/validators/identitas';

export const DEFAULT_SEKOLAH_IDENTITAS: SekolahIdentitas = {
  nama: 'SMP IT Thoriqul Jannah',
  npsn: '70054289',
  alamat: 'Jl. Lamatti, Kel. Bongki, Kec. Sinjai Utara, Kode Pos 92615',
  jamOperasional: 'Full Day School, 07.30 – 16.30',
  tagline: 'Mencetak Generasi Sholeh, Mandiri, Kreatif, dan Berprestasi',
  tahunAjaran: '2026/2027',
  kuota: 60,
  eyebrowText: 'MEMBANGUN GENERASI',
  regionTag: 'Sulawesi Selatan',
  heroImage: '/uploads/hero-courtyard-v1.png',
  heroAlt: 'Siswa SMP IT Thoriqul Jannah melangkah di koridor gerbang pagi sekolah',
  logo: '/uploads/school-logo.png',
};

export const DEFAULT_TARGET_LULUSAN: TargetLulusanCmsItem[] = [
  {
    id: 'sholeh',
    judul: 'Sholeh',
    tag: 'BERAKHLAK MULIA',
    deskripsi:
      "Memiliki akidah yang lurus, tertib menjalankan ibadah wajib dan sunnah, serta mencapai target hafalan Al-Qur'an.",
    image: '/uploads/pillar-sholeh.webp',
    alt: 'Siswa perwakilan motto Sholeh SMP IT Thoriqul Jannah',
  },
  {
    id: 'mandiri',
    judul: 'Mandiri',
    tag: 'DISIPLIN & TERAMPIL',
    deskripsi:
      'Terlatih dalam kecakapan hidup, disiplin mengatur waktu, dan mampu mengurus kebutuhan diri sendiri dalam keseharian.',
    image: '/uploads/pillar-mandiri.webp',
    alt: 'Siswi perwakilan motto Mandiri SMP IT Thoriqul Jannah',
  },
  {
    id: 'kreatif',
    judul: 'Kreatif',
    tag: 'AKTIF BERKARYA',
    deskripsi:
      'Mampu mengembangkan potensi diri, berpikir kritis, dan menghasilkan karya bermanfaat di bidang akademik maupun non-akademik.',
    image: '/uploads/pillar-kreatif.webp',
    alt: 'Siswa perwakilan motto Kreatif SMP IT Thoriqul Jannah',
  },
  {
    id: 'berprestasi',
    judul: 'Berprestasi',
    tag: 'BERDAYA SAING',
    deskripsi:
      'Memenuhi standar kompetensi nasional serta siap berkompetisi untuk meraih prestasi terbaik.',
    image: '/uploads/pillar-berprestasi.webp',
    alt: 'Siswi perwakilan motto Berprestasi SMP IT Thoriqul Jannah',
  },
];

const DATA_FILE_PATH = path.join(process.cwd(), 'content', 'data.json');

/**
 * Merges raw `sekolah` and `targetLulusan` JSON fields with safe CMS defaults
 * so new properties always resolve without breaking older entries.
 */
export function normalizeIdentitas(raw: {
  sekolah?: Partial<SekolahIdentitas> | null;
  targetLulusan?: Array<Partial<TargetLulusanCmsItem>> | null;
}): IdentitasPayload {
  const s = raw.sekolah || {};
  const sekolah: SekolahIdentitas = {
    nama: s.nama || DEFAULT_SEKOLAH_IDENTITAS.nama,
    npsn: s.npsn || DEFAULT_SEKOLAH_IDENTITAS.npsn,
    alamat: s.alamat || DEFAULT_SEKOLAH_IDENTITAS.alamat,
    jamOperasional: s.jamOperasional || DEFAULT_SEKOLAH_IDENTITAS.jamOperasional,
    tagline: s.tagline || DEFAULT_SEKOLAH_IDENTITAS.tagline,
    tahunAjaran: s.tahunAjaran || DEFAULT_SEKOLAH_IDENTITAS.tahunAjaran,
    kuota:
      typeof s.kuota === 'number' && Number.isFinite(s.kuota)
        ? s.kuota
        : DEFAULT_SEKOLAH_IDENTITAS.kuota,
    eyebrowText: s.eyebrowText || DEFAULT_SEKOLAH_IDENTITAS.eyebrowText,
    regionTag: s.regionTag || DEFAULT_SEKOLAH_IDENTITAS.regionTag,
    heroImage: s.heroImage || DEFAULT_SEKOLAH_IDENTITAS.heroImage,
    heroAlt: s.heroAlt || DEFAULT_SEKOLAH_IDENTITAS.heroAlt,
    logo: s.logo || DEFAULT_SEKOLAH_IDENTITAS.logo,
  };

  const incoming = Array.isArray(raw.targetLulusan) ? raw.targetLulusan : [];
  const targetLulusan: TargetLulusanCmsItem[] = PILLAR_IDS.map((pillarId) => {
    const fallback = DEFAULT_TARGET_LULUSAN.find((d) => d.id === pillarId)!;
    const match = incoming.find((item) => item.id?.toLowerCase() === pillarId);
    return {
      id: pillarId,
      judul: match?.judul || fallback.judul,
      tag: match?.tag || fallback.tag,
      deskripsi: match?.deskripsi || fallback.deskripsi,
      image: match?.image || fallback.image,
      alt: match?.alt || fallback.alt,
    };
  });

  return { sekolah, targetLulusan };
}

export function getIdentitasData(): IdentitasPayload {
  try {
    const file = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
    const data = JSON.parse(file);
    return normalizeIdentitas(data);
  } catch (error) {
    console.error('Failed reading identitas from data.json:', error);
    return normalizeIdentitas({});
  }
}

export function updateIdentitasData(payload: IdentitasPayload): IdentitasPayload {
  const file = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
  const data = JSON.parse(file);
  data.sekolah = payload.sekolah;
  data.targetLulusan = payload.targetLulusan;
  fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  return normalizeIdentitas(data);
}
