import { z } from 'zod';
import { safeImageSrcSchema } from '@/lib/validators/identitas';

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
  image: safeImageSrcSchema,
  imageAlt: z
    .string()
    .trim()
    .min(4, 'Teks alternatif gambar minimal 4 karakter')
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
    .regex(/^\d{9,15}$/, 'Nomor WhatsApp harus berupa 9 sampai 15 digit angka (mis. 62853...)'),
  emailKontak: z
    .string()
    .trim()
    .email('Format email kontak tidak valid')
    .max(120),
});

export const kontenPayloadSchema = z.object({
  visiMisi: visiMisiSchema,
  kurikulum: kurikulumConfigSchema,
  spmbConfig: spmbConfigSchema,
});

export type VisiMisiCms = z.infer<typeof visiMisiSchema>;
export type KurikulumSesiCms = z.infer<typeof kurikulumSesiSchema>;
export type KurikulumConfigCms = z.infer<typeof kurikulumConfigSchema>;
export type SpmbConfigCms = z.infer<typeof spmbConfigSchema>;
export type KontenPayload = z.infer<typeof kontenPayloadSchema>;
