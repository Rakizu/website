#!/usr/bin/env node
/**
 * One-time idempotent migrator from local `content/data.json` + `/uploads/*` + external images
 * into Supabase `cms_*` tables and Cloudinary canonical folders (`smpit-tj/web/...`).
 *
 * Usage:
 *   node scripts/migrate-cms-and-cloudinary.mjs [--dry-run] [--skip-cloudinary] [--write-json]
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const ROOT_DIR = process.cwd();
const DATA_JSON_PATH = path.join(ROOT_DIR, 'content', 'data.json');
const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const SKIP_CLOUDINARY = args.has('--skip-cloudinary');
const WRITE_JSON = args.has('--write-json');

function loadEnvLocal() {
  const envPath = path.join(ROOT_DIR, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eq = trimmed.indexOf('=');
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function readCloudinaryConfig() {
  const rawUrl = (process.env.CLOUDINARY_URL || '').trim();
  const rootFolder = (process.env.CLOUDINARY_ROOT_FOLDER || 'smpit-tj/web')
    .trim()
    .replace(/^\/+|\/+$/g, '');

  if (rawUrl.startsWith('cloudinary://')) {
    try {
      const parsed = new URL(rawUrl);
      const cloudName = decodeURIComponent(parsed.hostname || '');
      const apiKey = decodeURIComponent(parsed.username || '');
      const apiSecret = decodeURIComponent(parsed.password || '');
      if (cloudName && apiKey && apiSecret) {
        return { cloudName, apiKey, apiSecret, rootFolder };
      }
    } catch {
      // Fall back to split keys.
    }
  }

  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret, rootFolder };
}

function sanitizeSlug(input, fallback = 'aset') {
  const cleaned = String(input || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return cleaned || fallback;
}

function buildTarget(cfg, { domain, slug, slot, sha256Hex, yearOverride }) {
  const dt = new Date();
  const isoDate = dt.toISOString().slice(0, 10);
  const yearMonth = isoDate.slice(0, 7);
  const yyyymmdd = isoDate.replace(/-/g, '');
  const year = yearOverride && /^\d{4}$/.test(yearOverride) ? yearOverride : isoDate.slice(0, 4);
  const entitySlug = sanitizeSlug(slug, 'aset');
  const slotSlug = sanitizeSlug(slot || slug, 'slot');
  const hash8 = sha256Hex.slice(0, 8);
  const root = cfg.rootFolder;

  switch (domain) {
    case 'artikel-cover':
      return { folder: `${root}/artikel/sampul/${yearMonth}`, publicId: `${yyyymmdd}-${entitySlug}-${hash8}`, entitySlug };
    case 'artikel-inline':
      return { folder: `${root}/artikel/konten/${yearMonth}`, publicId: `inline-${entitySlug}-${hash8}`, entitySlug };
    case 'artikel-avatar':
      return { folder: `${root}/artikel/penulis`, publicId: `penulis-${entitySlug}-${hash8}`, entitySlug };
    case 'guru':
      return { folder: `${root}/guru`, publicId: `guru-${entitySlug}-${hash8}`, entitySlug };
    case 'fasilitas':
      return { folder: `${root}/fasilitas`, publicId: `fasilitas-${entitySlug}-${hash8}`, entitySlug };
    case 'ekskul':
      return { folder: `${root}/ekskul/${entitySlug}`, publicId: `media-${hash8}`, entitySlug };
    case 'prestasi':
      return { folder: `${root}/prestasi/${year}`, publicId: `prestasi-${entitySlug}-${hash8}`, entitySlug };
    case 'alumni':
      return { folder: `${root}/alumni`, publicId: `alumni-${entitySlug}-${hash8}`, entitySlug };
    case 'identitas':
      return { folder: `${root}/identitas`, publicId: `${slotSlug}-${hash8}`, entitySlug: slotSlug };
    case 'konten':
      return { folder: `${root}/konten`, publicId: `${slotSlug}-${hash8}`, entitySlug: slotSlug };
    default:
      return { folder: `${root}/umum/${yearMonth}`, publicId: `media-${yyyymmdd}-${hash8}`, entitySlug };
  }
}

function toOptimizedUrl(rawUrl) {
  const clean = String(rawUrl || '').trim();
  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (!clean.startsWith('https://res.cloudinary.com/') || idx === -1) return clean;
  const tail = clean.slice(idx + marker.length);
  if (tail.startsWith('f_auto')) return clean;
  return `${clean.slice(0, idx + marker.length)}f_auto,q_auto/${tail}`;
}

function detectImageMime(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'image/png';
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function signParams(params, apiSecret) {
  const joined = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${joined}${apiSecret}`).digest('hex');
}

async function resolveBytes(src) {
  if (src.startsWith('/uploads/') || src.startsWith('/')) {
    const abs = path.join(ROOT_DIR, 'public', src.replace(/^\/+/, ''));
    if (!fs.existsSync(abs)) return null;
    return fs.readFileSync(abs);
  }
  if (src.startsWith('https://')) {
    const res = await fetch(src);
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  }
  return null;
}

const uploadedCache = new Map();

async function migrateImageUrl(cfg, supabase, rawUrl, meta) {
  const clean = String(rawUrl || '').trim();
  if (!clean || clean.startsWith('https://res.cloudinary.com/')) return clean;
  if (SKIP_CLOUDINARY || !cfg) return clean;

  const cacheKey = `${meta.domain}:${meta.slot || meta.slug}:${clean}`;
  if (uploadedCache.has(cacheKey)) return uploadedCache.get(cacheKey);

  const buffer = await resolveBytes(clean);
  if (!buffer) {
    console.warn(`[skip] Unreachable media source: ${clean}`);
    return clean;
  }

  const mimeType = detectImageMime(buffer);
  if (!mimeType) {
    console.warn(`[skip] Unsupported binary image format for ${clean}`);
    return clean;
  }

  const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');
  const target = buildTarget(cfg, { ...meta, sha256Hex: sha256Hash });

  if (DRY_RUN) {
    const previewUrl = `DRY_RUN:${target.folder}/${target.publicId}`;
    uploadedCache.set(cacheKey, previewUrl);
    return previewUrl;
  }

  const timestamp = String(Math.floor(Date.now() / 1000));
  const tags = ['smpit-thoriqul-jannah', 'web-cms', meta.domain].join(',');
  const signable = {
    folder: target.folder,
    overwrite: 'false',
    public_id: target.publicId,
    tags,
    timestamp,
    unique_filename: 'false',
  };

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const form = new FormData();
  form.append('file', new Blob([new Uint8Array(buffer)], { type: mimeType }), `${target.publicId}.${ext}`);
  form.append('api_key', cfg.apiKey);
  form.append('timestamp', timestamp);
  form.append('signature', signParams(signable, cfg.apiSecret));
  form.append('folder', target.folder);
  form.append('public_id', target.publicId);
  form.append('overwrite', 'false');
  form.append('unique_filename', 'false');
  form.append('tags', tags);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const payload = await res.json();
  if (!res.ok || !payload?.secure_url || !payload?.public_id) {
    throw new Error(`Cloudinary upload failed for ${clean}: ${payload?.error?.message || res.status}`);
  }

  const optimizedUrl = toOptimizedUrl(payload.secure_url);
  await supabase.from('cms_media_assets').upsert(
    {
      public_id: payload.public_id,
      secure_url: optimizedUrl,
      folder: target.folder,
      domain: meta.domain,
      entity_slug: target.entitySlug,
      mime_type: mimeType,
      format: payload.format || ext,
      size_bytes: payload.bytes || buffer.byteLength,
      width: payload.width ?? null,
      height: payload.height ?? null,
      sha256_hash: sha256Hash,
    },
    { onConflict: 'public_id' }
  );

  uploadedCache.set(cacheKey, optimizedUrl);
  console.log(`[cloudinary] ${clean} -> ${payload.public_id}`);
  return optimizedUrl;
}

async function rewriteInlineArticleImages(cfg, supabase, html, articleSlug) {
  const matches = Array.from(String(html || '').matchAll(/src=["']([^"']+)["']/gi));
  let updatedHtml = String(html || '');
  for (const m of matches) {
    const src = m[1];
    if (!src || src.startsWith('https://res.cloudinary.com/')) continue;
    const migrated = await migrateImageUrl(cfg, supabase, src, {
      domain: 'artikel-inline',
      slug: articleSlug,
    });
    if (migrated && migrated !== src) {
      updatedHtml = updatedHtml.split(src).join(migrated);
    }
  }
  return updatedHtml;
}

async function main() {
  loadEnvLocal();
  const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supaUrl || !serviceKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
  }

  const cloudCfg = readCloudinaryConfig();
  if (!cloudCfg && !SKIP_CLOUDINARY) {
    console.warn(
      '[warn] Cloudinary credentials incomplete; migrating database records only without image migration.'
    );
  }

  const supabase = createClient(supaUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const data = JSON.parse(fs.readFileSync(DATA_JSON_PATH, 'utf8'));

  // 1. Sekolah & Target Lulusan
  if (data.sekolah) {
    data.sekolah.heroImage = await migrateImageUrl(cloudCfg, supabase, data.sekolah.heroImage, {
      domain: 'identitas',
      slot: 'hero',
      slug: 'hero',
    });
    // Keep /uploads/school-logo.png mirrored to Cloudinary while leaving public/uploads/school-logo.png intact for PDF F4.
    data.sekolah.logo = await migrateImageUrl(cloudCfg, supabase, data.sekolah.logo, {
      domain: 'identitas',
      slot: 'logo',
      slug: 'logo',
    });
  }

  if (Array.isArray(data.targetLulusan)) {
    for (const pillar of data.targetLulusan) {
      pillar.image = await migrateImageUrl(cloudCfg, supabase, pillar.image, {
        domain: 'identitas',
        slot: `pilar-${pillar.id || pillar.judul}`,
        slug: pillar.id || pillar.judul,
      });
    }
  }

  if (data.visiMisi?.image) {
    data.visiMisi.image = await migrateImageUrl(cloudCfg, supabase, data.visiMisi.image, {
      domain: 'konten',
      slot: 'visimisi',
      slug: 'visimisi',
    });
  }

  // 2. Collections
  for (const [idx, g] of (data.guru || []).entries()) {
    g.image = await migrateImageUrl(cloudCfg, supabase, g.image, {
      domain: 'guru',
      slug: g.nama || g.id,
    });
    g._sort = idx;
  }

  for (const [idx, f] of (data.fasilitas || []).entries()) {
    f.image = await migrateImageUrl(cloudCfg, supabase, f.image, {
      domain: 'fasilitas',
      slug: f.nama || f.id,
    });
    f._sort = idx;
  }

  for (const [idx, e] of (data.ekskul || []).entries()) {
    e.mainImage = await migrateImageUrl(cloudCfg, supabase, e.mainImage, {
      domain: 'ekskul',
      slug: e.nama || e.id,
    });
    e.galleryImages = await Promise.all(
      (e.galleryImages || []).map((img) =>
        migrateImageUrl(cloudCfg, supabase, img, {
          domain: 'ekskul',
          slug: e.nama || e.id,
        })
      )
    );
    e._sort = idx;
  }

  for (const [idx, p] of (data.prestasi || []).entries()) {
    p.image = await migrateImageUrl(cloudCfg, supabase, p.image, {
      domain: 'prestasi',
      slug: p.judul || p.nama || p.id,
      yearOverride: String(p.tahun || ''),
    });
    p._sort = idx;
  }

  for (const [idx, al] of (data.alumni || []).entries()) {
    al.image = await migrateImageUrl(cloudCfg, supabase, al.image, {
      domain: 'alumni',
      slug: al.nama || al.id,
    });
    al._sort = idx;
  }

  for (const [idx, ar] of (data.artikel || []).entries()) {
    ar.image = await migrateImageUrl(cloudCfg, supabase, ar.image, {
      domain: 'artikel-cover',
      slug: ar.judul || ar.id,
    });
    if (ar.author_avatar) {
      ar.author_avatar = await migrateImageUrl(cloudCfg, supabase, ar.author_avatar, {
        domain: 'artikel-avatar',
        slug: ar.penulis || ar.id,
      });
    }
    ar.content = await rewriteInlineArticleImages(cloudCfg, supabase, ar.content, ar.judul || ar.id);
    ar._sort = idx;
  }

  if (DRY_RUN) {
    console.log('[dry-run] Completed preview cleanly without writing to Supabase or content/data.json.');
    return;
  }

  const settingRows = [
    { key: 'sekolah', value: data.sekolah || {} },
    { key: 'target_lulusan', value: data.targetLulusan || [] },
    { key: 'visi_misi', value: data.visiMisi || {} },
    { key: 'kurikulum', value: data.kurikulum || {} },
    { key: 'spmb_config', value: data.spmb || {} },
    { key: 'kontak', value: data.kontak || [] },
  ];

  const { error: settingsErr } = await supabase
    .from('cms_site_settings')
    .upsert(settingRows, { onConflict: 'key' });
  if (settingsErr) throw settingsErr;

  if ((data.artikel || []).length > 0) {
    const { error } = await supabase.from('cms_articles').upsert(
      data.artikel.map((a) => ({
        id: a.id,
        judul: a.judul,
        kategori: a.kategori || 'Edukasi',
        tanggal: a.tanggal || '',
        excerpt: a.excerpt || '',
        image: a.image || '',
        content: a.content || '',
        penulis: a.penulis || 'Tim Redaksi',
        author_role: a.author_role || 'Editor Utama',
        author_avatar: a.author_avatar || '',
        tags: a.tags || [],
        status: a.status === 'Draft' ? 'Draft' : 'Published',
        waktu_baca: a.waktu_baca || '3 Menit Baca',
        sort_order: a._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if ((data.guru || []).length > 0) {
    const { error } = await supabase.from('cms_teachers').upsert(
      data.guru.map((g) => ({
        id: g.id,
        nama: g.nama,
        mapel: g.mapel || '',
        quote: g.quote || '',
        image: g.image || '',
        sort_order: g._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if ((data.fasilitas || []).length > 0) {
    const { error } = await supabase.from('cms_facilities').upsert(
      data.fasilitas.map((f) => ({
        id: f.id,
        nama: f.nama,
        deskripsi: f.deskripsi || '',
        image: f.image || '',
        sort_order: f._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if ((data.ekskul || []).length > 0) {
    const { error } = await supabase.from('cms_extracurriculars').upsert(
      data.ekskul.map((e) => ({
        id: e.id,
        nama: e.nama,
        deskripsi: e.deskripsi || '',
        kategori: e.kategori === 'Non-Akademik' ? 'Non-Akademik' : 'Akademik',
        main_image: e.mainImage || '',
        gallery_images: e.galleryImages || [],
        sort_order: e._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if ((data.prestasi || []).length > 0) {
    const { error } = await supabase.from('cms_achievements').upsert(
      data.prestasi.map((p) => ({
        id: p.id,
        nama: p.nama,
        judul: p.judul,
        tingkat: p.tingkat || 'Sekolah',
        tahun: String(p.tahun || ''),
        kutipan: p.kutipan || '',
        image: p.image || '',
        sort_order: p._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if ((data.alumni || []).length > 0) {
    const { error } = await supabase.from('cms_alumni').upsert(
      data.alumni.map((al) => ({
        id: al.id,
        nama: al.nama,
        tahun_lulus: String(al.tahunLulus || ''),
        tujuan: al.tujuan || '',
        testimoni: al.testimoni || '',
        image: al.image || '',
        sort_order: al._sort ?? 0,
      })),
      { onConflict: 'id' }
    );
    if (error) throw error;
  }

  if (WRITE_JSON) {
    const stripSort = (items) =>
      (items || []).map(({ _sort, ...rest }) => {
        void _sort;
        return rest;
      });
    const cleanedJson = {
      ...data,
      guru: stripSort(data.guru),
      fasilitas: stripSort(data.fasilitas),
      ekskul: stripSort(data.ekskul),
      prestasi: stripSort(data.prestasi),
      alumni: stripSort(data.alumni),
      artikel: stripSort(data.artikel),
    };
    fs.writeFileSync(DATA_JSON_PATH, `${JSON.stringify(cleanedJson, null, 2)}\n`, 'utf8');
    console.log('[write-json] Updated content/data.json with migrated Cloudinary URLs.');
  }

  console.log('[done] Supabase CMS tables synced successfully.');
}

main().catch((err) => {
  console.error('[migrate-cms-and-cloudinary] failed:', err);
  process.exit(1);
});
