export const CMS_MEDIA_DOMAINS = [
  'artikel-cover',
  'artikel-inline',
  'artikel-avatar',
  'guru',
  'fasilitas',
  'ekskul',
  'prestasi',
  'alumni',
  'identitas',
  'konten',
  'umum',
] as const;

export type CmsMediaDomain = (typeof CMS_MEDIA_DOMAINS)[number];

export const DEFAULT_CLOUDINARY_ROOT_FOLDER = 'smpit-tj/web';

export function resolveCmsMediaDomain(raw: string | null | undefined): CmsMediaDomain {
  const normalized = String(raw || '')
    .trim()
    .toLowerCase();
  if ((CMS_MEDIA_DOMAINS as readonly string[]).includes(normalized)) {
    return normalized as CmsMediaDomain;
  }
  return 'umum';
}

export function sanitizeCloudinarySlug(input: string | null | undefined, fallback = 'aset'): string {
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

export function normalizeCloudinaryRootFolder(rawRoot?: string | null): string {
  const clean = String(rawRoot || DEFAULT_CLOUDINARY_ROOT_FOLDER)
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9/_-]+/g, '-');

  return clean || DEFAULT_CLOUDINARY_ROOT_FOLDER;
}

export interface CloudinaryTargetSpec {
  domain: CmsMediaDomain;
  folder: string;
  leafPublicId: string;
  fullPublicId: string;
  entitySlug: string;
}

export function buildCloudinaryTarget(options: {
  domain?: string | null;
  entitySlug?: string | null;
  slot?: string | null;
  sha256Hex: string;
  date?: Date;
  yearOverride?: string;
  rootFolder?: string | null;
}): CloudinaryTargetSpec {
  const domain = resolveCmsMediaDomain(options.domain);
  const root = normalizeCloudinaryRootFolder(options.rootFolder);
  const dt = options.date || new Date();
  const isoDate = dt.toISOString().slice(0, 10);
  const yearMonth = isoDate.slice(0, 7);
  const yyyymmdd = isoDate.replace(/-/g, '');
  const year =
    options.yearOverride && /^\d{4}$/.test(options.yearOverride.trim())
      ? options.yearOverride.trim()
      : isoDate.slice(0, 4);

  const entitySlug = sanitizeCloudinarySlug(options.entitySlug, 'aset');
  const slotSlug = sanitizeCloudinarySlug(options.slot || options.entitySlug, 'slot');
  const hash8 =
    String(options.sha256Hex || '')
      .toLowerCase()
      .replace(/[^a-f0-9]/g, '')
      .slice(0, 8) || '00000000';

  let folder = `${root}/umum/${yearMonth}`;
  let leafPublicId = `media-${yyyymmdd}-${hash8}`;

  switch (domain) {
    case 'artikel-cover':
      folder = `${root}/artikel/sampul/${yearMonth}`;
      leafPublicId = `${yyyymmdd}-${entitySlug}-${hash8}`;
      break;
    case 'artikel-inline':
      folder = `${root}/artikel/konten/${yearMonth}`;
      leafPublicId = `inline-${entitySlug}-${hash8}`;
      break;
    case 'artikel-avatar':
      folder = `${root}/artikel/penulis`;
      leafPublicId = `penulis-${entitySlug}-${hash8}`;
      break;
    case 'guru':
      folder = `${root}/guru`;
      leafPublicId = `guru-${entitySlug}-${hash8}`;
      break;
    case 'fasilitas':
      folder = `${root}/fasilitas`;
      leafPublicId = `fasilitas-${entitySlug}-${hash8}`;
      break;
    case 'ekskul':
      folder = `${root}/ekskul/${entitySlug}`;
      leafPublicId = `media-${hash8}`;
      break;
    case 'prestasi':
      folder = `${root}/prestasi/${year}`;
      leafPublicId = `prestasi-${entitySlug}-${hash8}`;
      break;
    case 'alumni':
      folder = `${root}/alumni`;
      leafPublicId = `alumni-${entitySlug}-${hash8}`;
      break;
    case 'identitas':
      folder = `${root}/identitas`;
      leafPublicId = `${slotSlug}-${hash8}`;
      break;
    case 'konten':
      folder = `${root}/konten`;
      leafPublicId = `${slotSlug}-${hash8}`;
      break;
    case 'umum':
    default:
      folder = `${root}/umum/${yearMonth}`;
      leafPublicId = `media-${yyyymmdd}-${hash8}`;
      break;
  }

  return {
    domain,
    folder,
    leafPublicId,
    fullPublicId: `${folder}/${leafPublicId}`,
    entitySlug,
  };
}

/**
 * Injects Cloudinary automatic format and quality delivery flags when missing.
 */
export function toOptimizedCloudinaryUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim();
  if (!clean.startsWith('https://res.cloudinary.com/')) return clean;

  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;

  const afterUpload = clean.slice(idx + marker.length);
  if (afterUpload.startsWith('f_auto') || afterUpload.includes('f_auto,')) {
    return clean;
  }

  // Only prepend delivery flags directly before a version token or root path.
  if (/^v\d+\//.test(afterUpload) || !afterUpload.split('/')[0]?.includes(',')) {
    return `${clean.slice(0, idx + marker.length)}f_auto,q_auto/${afterUpload}`;
  }

  return clean;
}

export function isCloudinaryUrl(url: string | null | undefined): boolean {
  const clean = String(url || '').trim();
  return clean.startsWith('https://res.cloudinary.com/');
}
