// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, Plus } from 'lucide-react';
import { parseCubeTextToLut17Base64 } from '@/lib/excat/effects/cube-parser';
import {
  buildCloudinaryThumbUrl,
  fetchCanonicalAssetFile,
  fetchCanonicalAssetText,
  filterCanonicalAssets,
  loadCanonicalAssetManifest,
  scanCachedAssetIds,
} from '@/lib/excat/host/asset-manifest-loader';
import type { ExcatAssetDomain, ExcatAssetManifest, ExcatCanonicalAsset } from '@/lib/excat/host/asset-naming-contract';
import { getActiveVaultHandle, type VaultDirHandleLike } from '@/lib/excat/host/shared-asset-vault';
import { OpfsStorageAdapter } from '@/lib/excat/host/storage';
import type { ExcatLocale } from '@/lib/excat/i18n/index';
import { renderLutBase64ThumbnailDataUrl, renderSubcategoryLutPreviewDataUrl } from '@/lib/excat/render/thumbnail-presets';
import { EXCAT_CHIP_ACTIVE, EXCAT_CHIP_IDLE, EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';
import { ExcatVaultStatusBar } from './ExcatVaultStatusBar';

interface ExcatCloudAssetBrowserProps {
  readonly domain: Exclude<ExcatAssetDomain, 'sfx'>;
  readonly disabled?: boolean;
  readonly locale: ExcatLocale;
  readonly wideGrid?: boolean;
  readonly isTouchLayout?: boolean;
  readonly onApplyLut?: (name: string, lutBase64: string) => void;
  readonly onInsertCloudAsset?: (file: File, asset: ExcatCanonicalAsset) => Promise<void> | void;
}

const CHECKER_STYLE: React.CSSProperties = {
  backgroundImage: 'repeating-conic-gradient(#1f2029 0% 25%, #121319 0% 50%)',
  backgroundSize: '10px 10px',
};

export function ExcatCloudAssetBrowser({ domain, disabled, locale, wideGrid, isTouchLayout, onApplyLut, onInsertCloudAsset }: ExcatCloudAssetBrowserProps) {
  const [manifest, setManifest] = useState<ExcatAssetManifest | null>(null);
  const [subcat, setSubcat] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [vaultHandle, setVaultHandle] = useState<VaultDirHandleLike | null>(() => getActiveVaultHandle());
  const [cachedIds, setCachedIds] = useState<Set<string>>(() => new Set());
  const [lutThumbs, setLutThumbs] = useState<Record<string, string>>({});
  const storage = useMemo(
    () => (typeof navigator !== 'undefined' && typeof navigator.storage?.getDirectory === 'function' ? new OpfsStorageAdapter() : undefined),
    []
  );

  useEffect(() => {
    let active = true;
    void loadCanonicalAssetManifest()
      .then((m) => { if (active) setManifest(m); })
      .catch((err) => { if (active) setErrorMsg(err instanceof Error ? err.message : 'Manifest error'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!manifest) return;
    let active = true;
    void scanCachedAssetIds(manifest, { storage, vaultHandle }).then((ids) => {
      if (active) setCachedIds(ids);
    });
    return () => { active = false; };
  }, [manifest, storage, vaultHandle]);

  const allInDomain = manifest ? filterCanonicalAssets(manifest, domain) : [];
  const subcats = ['all', ...Array.from(new Set(allInDomain.map((a) => a.subcategory))).sort()];
  const activeSubcat = subcats.includes(subcat) ? subcat : 'all';
  const qLower = query.trim().toLowerCase();
  const filtered = allInDomain.filter(
    (a) => (activeSubcat === 'all' || a.subcategory === activeSubcat) && (!qLower || a.label.toLowerCase().includes(qLower))
  );

  const handleSelect = async (asset: ExcatCanonicalAsset) => {
    setErrorMsg(null);
    setBusyId(asset.id);
    const fetchOpts = { storage, vaultHandle };
    try {
      if (domain === 'lut') {
        const text = await fetchCanonicalAssetText(asset, fetchOpts);
        const lutBase64 = parseCubeTextToLut17Base64(text);
        if (!lutBase64) throw new Error(`Invalid .cube LUT: ${asset.label}`);
        const url = renderLutBase64ThumbnailDataUrl(asset.id, lutBase64);
        if (url) setLutThumbs((prev) => ({ ...prev, [asset.id]: url }));
        onApplyLut?.(asset.label, lutBase64);
      } else if (onInsertCloudAsset) {
        await onInsertCloudAsset(await fetchCanonicalAssetFile(asset, fetchOpts), asset);
      }
      setCachedIds((prev) => { const next = new Set(prev); next.add(asset.id); return next; });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed loading asset');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-2 pt-1.5 border-t border-white/10">
      <ExcatVaultStatusBar locale={locale} cachedCount={cachedIds.size} onVaultChanged={setVaultHandle} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#00D4DA]">
          {locale === 'en' ? `Cloud Library (${filtered.length})` : `Pustaka Cloud (${filtered.length})`}
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={locale === 'en' ? 'Search...' : 'Cari...'}
          className={`w-28 h-7 px-2 rounded bg-[#0E0E11] border border-white/12 text-[10px] text-white placeholder:text-[#71717A] ${EXCAT_FOCUS_RING}`}
        />
      </div>

      <div className="flex flex-wrap gap-1">
        {subcats.map((c) => (
          <button key={c} type="button" aria-pressed={activeSubcat === c} onClick={() => setSubcat(c)} className={`${isTouchLayout ? 'px-2 py-1' : 'px-1.5 py-0.5'} rounded text-[9px] font-semibold uppercase ${activeSubcat === c ? EXCAT_CHIP_ACTIVE : EXCAT_CHIP_IDLE}`}>
            {c}
          </button>
        ))}
      </div>

      {errorMsg && <div className="p-1.5 rounded bg-red-500/15 border border-red-400/35 text-[10px] text-red-300">{errorMsg}</div>}
      {!manifest && !errorMsg && <div className="text-[10px] text-[#A1A1AA]">Loading Cloud library...</div>}

      <div className={`grid ${wideGrid ? 'grid-cols-2 sm:grid-cols-3 gap-2' : isTouchLayout ? 'grid-cols-2 gap-2' : 'grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-0.5'}`}>
        {filtered.slice(0, 60).map((asset) => {
          const isBusy = busyId === asset.id;
          const thumbSrc = domain === 'lut'
            ? (lutThumbs[asset.id] || renderSubcategoryLutPreviewDataUrl(asset.subcategory))
            : buildCloudinaryThumbUrl(asset);
          return (
            <button
              key={asset.id}
              type="button"
              disabled={Boolean(disabled) || Boolean(busyId)}
              onClick={() => { void handleSelect(asset); }}
              style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 112px' }}
              className={`p-1.5 rounded-lg border border-white/10 bg-[#202026] hover:bg-[#2B2B33] hover:border-[#00D4DA]/45 text-left space-y-1 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
            >
              <div style={domain === 'sticker' || domain === 'overlay' ? CHECKER_STYLE : undefined} className="w-full h-14 rounded bg-[#0E0E11] overflow-hidden flex items-center justify-center">
                {thumbSrc ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={thumbSrc} alt={asset.label} crossOrigin="anonymous" loading="lazy" className="w-full h-full object-contain" />
                ) : (
                  <span className="text-[9px] font-mono text-[#71717A] uppercase">{asset.subcategory}</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-medium text-white truncate">{asset.label}</span>
                {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00D4DA] shrink-0" aria-hidden="true" /> : <Plus className="w-3.5 h-3.5 text-[#00D4DA] shrink-0" aria-hidden="true" />}
              </div>
              <div className="flex items-center justify-between gap-1 text-[8px] font-mono text-[#A1A1AA]">
                <span className="truncate">{asset.subcategory} · {domain === 'lut' ? 'LUT' : asset.format}</span>
                {cachedIds.has(asset.id) && <span className="px-1 rounded bg-emerald-500/20 text-emerald-300 font-bold shrink-0">Local</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
