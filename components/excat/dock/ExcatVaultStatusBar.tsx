// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';
import { FolderCheck, FolderOpen, HardDrive, RefreshCw } from 'lucide-react';
import {
  checkPersistentStorageStatus,
  disconnectVault,
  loadSavedVaultState,
  pickVaultFolder,
  reconnectVaultHandle,
  type PersistentStorageStatus,
  type VaultConnectionStatus,
  type VaultDirHandleLike,
} from '@/lib/excat/host/shared-asset-vault';
import type { ExcatLocale } from '@/lib/excat/i18n/index';

interface ExcatVaultStatusBarProps {
  readonly locale: ExcatLocale;
  readonly cachedCount: number;
  readonly onVaultChanged: (handle: VaultDirHandleLike | null) => void;
}

export function ExcatVaultStatusBar({ locale, cachedCount, onVaultChanged }: ExcatVaultStatusBarProps) {
  const [persistStatus, setPersistStatus] = useState<PersistentStorageStatus>('best-effort');
  const [vaultStatus, setVaultStatus] = useState<VaultConnectionStatus>('unmounted');
  const [vaultHandle, setVaultHandle] = useState<VaultDirHandleLike | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all([checkPersistentStorageStatus(), loadSavedVaultState()]).then(([pSt, vSt]) => {
      if (!active) return;
      setPersistStatus(pSt);
      setVaultStatus(vSt.status);
      setVaultHandle(vSt.handle);
      setFolderName(vSt.folderName);
      if (vSt.status === 'mounted') onVaultChanged(vSt.handle);
    });
    return () => { active = false; };
  }, [onVaultChanged]);

  const handleMount = async () => {
    setErrMsg(null);
    try {
      const res = await pickVaultFolder();
      setVaultStatus(res.status);
      setVaultHandle(res.handle);
      setFolderName(res.folderName);
      onVaultChanged(res.handle);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg && !/abort/i.test(msg)) setErrMsg(msg);
    }
  };

  const handleReconnect = async () => {
    if (!vaultHandle) return;
    const st = await reconnectVaultHandle(vaultHandle);
    setVaultStatus(st);
    if (st === 'mounted') onVaultChanged(vaultHandle);
  };

  const handleDisconnect = async () => {
    await disconnectVault();
    setVaultStatus('unmounted');
    setVaultHandle(null);
    setFolderName(null);
    onVaultChanged(null);
  };

  return (
    <div className="p-2 rounded-lg bg-[#141418] border border-white/10 space-y-1 text-[10px]">
      <div className="flex items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1 text-[#A1A1AA]">
          <HardDrive className="w-3 h-3 text-[#00D4DA]" aria-hidden="true" />
          <span>{persistStatus === 'persistent' ? 'OPFS Persistent' : 'OPFS Lokal'} · {cachedCount} cached</span>
        </span>
        {vaultStatus === 'mounted' && (
          <button type="button" onClick={() => { void handleDisconnect(); }} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 font-semibold cursor-pointer">
            <FolderCheck className="w-3 h-3" aria-hidden="true" />
            <span>{folderName} · Unmount</span>
          </button>
        )}
        {vaultStatus === 'needs-reconnect' && (
          <button type="button" onClick={() => { void handleReconnect(); }} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/35 font-semibold cursor-pointer">
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{locale === 'en' ? `Reconnect ${folderName ?? 'Vault'}` : `Sambungkan ${folderName ?? 'Vault'}`}</span>
          </button>
        )}
        {vaultStatus === 'unmounted' && (
          <button type="button" onClick={() => { void handleMount(); }} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#202026] hover:bg-[#2B2B33] text-[#00D4DA] border border-[#00D4DA]/35 font-semibold cursor-pointer">
            <FolderOpen className="w-3 h-3" aria-hidden="true" />
            <span>Mount Vault</span>
          </button>
        )}
      </div>
      {vaultStatus === 'unmounted' && (
        <div className="text-[9px] text-[#71717A] leading-tight">
          {locale === 'en' ? 'Pick a dedicated subfolder (e.g. Documents/ExcatVault) to share across Chromium browsers.' : 'Pilih subfolder khusus (mis. Documents/ExcatVault) untuk berbagi lintas browser Chromium.'}
        </div>
      )}
      {errMsg && <div className="text-[9px] text-red-300">{errMsg}</div>}
    </div>
  );
}
