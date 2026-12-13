// SPDX-License-Identifier: MIT

import { z } from 'zod';

export const EXCAT_CLOUDINARY_ROOT = 'excat/v1';

export type ExcatAssetDomain = 'sfx' | 'lut' | 'overlay' | 'greenscreen' | 'background' | 'sticker';
export type ExcatResourceType = 'image' | 'video' | 'raw';

export const EXCAT_CANONICAL_FOLDERS: readonly string[] = [
  'excat/v1/audio/sfx/transition', 'excat/v1/audio/sfx/cinematic', 'excat/v1/audio/sfx/impact',
  'excat/v1/audio/sfx/ui', 'excat/v1/audio/sfx/comedy', 'excat/v1/audio/sfx/foley',
  'excat/v1/audio/sfx/ambience', 'excat/v1/audio/sfx/musical', 'excat/v1/audio/sfx/action',
  'excat/v1/audio/sfx/horror', 'excat/v1/audio/sfx/animal', 'excat/v1/audio/sfx/scifi',
  'excat/v1/audio/sfx/traffic',
  'excat/v1/lut/cube/cinematic', 'excat/v1/lut/cube/film', 'excat/v1/lut/cube/camera-log',
  'excat/v1/lut/cube/pack', 'excat/v1/lut/xmp/hdr',
  'excat/v1/overlay/flare', 'excat/v1/overlay/film', 'excat/v1/overlay/matte',
  'excat/v1/greenscreen/arrows', 'excat/v1/greenscreen/icons', 'excat/v1/greenscreen/effects',
  'excat/v1/background/loop', 'excat/v1/background/grid', 'excat/v1/background/standard',
  'excat/v1/background/intro-outro',
  'excat/v1/sticker/animated', 'excat/v1/sticker/png', 'excat/v1/sticker/icons',
  'excat/v1/sticker/highlights',
];

export const CANONICAL_ASSET_ID_RE =
  /^(sfx|lut|overlay|greenscreen|background|sticker):[a-z0-9-]+:[a-z0-9-]{1,40}-[a-f0-9]{8}$/;

export const CANONICAL_PUBLIC_ID_RE =
  /^excat\/v1\/(audio\/sfx|lut\/(cube|xmp)|overlay|greenscreen|background|sticker)\/[a-z0-9-]+\/[a-z0-9-]{1,40}-[a-f0-9]{8}(\.(cube|xmp))?$/;

const ALLOWED_FOLDER_SET = new Set(EXCAT_CANONICAL_FOLDERS);

export function sanitizeAssetSlug(raw: string): string {
  const noExt = raw.replace(/\.[a-z0-9]{1,8}$/i, '');
  const clean = noExt
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return clean || 'asset';
}

export function resolveCanonicalFolder(domain: ExcatAssetDomain, subcategory: string, rawExt?: string): string {
  const sub = sanitizeAssetSlug(subcategory);
  if (domain === 'sfx') return `${EXCAT_CLOUDINARY_ROOT}/audio/sfx/${sub}`;
  if (domain === 'lut') {
    const kind = rawExt?.toLowerCase() === '.xmp' || sub === 'hdr' ? 'xmp' : 'cube';
    return `${EXCAT_CLOUDINARY_ROOT}/lut/${kind}/${sub}`;
  }
  return `${EXCAT_CLOUDINARY_ROOT}/${domain}/${sub}`;
}

export function buildCanonicalAssetSpec(params: {
  readonly domain: ExcatAssetDomain;
  readonly subcategory: string;
  readonly rawName: string;
  readonly hash8: string;
  readonly rawExt?: string;
}): { readonly id: string; readonly folder: string; readonly publicId: string; readonly slug: string } {
  const sub = sanitizeAssetSlug(params.subcategory);
  const slug = sanitizeAssetSlug(params.rawName);
  const h8 = params.hash8.toLowerCase().replace(/[^a-f0-9]/g, '').slice(0, 8).padEnd(8, '0');
  const folder = resolveCanonicalFolder(params.domain, sub, params.rawExt);
  if (!ALLOWED_FOLDER_SET.has(folder)) {
    throw new Error(`Invalid canonical EXCat folder: ${folder}`);
  }
  const suffix = params.domain === 'lut'
    ? (params.rawExt?.toLowerCase() === '.xmp' || sub === 'hdr' ? '.xmp' : '.cube')
    : '';
  const id = `${params.domain}:${sub}:${slug}-${h8}`;
  const publicId = `${folder}/${slug}-${h8}${suffix}`;
  return { id, folder, publicId, slug };
}

const CanonicalAssetSchema = z.object({
  id: z.string().regex(CANONICAL_ASSET_ID_RE),
  domain: z.enum(['sfx', 'lut', 'overlay', 'greenscreen', 'background', 'sticker']),
  subcategory: z.string().regex(/^[a-z0-9-]+$/),
  folder: z.string().refine((f) => ALLOWED_FOLDER_SET.has(f), 'Folder not in canonical whitelist'),
  publicId: z.string().regex(CANONICAL_PUBLIC_ID_RE),
  resourceType: z.enum(['image', 'video', 'raw']),
  format: z.string().min(1).max(16),
  url: z.string().url().startsWith('https://res.cloudinary.com/'),
  previewUrl: z.string().url().startsWith('https://res.cloudinary.com/').optional(),
  label: z.string().min(1).max(120),
  etag: z.string().min(8).max(64),
  bytes: z.number().int().positive(),
  durationSec: z.number().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  license: z.enum(['CC0-1.0', 'user-licensed']),
  tier: z.enum(['free', 'pro']).optional(),
  legacyId: z.string().min(1).max(80).optional(),
  legacyAliases: z.array(z.string().min(1).max(80)).optional(),
  defaultBlend: z.enum(['normal', 'screen', 'add']).optional(),
  defaultEffect: z.enum(['key:chroma', 'lut:cube17']).optional(),
}).strict();

const CanonicalManifestSchema = z.object({
  version: z.literal(1),
  baseFolder: z.literal(EXCAT_CLOUDINARY_ROOT),
  cloudName: z.string().min(1),
  generatedAt: z.string().min(1),
  assets: z.array(CanonicalAssetSchema),
}).strict();

export type ExcatCanonicalAsset = z.infer<typeof CanonicalAssetSchema>;
export type ExcatAssetManifest = z.infer<typeof CanonicalManifestSchema>;

export function validateCanonicalAssetManifest(raw: unknown):
  | { readonly ok: true; readonly manifest: ExcatAssetManifest }
  | { readonly ok: false; readonly errors: readonly string[] } {
  const parsed = CanonicalManifestSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.slice(0, 12).map((i) => `${i.path.join('.')}: ${i.message}`) };
  }
  const errors: string[] = [];
  const ids = new Set<string>();
  const pubIds = new Set<string>();
  const domainEtags = new Set<string>();
  for (const a of parsed.data.assets) {
    if (ids.has(a.id)) errors.push(`Duplicate id: ${a.id}`);
    ids.add(a.id);
    if (pubIds.has(a.publicId)) errors.push(`Duplicate publicId: ${a.publicId}`);
    pubIds.add(a.publicId);
    const dk = `${a.domain}:${a.etag}`;
    if (domainEtags.has(dk)) errors.push(`Duplicate etag in domain ${a.domain}: ${a.etag}`);
    domainEtags.add(dk);
    if (!a.publicId.startsWith(`${a.folder}/`)) errors.push(`publicId ${a.publicId} outside folder ${a.folder}`);
  }
  return errors.length > 0 ? { ok: false, errors } : { ok: true, manifest: parsed.data };
}
