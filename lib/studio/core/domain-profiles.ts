import { buildCloudinaryTarget, type CmsMediaDomain } from '@/lib/cloudinary/naming';
import type { AspectPresetId, OutputFormat, StudioToolId } from './types';

export const WRITER_MEDIA_DOMAINS: readonly CmsMediaDomain[] = [
  'artikel-cover',
  'artikel-inline',
  'artikel-avatar',
];

export interface DomainStudioProfile {
  domain: CmsMediaDomain;
  label: string;
  defaultAspect: AspectPresetId;
  defaultTool: StudioToolId;
  maxEdgePx: number;
  defaultWebpQuality: number;
  recommendTransparent: boolean;
  hint: string;
}

const p = (
  domain: CmsMediaDomain,
  label: string,
  defaultAspect: AspectPresetId,
  defaultTool: StudioToolId,
  maxEdgePx: number,
  defaultWebpQuality: number,
  hint: string
): DomainStudioProfile => ({
  domain,
  label,
  defaultAspect,
  defaultTool,
  maxEdgePx,
  defaultWebpQuality,
  recommendTransparent: false,
  hint,
});

const DOMAIN_PROFILES: Record<CmsMediaDomain, DomainStudioProfile> = {
  'artikel-cover': p('artikel-cover', 'Sampul Artikel', '16:9', 'autofix', 1600, 0.85, 'Banner 16:9 atau Muatkan Utuh agar foto HP berdiri tidak terpotong.'),
  'artikel-inline': p('artikel-inline', 'Foto Isi Artikel', 'free', 'autofix', 1440, 0.84, 'Gunakan Sensor Mozaik untuk wajah siswa atau dokumen bila perlu.'),
  'artikel-avatar': p('artikel-avatar', 'Avatar Penulis', '1:1', 'cutout', 1080, 0.88, 'Rasio 1:1 rapi dengan latar netral atau pas foto.'),
  guru: p('guru', 'Foto Pendidik', '3:4', 'cutout', 1080, 0.88, 'Gunakan Hapus Background lalu pilih warna Pas Foto atau Abu Studio.'),
  fasilitas: p('fasilitas', 'Foto Fasilitas', '16:9', 'autofix', 1600, 0.85, 'Gunakan Perbaiki Otomatis agar ruang kelas atau gedung tampak terang.'),
  ekskul: p('ekskul', 'Kegiatan Ekskul', '16:9', 'autofix', 1600, 0.85, 'Foto aksi kegiatan ekskul optimal di WebP agar galeri cepat dimuat.'),
  prestasi: p('prestasi', 'Foto Prestasi', '3:4', 'cutout', 1600, 0.86, 'Cocok memakai rasio 3:4 atau 4:3 untuk potret juara & penyerahan piala.'),
  alumni: p('alumni', 'Foto Alumni', '3:4', 'cutout', 1080, 0.88, 'Rasio potret 3:4 menjaga proporsi wajah tetap konsisten.'),
  identitas: p('identitas', 'Identitas Sekolah', '16:9', 'autofix', 1920, 0.86, 'Untuk logo, pilih slot logo agar rasio 1:1 & latar transparan aktif.'),
  konten: p('konten', 'Konten Beranda', '4:5', 'autofix', 1600, 0.86, 'Foto pendamping Visi & Misi optimal di rasio 4:5 atau 4:3.'),
  umum: p('umum', 'Media Umum', 'free', 'cutout', 1600, 0.85, 'Aset umum disimpan terstandarisasi WebP ke pustaka media sekolah.'),
};

export function getDomainStudioProfile(
  domain: CmsMediaDomain,
  slot?: string | null
): DomainStudioProfile {
  const base = DOMAIN_PROFILES[domain] || DOMAIN_PROFILES.umum;
  const cleanSlot = String(slot || '').trim().toLowerCase();

  if (domain === 'identitas' && cleanSlot === 'logo') {
    return {
      ...base,
      label: 'Logo Sekolah',
      defaultAspect: '1:1',
      defaultTool: 'cutout',
      maxEdgePx: 1024,
      defaultWebpQuality: 0.94,
      recommendTransparent: true,
      hint: 'Hapus latar putih logo lalu simpan sebagai WebP/PNG transparan.',
    };
  }

  if (domain === 'identitas' && cleanSlot.startsWith('pilar-')) {
    return {
      ...base,
      label: 'Foto Pilar Lulusan',
      defaultAspect: '3:4',
      defaultTool: 'cutout',
      maxEdgePx: 1200,
      defaultWebpQuality: 0.88,
      recommendTransparent: true,
      hint: 'Potong latar belakang agar foto pilar menyatu rapi di adegan gerbang.',
    };
  }

  return base;
}

export function buildCanonicalPreviewPath(options: {
  domain: CmsMediaDomain;
  entitySlug: string;
  slot?: string;
  year?: string;
  format?: OutputFormat;
}): { folder: string; fileName: string; fullPath: string } {
  const target = buildCloudinaryTarget({
    domain: options.domain,
    entitySlug: options.entitySlug,
    slot: options.slot,
    yearOverride: options.year,
    sha256Hex: 'a1b2c3d4',
  });
  const ext = options.format === 'image/png' ? 'png' : 'webp';
  const fileName = `${target.leafPublicId}.${ext}`;
  return { folder: target.folder, fileName, fullPath: `${target.folder}/${fileName}` };
}
