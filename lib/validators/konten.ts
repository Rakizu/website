import { z } from 'zod';
import { optionalImageSrcSchema } from '@/lib/validators/identitas';

export const visiMisiSchema = z.object({
  eyebrow: z
    .string()
    .trim()
    .min(2, 'Eyebrow Visi & Misi minimal 2 karakter')
    .max(60, 'Eyebrow maksimal 60 karakter'),
  headlineLines: z
    .array(z.string().trim().min(2, 'Setiap baris tajuk wajib diisi').max(60))
    .length(5, 'Tajuk Visi & Misi harus terdiri dari tepat 5 baris'),
  highlightIndex: z.coerce
    .number()
    .int()
    .min(0)
    .max(4)
    .default(2),
  deskripsi: z
    .string()
    .trim()
    .min(10, 'Deskripsi Visi & Misi minimal 10 karakter')
    .max(600, 'Deskripsi maksimal 600 karakter'),
  image: optionalImageSrcSchema,
  imageAlt: z
    .string()
    .trim()
    .max(180, 'Teks alternatif maksimal 180 karakter'),
});

export const kurikulumSesiSchema = z.object({
  nama: z.string().trim().min(2, 'Nama sesi wajib diisi').max(60),
  waktu: z.string().trim().min(2, 'Rentang waktu wajib diisi').max(60),
  fokus: z.string().trim().min(5, 'Fokus pembelajaran wajib diisi').max(300),
});

export const kurikulumConfigSchema = z.object({
  badge: z.string().trim().min(2, 'Badge kurikulum wajib diisi').max(60),
  judul: z.string().trim().min(2, 'Judul kurikulum wajib diisi').max(80),
  subjudul: z.string().trim().min(10, 'Subjudul kurikulum minimal 10 karakter').max(320),
  konsep: z.string().trim().min(2, 'Konsep utama wajib diisi').max(80),
  fokusKonsep: z.string().trim().min(5, 'Deskripsi konsep wajib diisi').max(320),
  sesi: z
    .array(kurikulumSesiSchema)
    .min(1, 'Minimal harus ada 1 sesi kurikulum')
    .max(8, 'Maksimal 8 sesi kurikulum'),
});

export const spmbConfigSchema = z.object({
  judul: z.string().trim().min(3, 'Judul SPMB wajib diisi').max(80),
  deskripsi: z.string().trim().min(10, 'Deskripsi SPMB minimal 10 karakter').max(320),
  whatsapp: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^\d{9,15}$/.test(v),
      'Nomor WhatsApp harus kosong atau 9 sampai 15 digit angka (mis. 62853...)'
    ),
  emailKontak: z
    .string()
    .trim()
    .email('Format email kontak tidak valid')
    .max(120),
});

export const sectionCopySchema = z.object({
  guru: z.object({
    eyebrow: z.string().trim().min(2, 'Eyebrow pendidik minimal 2 karakter').max(40),
    judul: z.string().trim().min(2, 'Judul pendidik minimal 2 karakter').max(100),
  }),
  fasilitas: z.object({
    judul: z.string().trim().min(2, 'Judul fasilitas minimal 2 karakter').max(80),
    deskripsi: z.string().trim().min(5, 'Deskripsi fasilitas minimal 5 karakter').max(200),
  }),
  ekskulAkademik: z.object({
    eyebrow: z.string().trim().min(2, 'Eyebrow ekskul akademik minimal 2 karakter').max(40),
    judul: z.string().trim().min(2, 'Judul ekskul akademik minimal 2 karakter').max(80),
  }),
  ekskulNonAkademik: z.object({
    eyebrow: z.string().trim().min(2, 'Eyebrow ekskul non-akademik minimal 2 karakter').max(50),
    watermark: z.string().trim().min(2, 'Watermark minimal 2 karakter').max(40),
    buttonLabel: z.string().trim().min(2, 'Label tombol minimal 2 karakter').max(40),
    gallerySubtitle: z.string().trim().min(2, 'Subjudul galeri minimal 2 karakter').max(120),
  }),
  prestasi: z.object({
    coverTitle: z.string().trim().min(2, 'Judul sampul minimal 2 karakter').max(60),
    arabicTitle: z.string().trim().min(2, 'Judul Arab minimal 2 karakter').max(60),
    subtitle: z.string().trim().min(2, 'Subjudul prestasi minimal 2 karakter').max(80),
    closingQuote: z.string().trim().min(2, 'Kutipan penutup minimal 2 karakter').max(200),
    closingSubtitle: z.string().trim().min(2, 'Subjudul penutup minimal 2 karakter').max(80),
  }),
  artikel: z.object({
    judul: z.string().trim().min(2, 'Judul artikel minimal 2 karakter').max(80),
    ctaLabel: z.string().trim().min(2, 'Label tombol artikel minimal 2 karakter').max(50),
  }),
});

const optionalHttpsUrlSchema = z
  .string()
  .trim()
  .max(240, 'URL terlalu panjang')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'URL media sosial harus diawali https://' }
  )
  .default('');

export const footerConfigSchema = z.object({
  bigHeadline: z.string().trim().min(2, 'Tajuk besar footer minimal 2 karakter').max(40),
  taglineSuffix: z.string().trim().max(160).default(''),
  whatsapp: z
    .string()
    .trim()
    .refine((val) => !val || /^\d{9,15}$/.test(val), {
      message: 'Nomor WhatsApp footer harus 9 sampai 15 digit angka atau dikosongkan',
    })
    .default(''),
  instagramUrl: optionalHttpsUrlSchema,
  youtubeUrl: optionalHttpsUrlSchema,
  facebookUrl: optionalHttpsUrlSchema,
  tiktokUrl: optionalHttpsUrlSchema,
  copyrightText: z.string().trim().max(120).default(''),
});

export const kontenPayloadSchema = z.object({
  visiMisi: visiMisiSchema,
  kurikulum: kurikulumConfigSchema,
  spmbConfig: spmbConfigSchema,
  sectionCopy: sectionCopySchema.optional(),
  footerConfig: footerConfigSchema.optional(),
});

export type VisiMisiCms = z.infer<typeof visiMisiSchema>;
export type KurikulumSesiCms = z.infer<typeof kurikulumSesiSchema>;
export type KurikulumConfigCms = z.infer<typeof kurikulumConfigSchema>;
export type SpmbConfigCms = z.infer<typeof spmbConfigSchema>;
export type SectionCopyCms = z.infer<typeof sectionCopySchema>;
export type FooterConfigCms = z.infer<typeof footerConfigSchema>;
export type KontenPayload = z.infer<typeof kontenPayloadSchema> & {
  sectionCopy: SectionCopyCms;
  footerConfig: FooterConfigCms;
};
