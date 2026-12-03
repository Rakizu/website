import { z } from 'zod';
import { optionalImageSrcSchema } from '@/lib/validators/identitas';

export const guruCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama pendidik minimal 2 karakter').max(120),
  mapel: z.string().trim().max(120).default(''),
  quote: z.string().trim().max(500).default(''),
  image: optionalImageSrcSchema.default(''),
});
export const guruUpdateSchema = guruCreateSchema.partial();

export const fasilitasCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama fasilitas minimal 2 karakter').max(120),
  deskripsi: z.string().trim().max(600).default(''),
  image: optionalImageSrcSchema.default(''),
});
export const fasilitasUpdateSchema = fasilitasCreateSchema.partial();

export const ekskulCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama program minimal 2 karakter').max(120),
  deskripsi: z.string().trim().max(800).default(''),
  kategori: z.enum(['Akademik', 'Non-Akademik']).default('Akademik'),
  mainImage: optionalImageSrcSchema.default(''),
  galleryImages: z.array(optionalImageSrcSchema).max(24, 'Maksimal 24 foto galeri').default([]),
});
export const ekskulUpdateSchema = ekskulCreateSchema.partial();

export const prestasiCreateSchema = z.object({
  nama: z.string().trim().min(2, 'Nama peraih prestasi minimal 2 karakter').max(120),
  judul: z.string().trim().min(2, 'Judul prestasi minimal 2 karakter').max(180),
  tingkat: z.string().trim().max(80).default('Sekolah'),
  tahun: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Tahun prestasi harus berupa 4 digit angka')
    .default(String(new Date().getFullYear())),
  kutipan: z.string().trim().max(500).default(''),
  image: optionalImageSrcSchema.default(''),
});
export const prestasiUpdateSchema = prestasiCreateSchema.partial();

export const artikelCreateSchema = z.object({
  judul: z.string().trim().min(5, 'Judul artikel minimal 5 karakter').max(200),
  kategori: z.string().trim().max(60).default('Edukasi'),
  tanggal: z.string().trim().max(40).optional(),
  excerpt: z.string().trim().max(500).default(''),
  image: optionalImageSrcSchema.default(''),
  content: z.string().max(100_000).default(''),
  penulis: z.string().trim().max(120).optional(),
  author_role: z.string().trim().max(120).optional(),
  author_avatar: optionalImageSrcSchema.optional(),
  tags: z.array(z.string().trim().max(40)).max(12, 'Maksimal 12 tag').default([]),
  status: z.enum(['Published', 'Draft']).default('Draft'),
});
export const artikelUpdateSchema = artikelCreateSchema.partial();
