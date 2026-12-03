import 'server-only';
import { cache } from 'react';
import fs from 'fs';
import path from 'path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';

export interface CmsArtikel {
  id: string;
  judul: string;
  kategori: string;
  tanggal: string;
  excerpt: string;
  image: string;
  content: string;
  penulis?: string;
  author_role?: string;
  author_avatar?: string;
  tags?: string[];
  status?: 'Published' | 'Draft' | string;
  waktu_baca?: string;
}

export interface CmsGuru {
  id: string;
  nama: string;
  mapel: string;
  quote: string;
  image: string;
}

export interface CmsFasilitas {
  id: string;
  nama: string;
  deskripsi: string;
  image: string;
}

export interface CmsEkskul {
  id: string;
  nama: string;
  deskripsi: string;
  kategori: 'Akademik' | 'Non-Akademik' | string;
  mainImage: string;
  galleryImages: string[];
}

export interface CmsPrestasi {
  id: string;
  nama: string;
  judul: string;
  tingkat: string;
  tahun: string;
  kutipan: string;
  image: string;
}

export interface CmsAlumni {
  id: string;
  nama: string;
  tahunLulus: string;
  tujuan: string;
  testimoni: string;
  image: string;
}

export interface CmsRawJson {
  sekolah?: Record<string, unknown>;
  targetLulusan?: Array<Record<string, unknown>>;
  visiMisi?: Record<string, unknown>;
  kurikulum?: Record<string, unknown>;
  spmb?: Record<string, unknown>;
  kontak?: Array<Record<string, unknown>>;
  guru?: CmsGuru[];
  fasilitas?: CmsFasilitas[];
  ekskul?: CmsEkskul[];
  prestasi?: CmsPrestasi[];
  alumni?: CmsAlumni[];
  artikel?: CmsArtikel[];
}

const DATA_FILE_PATH = path.join(process.cwd(), 'content', 'data.json');

export function readLocalCmsJsonFallback(): CmsRawJson {
  try {
    const raw = fs.readFileSync(DATA_FILE_PATH, 'utf8');
    return JSON.parse(raw) as CmsRawJson;
  } catch {
    return {};
  }
}

function tryGetSupabase(): SupabaseClient | null {
  try {
    return getSupabaseAdmin();
  } catch {
    return null;
  }
}

function isMissingRelationError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    String(err.message || '').includes('does not exist') ||
    String(err.message || '').includes('schema cache')
  );
}

export async function getSiteSettingRecord<T>(key: string): Promise<T | null> {
  const supabase = tryGetSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('cms_site_settings')
    .select('value')
    .eq('key', key)
    .maybeSingle();

  if (error || !data) return null;
  return (data.value as T) ?? null;
}

export async function getSiteSettingsBatch(
  keys: string[]
): Promise<Record<string, unknown> | null> {
  const supabase = tryGetSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('cms_site_settings')
    .select('key, value')
    .in('key', keys);

  if (error) {
    if (!isMissingRelationError(error)) {
      console.error('[cms/repository] getSiteSettingsBatch error:', error.message);
    }
    return null;
  }

  const map: Record<string, unknown> = {};
  for (const row of data || []) {
    map[String(row.key)] = row.value;
  }
  return map;
}

export async function upsertSiteSettingsBatch(
  entries: Array<{ key: string; value: unknown }>,
  updatedBy?: string | null
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const rows = entries.map((entry) => ({
    key: entry.key,
    value: entry.value,
    updated_by: updatedBy || null,
  }));

  const { error } = await supabase
    .from('cms_site_settings')
    .upsert(rows, { onConflict: 'key' });

  if (error) {
    throw new Error(error.message || 'Gagal menyimpan pengaturan CMS ke Supabase.');
  }
}

function mapArticleRow(row: Record<string, unknown>): CmsArtikel {
  return {
    id: String(row.id || ''),
    judul: String(row.judul || ''),
    kategori: String(row.kategori || 'Edukasi'),
    tanggal: String(row.tanggal || ''),
    excerpt: String(row.excerpt || ''),
    image: String(row.image || ''),
    content: String(row.content || ''),
    penulis: row.penulis ? String(row.penulis) : 'Tim Redaksi',
    author_role: row.author_role ? String(row.author_role) : 'Editor Utama',
    author_avatar: row.author_avatar ? String(row.author_avatar) : '',
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    status: row.status === 'Published' ? 'Published' : 'Draft',
    waktu_baca: row.waktu_baca ? String(row.waktu_baca) : '3 Menit Baca',
  };
}

function mapEkskulRow(row: Record<string, unknown>): CmsEkskul {
  return {
    id: String(row.id || ''),
    nama: String(row.nama || ''),
    deskripsi: String(row.deskripsi || ''),
    kategori: row.kategori === 'Non-Akademik' ? 'Non-Akademik' : 'Akademik',
    mainImage: String(row.main_image ?? row.mainImage ?? ''),
    galleryImages: Array.isArray(row.gallery_images ?? row.galleryImages)
      ? ((row.gallery_images ?? row.galleryImages) as unknown[]).map(String)
      : [],
  };
}

export async function listCmsArticles(options: { publishedOnly?: boolean } = {}): Promise<CmsArtikel[]> {
  const supabase = tryGetSupabase();
  if (supabase) {
    let query = supabase
      .from('cms_articles')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('published_at', { ascending: false });

    if (options.publishedOnly) {
      query = query.eq('status', 'Published');
    }

    const { data, error } = await query;
    if (!error) {
      return (data || []).map((r) => mapArticleRow(r as Record<string, unknown>));
    }
    if (!isMissingRelationError(error)) {
      console.error('[cms/repository] listCmsArticles error:', error.message);
      return [];
    }
    console.warn('[cms/repository] fallback content/data.json: tabel cms_articles belum tersedia.');
  } else {
    console.warn('[cms/repository] fallback content/data.json: konfigurasi Supabase tidak tersedia.');
  }

  const local = readLocalCmsJsonFallback().artikel || [];
  return options.publishedOnly ? local.filter((a) => a.status !== 'Draft') : local;
}

export async function getCmsArticleById(id: string): Promise<CmsArtikel | null> {
  const supabase = tryGetSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from('cms_articles')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (!error) {
      return data ? mapArticleRow(data as Record<string, unknown>) : null;
    }
    if (!isMissingRelationError(error)) {
      console.error('[cms/repository] getCmsArticleById error:', error.message);
      return null;
    }
    console.warn('[cms/repository] fallback content/data.json: tabel cms_articles belum tersedia.');
  } else {
    console.warn('[cms/repository] fallback content/data.json: konfigurasi Supabase tidak tersedia.');
  }

  const local = readLocalCmsJsonFallback().artikel || [];
  return local.find((a) => a.id === id) || null;
}

export async function createCmsArticle(
  input: CmsArtikel,
  createdBy?: string | null
): Promise<CmsArtikel> {
  const supabase = getSupabaseAdmin();
  const { data: minOrderRow } = await supabase
    .from('cms_articles')
    .select('sort_order')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();

  const nextTopOrder = typeof minOrderRow?.sort_order === 'number' ? minOrderRow.sort_order - 1 : 0;

  const { data, error } = await supabase
    .from('cms_articles')
    .insert({
      id: input.id,
      judul: input.judul,
      kategori: input.kategori,
      tanggal: input.tanggal,
      excerpt: input.excerpt,
      image: input.image,
      content: input.content,
      penulis: input.penulis || 'Tim Redaksi',
      author_role: input.author_role || 'Editor Utama',
      author_avatar: input.author_avatar || '',
      tags: input.tags || [],
      status: input.status === 'Draft' ? 'Draft' : 'Published',
      waktu_baca: input.waktu_baca || '3 Menit Baca',
      sort_order: nextTopOrder,
      created_by: createdBy || null,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Gagal menyimpan artikel ke Supabase.');
  }
  return mapArticleRow(data as Record<string, unknown>);
}

export async function updateCmsArticle(
  id: string,
  patch: Partial<CmsArtikel>
): Promise<CmsArtikel | null> {
  const existing = await getCmsArticleById(id);
  if (!existing) return null;

  const supabase = getSupabaseAdmin();
  const contentToUse = patch.content !== undefined ? patch.content : existing.content;
  const wordCount = contentToUse.trim() ? contentToUse.trim().split(/\s+/).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const { data, error } = await supabase
    .from('cms_articles')
    .update({
      judul: patch.judul ?? existing.judul,
      kategori: patch.kategori ?? existing.kategori,
      tanggal: patch.tanggal ?? existing.tanggal,
      excerpt: patch.excerpt ?? existing.excerpt,
      image: patch.image ?? existing.image,
      content: contentToUse,
      penulis: patch.penulis ?? existing.penulis ?? 'Tim Redaksi',
      author_role: patch.author_role ?? existing.author_role ?? 'Editor Utama',
      author_avatar: patch.author_avatar ?? existing.author_avatar ?? '',
      tags: patch.tags ?? existing.tags ?? [],
      status: (patch.status ?? existing.status) === 'Draft' ? 'Draft' : 'Published',
      waktu_baca: `${readingTime} Menit Baca`,
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapArticleRow(data as Record<string, unknown>) : null;
}

export async function deleteCmsArticle(id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { error, count } = await supabase
    .from('cms_articles')
    .delete({ count: 'exact' })
    .eq('id', id);

  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

async function listSimpleCollection<T>(
  tableName: string,
  localKey: keyof CmsRawJson,
  mapper?: (row: Record<string, unknown>) => T
): Promise<T[]> {
  const supabase = tryGetSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!error) {
      const rows = data || [];
      return mapper
        ? rows.map((r) => mapper(r as Record<string, unknown>))
        : (rows as T[]);
    }
    if (!isMissingRelationError(error)) {
      console.error(`[cms/repository] listSimpleCollection(${tableName}) error:`, error.message);
      return [];
    }
    console.warn(`[cms/repository] fallback content/data.json: tabel ${tableName} belum tersedia.`);
  } else {
    console.warn(`[cms/repository] fallback content/data.json: konfigurasi Supabase tidak tersedia.`);
  }
  return (readLocalCmsJsonFallback()[localKey] as T[] | undefined) || [];
}

async function getSimpleItemById<T extends { id: string }>(
  tableName: string,
  id: string,
  localKey: keyof CmsRawJson,
  mapper?: (row: Record<string, unknown>) => T
): Promise<T | null> {
  const supabase = tryGetSupabase();
  if (supabase) {
    const { data, error } = await supabase.from(tableName).select('*').eq('id', id).maybeSingle();
    if (!error) {
      if (!data) return null;
      return mapper ? mapper(data as Record<string, unknown>) : (data as T);
    }
    if (!isMissingRelationError(error)) {
      console.error(`[cms/repository] getSimpleItemById(${tableName}) error:`, error.message);
      return null;
    }
    console.warn(`[cms/repository] fallback content/data.json: tabel ${tableName} belum tersedia.`);
  } else {
    console.warn(`[cms/repository] fallback content/data.json: konfigurasi Supabase tidak tersedia.`);
  }
  const fallback = (readLocalCmsJsonFallback()[localKey] as T[] | undefined) || [];
  return fallback.find((item) => item.id === id) || null;
}

async function deleteSimpleItem(tableName: string, id: string): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  const { error, count } = await supabase
    .from(tableName)
    .delete({ count: 'exact' })
    .eq('id', id);

  if (error) throw new Error(error.message);
  return (count ?? 0) > 0;
}

export const listCmsTeachers = () => listSimpleCollection<CmsGuru>('cms_teachers', 'guru');
export const getCmsTeacherById = (id: string) => getSimpleItemById<CmsGuru>('cms_teachers', id, 'guru');
export const deleteCmsTeacher = (id: string) => deleteSimpleItem('cms_teachers', id);

export async function createCmsTeacher(input: CmsGuru): Promise<CmsGuru> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('cms_teachers')
    .insert({
      id: input.id,
      nama: input.nama,
      mapel: input.mapel || '',
      quote: input.quote || '',
      image: input.image || '',
      sort_order: Date.now() % 1_000_000_000,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menambah data pendidik.');
  return data as CmsGuru;
}

export async function updateCmsTeacher(id: string, patch: Partial<CmsGuru>): Promise<CmsGuru | null> {
  const supabase = getSupabaseAdmin();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.nama !== undefined) cleanPatch.nama = patch.nama;
  if (patch.mapel !== undefined) cleanPatch.mapel = patch.mapel;
  if (patch.quote !== undefined) cleanPatch.quote = patch.quote;
  if (patch.image !== undefined) cleanPatch.image = patch.image;

  const { data, error } = await supabase
    .from('cms_teachers')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as CmsGuru | null) || null;
}

export const listCmsFacilities = () => listSimpleCollection<CmsFasilitas>('cms_facilities', 'fasilitas');
export const getCmsFacilityById = (id: string) =>
  getSimpleItemById<CmsFasilitas>('cms_facilities', id, 'fasilitas');
export const deleteCmsFacility = (id: string) => deleteSimpleItem('cms_facilities', id);

export async function createCmsFacility(input: CmsFasilitas): Promise<CmsFasilitas> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('cms_facilities')
    .insert({
      id: input.id,
      nama: input.nama,
      deskripsi: input.deskripsi || '',
      image: input.image || '',
      sort_order: Date.now() % 1_000_000_000,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menambah fasilitas.');
  return data as CmsFasilitas;
}

export async function updateCmsFacility(
  id: string,
  patch: Partial<CmsFasilitas>
): Promise<CmsFasilitas | null> {
  const supabase = getSupabaseAdmin();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.nama !== undefined) cleanPatch.nama = patch.nama;
  if (patch.deskripsi !== undefined) cleanPatch.deskripsi = patch.deskripsi;
  if (patch.image !== undefined) cleanPatch.image = patch.image;

  const { data, error } = await supabase
    .from('cms_facilities')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as CmsFasilitas | null) || null;
}

export const listCmsExtracurriculars = () =>
  listSimpleCollection<CmsEkskul>('cms_extracurriculars', 'ekskul', mapEkskulRow);
export const getCmsExtracurricularById = (id: string) =>
  getSimpleItemById<CmsEkskul>('cms_extracurriculars', id, 'ekskul', mapEkskulRow);
export const deleteCmsExtracurricular = (id: string) => deleteSimpleItem('cms_extracurriculars', id);

export async function createCmsExtracurricular(input: CmsEkskul): Promise<CmsEkskul> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('cms_extracurriculars')
    .insert({
      id: input.id,
      nama: input.nama,
      deskripsi: input.deskripsi || '',
      kategori: input.kategori === 'Non-Akademik' ? 'Non-Akademik' : 'Akademik',
      main_image: input.mainImage || '',
      gallery_images: Array.isArray(input.galleryImages) ? input.galleryImages : [],
      sort_order: Date.now() % 1_000_000_000,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menambah ekstrakurikuler.');
  return mapEkskulRow(data as Record<string, unknown>);
}

export async function updateCmsExtracurricular(
  id: string,
  patch: Partial<CmsEkskul>
): Promise<CmsEkskul | null> {
  const supabase = getSupabaseAdmin();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.nama !== undefined) cleanPatch.nama = patch.nama;
  if (patch.deskripsi !== undefined) cleanPatch.deskripsi = patch.deskripsi;
  if (patch.kategori !== undefined) {
    cleanPatch.kategori = patch.kategori === 'Non-Akademik' ? 'Non-Akademik' : 'Akademik';
  }
  if (patch.mainImage !== undefined) cleanPatch.main_image = patch.mainImage;
  if (patch.galleryImages !== undefined) cleanPatch.gallery_images = patch.galleryImages;

  const { data, error } = await supabase
    .from('cms_extracurriculars')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data ? mapEkskulRow(data as Record<string, unknown>) : null;
}

export const listCmsAchievements = () =>
  listSimpleCollection<CmsPrestasi>('cms_achievements', 'prestasi');
export const getCmsAchievementById = (id: string) =>
  getSimpleItemById<CmsPrestasi>('cms_achievements', id, 'prestasi');
export const deleteCmsAchievement = (id: string) => deleteSimpleItem('cms_achievements', id);

export async function createCmsAchievement(input: CmsPrestasi): Promise<CmsPrestasi> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('cms_achievements')
    .insert({
      id: input.id,
      nama: input.nama,
      judul: input.judul,
      tingkat: input.tingkat || 'Sekolah',
      tahun: input.tahun || String(new Date().getFullYear()),
      kutipan: input.kutipan || '',
      image: input.image || '',
      sort_order: Date.now() % 1_000_000_000,
    })
    .select('*')
    .single();
  if (error || !data) throw new Error(error?.message || 'Gagal menyimpan prestasi.');
  return data as CmsPrestasi;
}

export async function updateCmsAchievement(
  id: string,
  patch: Partial<CmsPrestasi>
): Promise<CmsPrestasi | null> {
  const supabase = getSupabaseAdmin();
  const cleanPatch: Record<string, unknown> = {};
  if (patch.nama !== undefined) cleanPatch.nama = patch.nama;
  if (patch.judul !== undefined) cleanPatch.judul = patch.judul;
  if (patch.tingkat !== undefined) cleanPatch.tingkat = patch.tingkat;
  if (patch.tahun !== undefined) cleanPatch.tahun = patch.tahun;
  if (patch.kutipan !== undefined) cleanPatch.kutipan = patch.kutipan;
  if (patch.image !== undefined) cleanPatch.image = patch.image;

  const { data, error } = await supabase
    .from('cms_achievements')
    .update(cleanPatch)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as CmsPrestasi | null) || null;
}

export async function recordCmsMediaAsset(input: {
  publicId: string;
  secureUrl: string;
  folder: string;
  domain: CmsMediaDomain;
  entitySlug: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sha256Hash: string;
  uploadedBy?: string | null;
}): Promise<boolean> {
  const supabase = tryGetSupabase();
  if (!supabase) return false;

  const { error } = await supabase.from('cms_media_assets').upsert(
    {
      public_id: input.publicId,
      secure_url: input.secureUrl,
      folder: input.folder,
      domain: input.domain,
      entity_slug: input.entitySlug,
      mime_type: input.mimeType,
      format: input.format,
      size_bytes: input.sizeBytes,
      width: input.width,
      height: input.height,
      sha256_hash: input.sha256Hash,
      uploaded_by: input.uploadedBy || null,
    },
    { onConflict: 'public_id' }
  );

  if (error) {
    if (isMissingRelationError(error)) {
      console.warn('[cms/repository] cms_media_assets table not yet migrated; skipping audit row.');
      return false;
    }
    console.error('[cms/repository] recordCmsMediaAsset error:', error.message);
    return false;
  }

  return true;
}

export interface PublicSectionAvailability {
  guru: boolean;
  fasilitas: boolean;
  ekskulAkademik: boolean;
  ekskulNonAkademik: boolean;
  prestasi: boolean;
  artikel: boolean;
}

/**
 * Checks whether each public collection has at least one visible item so layout links
 * stay synchronized with hidden empty sections.
 */
export const getPublicSectionAvailability = cache(
  async (): Promise<PublicSectionAvailability> => {
    const supabase = tryGetSupabase();
    if (!supabase) {
      const local = readLocalCmsJsonFallback();
      const ekskul = local.ekskul || [];
      const artikel = (local.artikel || []).filter((a) => a.status !== 'Draft');
      return {
        guru: (local.guru || []).length > 0,
        fasilitas: (local.fasilitas || []).length > 0,
        ekskulAkademik: ekskul.some((e) => e.kategori !== 'Non-Akademik'),
        ekskulNonAkademik: ekskul.some((e) => e.kategori === 'Non-Akademik'),
        prestasi: (local.prestasi || []).length > 0,
        artikel: artikel.length > 0,
      };
    }

    const [teachers, facilities, ak, nonAk, achievements, articles] = await Promise.all([
      supabase.from('cms_teachers').select('id', { count: 'exact', head: true }),
      supabase.from('cms_facilities').select('id', { count: 'exact', head: true }),
      supabase
        .from('cms_extracurriculars')
        .select('id', { count: 'exact', head: true })
        .eq('kategori', 'Akademik'),
      supabase
        .from('cms_extracurriculars')
        .select('id', { count: 'exact', head: true })
        .eq('kategori', 'Non-Akademik'),
      supabase.from('cms_achievements').select('id', { count: 'exact', head: true }),
      supabase
        .from('cms_articles')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'Published'),
    ]);

    const anyMissing = [teachers, facilities, ak, nonAk, achievements, articles].some((r) =>
      isMissingRelationError(r.error)
    );
    if (anyMissing) {
      const local = readLocalCmsJsonFallback();
      const ekskul = local.ekskul || [];
      const artikel = (local.artikel || []).filter((a) => a.status !== 'Draft');
      return {
        guru: (local.guru || []).length > 0,
        fasilitas: (local.fasilitas || []).length > 0,
        ekskulAkademik: ekskul.some((e) => e.kategori !== 'Non-Akademik'),
        ekskulNonAkademik: ekskul.some((e) => e.kategori === 'Non-Akademik'),
        prestasi: (local.prestasi || []).length > 0,
        artikel: artikel.length > 0,
      };
    }

    return {
      guru: (teachers.count ?? 0) > 0,
      fasilitas: (facilities.count ?? 0) > 0,
      ekskulAkademik: (ak.count ?? 0) > 0,
      ekskulNonAkademik: (nonAk.count ?? 0) > 0,
      prestasi: (achievements.count ?? 0) > 0,
      artikel: (articles.count ?? 0) > 0,
    };
  }
);
