// SPDX-License-Identifier: MIT
'use client';

import React, { useMemo } from 'react';
import dynamic from 'next/dynamic';
import { PanelLeft } from 'lucide-react';
import { openAdminNavDrawer } from '@/components/admin/nav/AdminShell';
import type { ExcatWorkspaceProps } from '@/components/excat/ExcatWorkspace';
import { useCustomPresets } from '@/hooks/studio/useCustomPresets';

const ExcatWorkspace = dynamic<ExcatWorkspaceProps>(
  () => import('@/components/excat/ExcatWorkspace').then((m) => m.ExcatWorkspace),
  { ssr: false }
);

export function StandaloneExcatClient() {
  const { customPresets } = useCustomPresets();
  const externalLuts = useMemo(
    () =>
      customPresets
        .filter((p) => p.kind === 'lut3d' && Boolean(p.lut17Base64))
        .map((p) => ({ id: p.id, name: p.label, lutBase64: p.lut17Base64! })),
    [customPresets]
  );

  const navTrigger = (
    <button
      type="button"
      onClick={openAdminNavDrawer}
      aria-label="Buka panel navigasi admin"
      title="Panel Navigasi Admin"
      className="h-7 px-2 rounded border border-white/12 bg-[#202026] hover:bg-[#2B2B33] text-[11px] font-semibold text-[#F4F4F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00D4DA]"
    >
      <PanelLeft className="w-3.5 h-3.5 text-[#00D4DA]" aria-hidden="true" />
      <span className="hidden xl:inline">CMS</span>
    </button>
  );

  return <ExcatWorkspace leadingNavSlot={navTrigger} externalLuts={externalLuts} />;
}
