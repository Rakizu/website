import 'server-only';
import { getSupabaseAdmin } from '@/lib/supabase/admin';
import { destroyCloudinaryAsset } from '@/lib/cloudinary/server';
import {
  resolveCmsMediaDomain,
  toOptimizedCloudinaryUrl,
  type CmsMediaDomain,
} from '@/lib/cloudinary/naming';
import type { SessionRole } from '@/lib/auth/session';
import { WRITER_MEDIA_DOMAINS } from '@/lib/studio/core/domain-profiles';

export interface CmsMediaAssetRecord {
  id: string;
  publicId: string;
  secureUrl: string;
  optimizedUrl: string;
  folder: string;
  domain: CmsMediaDomain;
  entitySlug: string;
  mimeType: string;
  format: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sha256Hash: string;
  createdAt: string;
}

interface RawMediaRow {
  id: string;
  public_id: string;
  secure_url: string;
  folder: string;
  domain: string;
  entity_slug: string | null;
  mime_type: string;
  format: string | null;
  size_bytes: number;
  width: number | null;
  height: number | null;
  sha256_hash: string;
  created_at: string;
}

function isMissingRelation(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    String(err.message || '').includes('does not exist') ||
    String(err.message || '').includes('schema cache')
  );
}

function mapRow(row: RawMediaRow): CmsMediaAssetRecord {
  return {
    id: row.id,
    publicId: row.public_id,
    secureUrl: row.secure_url,
    optimizedUrl: toOptimizedCloudinaryUrl(row.secure_url),
    folder: row.folder,
    domain: resolveCmsMediaDomain(row.domain),
    entitySlug: row.entity_slug || '',
    mimeType: row.mime_type,
    format: row.format || 'webp',
    sizeBytes: row.size_bytes,
    width: row.width,
    height: row.height,
    sha256Hash: row.sha256_hash,
    createdAt: row.created_at,
  };
}

export async function listCmsMediaAssets(options: {
  role: SessionRole;
  domain?: string | null;
  search?: string | null;
  limit?: number;
}): Promise<{ items: CmsMediaAssetRecord[]; tableReady: boolean }> {
  let supabase;
  try {
    supabase = getSupabaseAdmin();
  } catch {
    return { items: [], tableReady: false };
  }

  const requestedDomain = String(options.domain || '').trim().toLowerCase();
  const isAll = !requestedDomain || requestedDomain === 'all';
  const normalizedDomain = isAll ? null : resolveCmsMediaDomain(requestedDomain);

  if (
    options.role === 'writer' &&
    normalizedDomain &&
    !WRITER_MEDIA_DOMAINS.includes(normalizedDomain)
  ) {
    return { items: [], tableReady: true };
  }

  const safeLimit = Math.min(Math.max(options.limit || 48, 1), 100);
  let query = supabase
    .from('cms_media_assets')
    .select(
      'id, public_id, secure_url, folder, domain, entity_slug, mime_type, format, size_bytes, width, height, sha256_hash, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(safeLimit);

  if (options.role === 'writer') {
    query = query.in('domain', [...WRITER_MEDIA_DOMAINS]);
  }
  if (normalizedDomain) {
    query = query.eq('domain', normalizedDomain);
  }

  const safeSearch = String(options.search || '')
    .trim()
    .replace(/[,()%*_]/g, ' ')
    .replace(/\s+/g, ' ')
    .slice(0, 48);
  if (safeSearch) {
    query = query.or(`entity_slug.ilike.%${safeSearch}%,public_id.ilike.%${safeSearch}%`);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingRelation(error)) {
      return { items: [], tableReady: false };
    }
    throw new Error(error.message);
  }

  return {
    items: ((data || []) as RawMediaRow[]).map(mapRow),
    tableReady: true,
  };
}

export async function deleteCmsMediaAssetById(
  id: string
): Promise<{ deleted: boolean; publicId?: string }> {
  const supabase = getSupabaseAdmin();
  const { data, error: findErr } = await supabase
    .from('cms_media_assets')
    .select('id, public_id')
    .eq('id', id)
    .maybeSingle();

  if (findErr) {
    throw new Error(findErr.message);
  }
  if (!data) {
    return { deleted: false };
  }

  await destroyCloudinaryAsset(data.public_id).catch(() => false);
  const { error: delErr } = await supabase.from('cms_media_assets').delete().eq('id', id);
  if (delErr) {
    throw new Error(delErr.message);
  }

  return { deleted: true, publicId: data.public_id };
}
