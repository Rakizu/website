import fs from 'fs';
import path from 'path';
import type {
  KontenPayload,
  KurikulumConfigCms,
  SpmbConfigCms,
  VisiMisiCms,
} from '@/lib/validators/konten';

const DATA_FILE_PATH = path.join(process.cwd(), 'content', 'data.json');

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
  spmb?: Partial<SpmbConfigCms> & Record<string, unknown> | null;
}

/**
 * Normalizes public editorial section fields (`visiMisi`, `kurikulum`, `spmb`)
 * with stable defaults while preserving unrelated keys in `content/data.json`.
 */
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
  const rawSesi = Array.isArray(kr.sesi) && kr.sesi.length > 0 ? kr.sesi : DEFAULT_KURIKULUM_CONFIG.sesi;
  const kurikulum: KurikulumConfigCms = {
    badge: kr.badge?.trim() || DEFAULT_KURIKULUM_CONFIG.badge,
    judul: kr.judul?.trim() || DEFAULT_KURIKULUM_CONFIG.judul,
    subjudul: kr.subjudul?.trim() || DEFAULT_KURIKULUM_CONFIG.subjudul,
    konsep: kr.konsep?.trim() || DEFAULT_KURIKULUM_CONFIG.konsep,
    fokusKonsep: kr.fokusKonsep?.trim() || DEFAULT_KURIKULUM_CONFIG.fokusKonsep,
    sesi: rawSesi.map((item, idx) => {
      const fb = DEFAULT_KURIKULUM_CONFIG.sesi[idx] || DEFAULT_KURIKULUM_CONFIG.sesi[0];
      return {
        nama: item?.nama?.trim() || fb.nama,
        waktu: item?.waktu?.trim() || fb.waktu,
        fokus: item?.fokus?.trim() || fb.fokus,
      };
    }),
  };

  const sp = raw.spmb || {};
  const spmbConfig: SpmbConfigCms = {
    judul: typeof sp.judul === 'string' && sp.judul.trim() ? sp.judul.trim() : DEFAULT_SPMB_CONFIG.judul,
    deskripsi:
      typeof sp.deskripsi === 'string' && sp.deskripsi.trim()
        ? sp.deskripsi.trim()
        : DEFAULT_SPMB_CONFIG.deskripsi,
    whatsapp:
      typeof sp.whatsapp === 'string' && /^\d{9,15}$/.test(sp.whatsapp.trim())
        ? sp.whatsapp.trim()
        : DEFAULT_SPMB_CONFIG.whatsapp,
    emailKontak:
      typeof sp.emailKontak === 'string' && sp.emailKontak.trim()
        ? sp.emailKontak.trim()
        : DEFAULT_SPMB_CONFIG.emailKontak,
  };

  return { visiMisi, kurikulum, spmbConfig };
}

export function getKontenData(): KontenPayload {
  try {
    const file = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
    const data = JSON.parse(file);
    return normalizeKonten(data);
  } catch (error) {
    console.error('Failed reading konten from data.json:', error);
    return normalizeKonten({});
  }
}

export function updateKontenData(payload: KontenPayload): KontenPayload {
  const file = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
  const data = JSON.parse(file);

  data.visiMisi = payload.visiMisi;
  data.kurikulum = {
    ...(data.kurikulum || {}),
    ...payload.kurikulum,
  };
  data.spmb = {
    ...(data.spmb || {}),
    judul: payload.spmbConfig.judul,
    deskripsi: payload.spmbConfig.deskripsi,
    whatsapp: payload.spmbConfig.whatsapp,
    emailKontak: payload.spmbConfig.emailKontak,
  };

  fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
  return normalizeKonten(data);
}
