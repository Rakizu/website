// SPDX-License-Identifier: MIT
import crypto from 'node:crypto';
import path from 'node:path';

export const EXCAT_CANONICAL_FOLDERS = [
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

const JUNK_EXT = new Set(['.ffx', '.look', '.rar', '.zip', '.7z', '.txt', '.ai', '.eps', '.psd', '.pdf', '.md', '.ds_store']);
const MAX_RAW_IMG_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 98 * 1024 * 1024;

export function sanitizeSlug(raw) {
  const noExt = raw.replace(/\.[a-z0-9]{1,8}$/i, '');
  const clean = noExt.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
  return clean || 'asset';
}

export function shortHash(key) {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 8);
}

function classifySfxSubcat(relPath, fileName) {
  const hay = `${relPath}/${fileName}`.toLowerCase();
  if (/riser|braam|boom|cinematic|trailer|reveal|accent/.test(hay)) return 'cinematic';
  if (/whoosh|whip|swoosh|swish|transition|page/.test(hay)) return 'transition';
  if (/impact|thud|slam|hit|drop|punch|bass/.test(hay)) return 'impact';
  if (/beep|click|pop|camera|shutter|notify|typing|keyboard|clock|ui/.test(hay)) return 'ui';
  if (/laugh|comedy|boing|rimshot|bruh|wow|crowd/.test(hay)) return 'comedy';
  if (/horror|scream|creak|jumpscare|ghost|drone|eerie/.test(hay)) return 'horror';
  if (/gun|sword|explosion|fight|slap|laser|flashbang/.test(hay)) return 'action';
  if (/rain|wind|ocean|forest|ambien|crickets|fire|applause|vinyl/.test(hay)) return 'ambience';
  if (/music|cymbal|fanfare|bell|piano|chime|gong/.test(hay)) return 'musical';
  if (/cat|dog|lion|bird|crow|duck|wolf|animal|boar/.test(hay)) return 'animal';
  if (/alien|sci.?fi|cyber|hologram|glitch|futur/.test(hay)) return 'scifi';
  if (/car|siren|engine|traffic|horn|train|plane/.test(hay)) return 'traffic';
  return 'foley';
}

export function classifyDriveFile(rootFolderName, subPath, fileName, sizeBytes) {
  if (fileName.startsWith('._') || fileName === '.DS_Store') return { skip: 'junk-macos' };
  const ext = path.extname(fileName).toLowerCase();
  if (!ext || JUNK_EXT.has(ext)) return { skip: `unsupported-ext:${ext || 'none'}` };

  const audioExts = new Set(['.wav', '.mp3', '.m4a', '.ogg', '.flac', '.aac']);
  const videoExts = new Set(['.mp4', '.mov', '.webm', '.mkv']);
  const imgExts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);

  let spec = null;
  if (rootFolderName === 'Premium LUTs' && ext === '.cube') spec = { batch: 1, domain: 'lut', sub: 'cinematic', rt: 'raw', fmt: 'cube' };
  else if (rootFolderName === 'Premium CUBE LUTs' && ext === '.cube') spec = { batch: 1, domain: 'lut', sub: 'film', rt: 'raw', fmt: 'cube' };
  else if (rootFolderName === 'LUT SONY dan IPHONE' && ext === '.cube') spec = { batch: 1, domain: 'lut', sub: 'camera-log', rt: 'raw', fmt: 'cube' };
  else if (rootFolderName === 'LUTs PACK' && ext === '.cube') spec = { batch: 1, domain: 'lut', sub: 'pack', rt: 'raw', fmt: 'cube' };
  else if (rootFolderName === 'MIX PRESET Lr' && ext === '.xmp') spec = { batch: 1, domain: 'lut', sub: 'hdr', rt: 'raw', fmt: 'xmp' };
  else if ((rootFolderName === 'CINEMATIC SFX' || rootFolderName === 'SOUND EFFECTS') && audioExts.has(ext)) {
    const sub = rootFolderName === 'CINEMATIC SFX' ? 'cinematic' : classifySfxSubcat(subPath, fileName);
    spec = { batch: 2, domain: 'sfx', sub, rt: 'video', fmt: 'mp3' };
  } else if (rootFolderName === 'OVERLAY STANDART' && videoExts.has(ext)) {
    const sub = subPath.includes('FLARE') ? 'flare' : subPath.includes('PAPER TEAR') ? 'matte' : 'film';
    spec = { batch: 3, domain: 'overlay', sub, rt: 'video', fmt: 'mp4', defaultBlend: sub === 'matte' ? 'normal' : 'screen' };
  } else if (rootFolderName === 'MOTION BACKGROUNDS (STANDART)' && videoExts.has(ext)) {
    const isMatte = /matte/i.test(fileName) || subPath.includes('Animated letters');
    spec = isMatte
      ? { batch: 3, domain: 'overlay', sub: /matte/i.test(fileName) ? 'matte' : 'film', rt: 'video', fmt: 'mp4', defaultBlend: /matte/i.test(fileName) ? 'normal' : 'screen' }
      : { batch: 6, domain: 'background', sub: 'standard', rt: 'video', fmt: 'mp4' };
  } else if (rootFolderName === 'GREEN SCREEN ANIMATION') {
    if (subPath.includes('White Icons') && imgExts.has(ext)) spec = { batch: 5, domain: 'sticker', sub: 'icons', rt: 'image', fmt: 'webp' };
    else if (videoExts.has(ext)) {
      const sub = subPath.includes('Arrow') ? 'arrows' : subPath.includes('Icon') ? 'icons' : 'effects';
      spec = { batch: 4, domain: 'greenscreen', sub, rt: 'video', fmt: 'mp4', defaultEffect: 'key:chroma' };
    }
  } else if (rootFolderName === 'ICON ANIMATION' && videoExts.has(ext)) {
    spec = { batch: 4, domain: 'greenscreen', sub: 'icons', rt: 'video', fmt: 'mp4', defaultEffect: 'key:chroma' };
  } else if (rootFolderName === 'GREEN SCREEN PART 2') {
    if (videoExts.has(ext)) spec = { batch: 4, domain: 'greenscreen', sub: 'effects', rt: 'video', fmt: 'mp4', defaultEffect: 'key:chroma' };
    else if (imgExts.has(ext)) spec = { batch: 5, domain: 'sticker', sub: 'png', rt: 'image', fmt: 'webp' };
  } else if (rootFolderName === 'EMOJIS') {
    if (videoExts.has(ext)) spec = { batch: 5, domain: 'sticker', sub: 'animated', rt: 'video', fmt: 'mp4' };
    else if (imgExts.has(ext)) spec = { batch: 5, domain: 'sticker', sub: 'png', rt: 'image', fmt: 'webp' };
  } else if (rootFolderName === 'GIFs' && imgExts.has(ext)) {
    spec = { batch: 5, domain: 'sticker', sub: 'animated', rt: 'image', fmt: 'webp' };
  } else if (rootFolderName === 'PNGs' && imgExts.has(ext)) {
    spec = { batch: 5, domain: 'sticker', sub: 'png', rt: 'image', fmt: 'webp' };
  } else if (rootFolderName === 'ICON INSTAGRAM HIGHLIGHTS' && imgExts.has(ext)) {
    spec = { batch: 5, domain: 'sticker', sub: 'highlights', rt: 'image', fmt: 'webp' };
  } else if (rootFolderName === 'GRID BACKGROUNDS' && videoExts.has(ext)) {
    spec = { batch: 6, domain: 'background', sub: 'grid', rt: 'video', fmt: 'mp4' };
  } else if (rootFolderName === 'INTRO & OUTRO' && videoExts.has(ext)) {
    spec = { batch: 6, domain: 'background', sub: 'intro-outro', rt: 'video', fmt: 'mp4' };
  } else if (rootFolderName === 'LOOPING MOTION BACKGROUND PREMIUM' && videoExts.has(ext)) {
    spec = { batch: 6, domain: 'background', sub: 'loop', rt: 'video', fmt: 'mp4' };
  }

  if (!spec) return { skip: `unmapped:${rootFolderName}/${ext}` };
  const limit = spec.rt === 'video' ? MAX_VIDEO_BYTES : MAX_RAW_IMG_BYTES;
  if (sizeBytes > limit) return { skip: `oversize:${Math.round(sizeBytes / 1048576)}MB` };
  return spec;
}
