// SPDX-License-Identifier: MIT
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);
import { CANONICAL_PUBLIC_ID_RE, destroyAsset, getUsage, loadCloudinaryEnv, provisionFolders, ROOT_DIR, uploadAsset } from './cloudinary-cli-api.mjs';
import { classifyDriveFile, EXCAT_CANONICAL_FOLDERS, sanitizeSlug, shortHash } from './drive-rules.mjs';

const SCRATCH = '/Users/rakizu/.gemini/antigravity/brain/961a498a-8360-4996-ba1d-128cce30f457/scratch';
const INV_PATH = path.join(SCRATCH, 'excat-drive-inventory.json');
const STATE_PATH = path.join(SCRATCH, 'excat-batch-state.json');
const MANIFEST_PATH = path.join(ROOT_DIR, 'public/excat-assets-manifest.json');
const DRIVE_ROOT = '1Xjdl--ed-JnSEyEthmlmyrIvmD0XjlDe';
const SKIP_ROOTS = new Set(['CHARACTERS ANIMATION', 'FILM LUTs', 'FONTS', 'Hollywood Premium Lumetri Looks', 'Premium Grades']);
const SKIP_SUBFOLDERS = new Set(['3_Social Icon Animations', '3d Hands', 'Pack-of-project-data-icons-1802071', 'Vector, PNG, AI Files']);

function loadJson(p, fallback) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback;
}
function saveJson(p, obj) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(obj, null, 2));
}

async function gdriveLs(folderId, maxItems = 120) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await new Promise((r) => setTimeout(r, 120));
      const { stdout } = await execFileAsync('gdrive', ['--json', 'readonly', 'ls', folderId, '--max', String(maxItems)], {
        encoding: 'utf8', maxBuffer: 20 * 1024 * 1024,
      });
      return JSON.parse(stdout || '[]');
    } catch (err) {
      const msg = String(err?.stderr || err?.message || '');
      if (msg.includes('rateLimitExceeded') || msg.includes('403') || msg.includes('429')) {
        await new Promise((r) => setTimeout(r, 5000 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  return [];
}

async function walkDrive(folderId, rootName, subPath, valid, skipped, seenFolders, maxDepth = 4) {
  if (seenFolders.has(folderId)) return;
  seenFolders.add(folderId);
  const items = await gdriveLs(folderId, rootName ? 120 : 100);
  for (const item of items) {
    const mime = item.mimeType || '';
    if (mime.includes('folder')) {
      if (!rootName && SKIP_ROOTS.has(item.name)) continue;
      if (SKIP_SUBFOLDERS.has(item.name)) continue;
      if (maxDepth > 0) {
        const nextRoot = rootName || item.name;
        const nextSub = rootName ? (subPath ? `${subPath}/${item.name}` : item.name) : '';
        await walkDrive(item.id, nextRoot, nextSub, valid, skipped, seenFolders, maxDepth - 1);
      }
      if (!rootName) saveJson(INV_PATH, { valid, skipped, partial: true });
    } else {
      const size = Number(item.size || 0);
      const cls = classifyDriveFile(rootName, subPath, item.name, size);
      if (cls.skip) skipped.push({ id: item.id, name: item.name, root: rootName, size, reason: cls.skip });
      else valid.push({ key: `drv:${item.id}`, driveId: item.id, name: item.name, size, root: rootName, subPath, ...cls });
    }
  }
}

function buildManifestEntry(item, res, slug, hash8) {
  const folder = item.domain === 'sfx' ? `excat/v1/audio/sfx/${item.sub}` : item.domain === 'lut' ? `excat/v1/lut/${item.sub === 'hdr' ? 'xmp' : 'cube'}/${item.sub}` : `excat/v1/${item.domain}/${item.sub}`;
  const isMovEmoji = item.domain === 'sticker' && item.rt === 'video';
  const previewUrl = isMovEmoji ? res.secureUrl.replace('/video/upload/', '/video/upload/f_webp,fl_awebp,w_240,q_auto/') : res.secureUrl;
  return {
    id: `${item.domain}:${item.sub}:${slug}-${hash8}`,
    domain: item.domain, subcategory: item.sub, folder, publicId: res.publicId,
    resourceType: item.rt, format: res.format, url: res.secureUrl, ...(isMovEmoji ? { previewUrl } : {}),
    label: item.label || item.name.replace(/\.[a-z0-9]{1,8}$/i, '').replace(/[_-]+/g, ' ').trim(),
    etag: res.etag, bytes: res.bytes || item.size || 1,
    ...(item.durationSec || res.durationSec ? { durationSec: Number((res.durationSec || item.durationSec).toFixed(3)) } : {}),
    ...(res.width ? { width: res.width } : {}), ...(res.height ? { height: res.height } : {}),
    license: item.license || 'user-licensed',
    ...(item.legacyId ? { legacyId: item.legacyId } : {}),
    ...(item.defaultBlend ? { defaultBlend: item.defaultBlend } : {}),
    ...(item.defaultEffect ? { defaultEffect: item.defaultEffect } : {}),
  };
}

function flushManifest(cfg, state) {
  const assets = Object.values(state.assetsById).sort((a, b) => a.id.localeCompare(b.id));
  saveJson(MANIFEST_PATH, { version: 1, baseFolder: 'excat/v1', cloudName: cfg.cloudName, generatedAt: new Date().toISOString(), assets });
  return assets.length;
}

async function runPool(items, concurrency, fn) {
  let idx = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (idx < items.length) {
      const cur = items[idx++];
      await fn(cur);
    }
  }));
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const batchArg = process.argv.find((a) => a.startsWith('--batch='));
  const maxSubArg = process.argv.find((a) => a.startsWith('--max-per-subcat='));
  const maxPerSub = maxSubArg ? Number(maxSubArg.split('=')[1]) : 9999;
  const maxVidMbArg = process.argv.find((a) => a.startsWith('--max-video-mb='));
  const maxVidBytes = maxVidMbArg ? Number(maxVidMbArg.split('=')[1]) * 1_048_576 : 98 * 1_048_576;
  const cfg = loadCloudinaryEnv();

  if (args.has('--provision-folders')) {
    console.log('PROVISION:', JSON.stringify(await provisionFolders(cfg, EXCAT_CANONICAL_FOLDERS)));
  }

  if (args.has('--inventory')) {
    const valid = [], skipped = [];
    await walkDrive(DRIVE_ROOT, '', '', valid, skipped, new Set(), 4);
    saveJson(INV_PATH, { valid, skipped, partial: false });
    const byBatch = {};
    for (const v of valid) {
      byBatch[v.batch] = byBatch[v.batch] || { count: 0, mb: 0 };
      byBatch[v.batch].count += 1;
      byBatch[v.batch].mb += v.size / 1_048_576;
    }
    console.log('INVENTORY:', JSON.stringify({ valid: valid.length, skipped: skipped.length, byBatch }));
  }

  if (batchArg) {
    const batchNum = Number(batchArg.split('=')[1]);
    const state = loadJson(STATE_PATH, { completed: {}, assetsById: {}, etags: {}, errors: [], deduped: 0 });
    const usage0 = await getUsage(cfg);
    if (usage0.usedPercent >= 75) throw new Error(`Credit threshold reached (${usage0.usedPercent}%)`);

    let queue = [];
    if (batchNum === 0) {
      const m = loadJson(path.join(ROOT_DIR, 'public/excat-audio/manifest.json'), { sounds: [] });
      queue = m.sounds.map((s) => ({
        key: `loc:${s.id}`, localPath: path.join(ROOT_DIR, 'public', s.file.replace(/^\//, '')),
        name: s.id, label: s.nameEn || s.nameId, durationSec: s.durationSec, license: 'CC0-1.0', legacyId: s.id,
        domain: 'sfx', sub: s.category, rt: 'video', fmt: 'mp3', size: s.bytes,
      }));
    } else {
      const inv = loadJson(INV_PATH, { valid: [] });
      const candidates = inv.valid
        .filter((v) => v.batch === batchNum && (v.rt !== 'video' || (v.size || 0) <= maxVidBytes))
        .sort((a, b) => (a.size || 0) - (b.size || 0));
      const subCounts = {};
      for (const item of candidates) {
        const k = `${item.domain}:${item.sub}`;
        subCounts[k] = (subCounts[k] || 0) + 1;
        if (subCounts[k] <= maxPerSub) queue.push(item);
      }
    }

    const pending = queue.filter((q) => !state.completed[q.key]);
    let uploaded = 0;
    await runPool(pending, 3, async (item) => {
      const uCheck = uploaded > 0 && uploaded % 30 === 0 ? await getUsage(cfg) : usage0;
      if (uCheck.usedPercent >= 75) return;
      const slug = sanitizeSlug(item.name);
      const hash8 = shortHash(item.key);
      const folder = item.domain === 'sfx' ? `excat/v1/audio/sfx/${item.sub}` : item.domain === 'lut' ? `excat/v1/lut/${item.sub === 'hdr' ? 'xmp' : 'cube'}/${item.sub}` : `excat/v1/${item.domain}/${item.sub}`;
      const suffix = item.domain === 'lut' ? `.${item.fmt}` : '';
      const publicId = `${folder}/${slug}-${hash8}${suffix}`;
      if (!CANONICAL_PUBLIC_ID_RE.test(publicId)) return;

      const remoteUrl = item.driveId ? `https://drive.usercontent.google.com/download?id=${item.driveId}&export=download&confirm=t` : undefined;
      const transformation = item.domain === 'overlay' || item.domain === 'greenscreen' || item.domain === 'background' ? 'c_limit,w_1920,h_1080,vc_h264,q_auto:good' : undefined;
      try {
        const res = await uploadAsset(cfg, { localPath: item.localPath, remoteUrl, publicId, resourceType: item.rt, format: item.rt === 'raw' ? undefined : item.fmt, transformation });
        const dKey = `${item.domain}:${res.etag}`;
        if (res.etag && state.etags[dKey] && state.etags[dKey] !== `${item.domain}:${item.sub}:${slug}-${hash8}`) {
          await destroyAsset(cfg, res.publicId, item.rt).catch(() => false);
          const keeper = state.assetsById[state.etags[dKey]];
          if (item.legacyId && keeper) keeper.legacyAliases = [...new Set([...(keeper.legacyAliases || []), item.legacyId])];
          state.deduped += 1;
        } else {
          const entry = buildManifestEntry(item, res, slug, hash8);
          state.assetsById[entry.id] = entry;
          if (res.etag) state.etags[dKey] = entry.id;
        }
        state.completed[item.key] = true;
        uploaded += 1;
      } catch (e) {
        state.errors.push({ key: item.key, err: String(e.message || e) });
      }
      if (uploaded % 15 === 0) saveJson(STATE_PATH, state);
    });
    saveJson(STATE_PATH, state);
    const total = flushManifest(cfg, state);
    console.log(`BATCH_${batchNum}:`, JSON.stringify({ attempted: pending.length, uploaded, deduped: state.deduped, errors: state.errors.slice(-5), totalManifest: total, usage: await getUsage(cfg) }));
  }

  if (args.has('--verify-only')) {
    const manifest = loadJson(MANIFEST_PATH, null);
    if (!manifest?.assets?.length) throw new Error('Empty manifest');
    let ok = 0, fail = 0;
    await runPool(manifest.assets, 8, async (a) => {
      const r = await fetch(a.url, { method: 'HEAD' });
      const cors = r.headers.get('access-control-allow-origin');
      if (r.ok && cors) ok += 1;
      else { fail += 1; console.error('VERIFY_FAIL:', a.id, r.status, cors); }
    });
    console.log('VERIFY:', JSON.stringify({ total: manifest.assets.length, ok, fail }));
    if (fail > 0) process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
