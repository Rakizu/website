import { z } from 'zod';

export const PILLAR_IDS = ['sholeh', 'mandiri', 'kreatif', 'berprestasi'] as const;
export type PillarId = (typeof PILLAR_IDS)[number];

/**
 * Validates CMS image URLs so only Cloudinary CDN (`res.cloudinary.com`), safe `https://`,
 * or legacy local `/uploads/` / `/logo.png` paths without traversal are stored.
 */
export const safeImageSrcSchema = z
  .string()
  .trim()
  .min(1, 'Path atau URL gambar wajib diisi')
  .max(500, 'Path gambar terlalu panjang')
  .refine(
    (val) => {
      if (val.includes('..') || val.includes('\\')) return false;
      if (val.startsWith('/uploads/') || val === '/logo.png') return true;
      try {
        const url = new URL(val);
        return url.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Gunakan gambar unggahan Cloudinary/CMS (/uploads/...) atau URL https yang valid' }
  );

export const optionalImageSrcSchema = safeImageSrcSchema.or(z.literal(''));

export const targetLulusanItemSchema = z.object({
  id: z.enum(PILLAR_IDS),
  judul: z.string().trim().min(2, 'Judul pilar minimal 2 karakter').max(40, 'Judul pilar maksimal 40 karakter'),
  tag: z.string().trim().min(2, 'Label badge minimal 2 karakter').max(50, 'Label badge maksimal 50 karakter'),
  deskripsi: z
    .string()
    .trim()
    .min(10, 'Deskripsi pilar minimal 10 karakter')
    .max(400, 'Deskripsi pilar maksimal 400 karakter'),
  image: safeImageSrcSchema,
  alt: z.string().trim().min(4, 'Teks alternatif gambar minimal 4 karakter').max(180, 'Teks alternatif maksimal 180 karakter'),
});

export const sekolahIdentitasSchema = z.object({
  nama: z.string().trim().min(3, 'Nama sekolah minimal 3 karakter').max(100, 'Nama sekolah maksimal 100 karakter'),
  npsn: z.string().trim().regex(/^\d{6,12}$/, 'NPSN harus berupa 6 sampai 12 digit angka'),
  alamat: z.string().trim().min(5, 'Alamat minimal 5 karakter').max(220, 'Alamat maksimal 220 karakter'),
  jamOperasional: z.string().trim().min(3, 'Jam operasional wajib diisi').max(100, 'Jam operasional maksimal 100 karakter'),
  tagline: z.string().trim().min(5, 'Tagline minimal 5 karakter').max(220, 'Tagline maksimal 220 karakter'),
  tahunAjaran: z.string().trim().min(4, 'Tahun ajaran wajib diisi').max(30, 'Tahun ajaran maksimal 30 karakter'),
  kuota: z.coerce
    .number()
    .int('Kuota harus bilangan bulat')
    .min(1, 'Kuota minimal 1 siswa')
    .max(2000, 'Kuota maksimal 2000 siswa'),
  eyebrowText: z.string().trim().min(2, 'Eyebrow Gate wajib diisi').max(60, 'Eyebrow maksimal 60 karakter'),
  regionTag: z.string().trim().min(2, 'Tag wilayah wajib diisi').max(60, 'Tag wilayah maksimal 60 karakter'),
  heroImage: safeImageSrcSchema,
  heroAlt: z.string().trim().min(4, 'Teks alternatif foto Hero minimal 4 karakter').max(200, 'Teks alternatif maksimal 200 karakter'),
  logo: safeImageSrcSchema,
});

export const identitasPayloadSchema = z.object({
  sekolah: sekolahIdentitasSchema,
  targetLulusan: z
    .array(targetLulusanItemSchema)
    .length(PILLAR_IDS.length, 'Harus tepat 4 pilar target lulusan')
    .refine(
      (items) => {
        const ids = new Set(items.map((item) => item.id));
        return PILLAR_IDS.every((id) => ids.has(id));
      },
      { message: 'Keempat ID pilar (sholeh, mandiri, kreatif, berprestasi) wajib lengkap' }
    ),
});

export type TargetLulusanCmsItem = z.infer<typeof targetLulusanItemSchema>;
export type SekolahIdentitas = z.infer<typeof sekolahIdentitasSchema>;
export type IdentitasPayload = z.infer<typeof identitasPayloadSchema>;
