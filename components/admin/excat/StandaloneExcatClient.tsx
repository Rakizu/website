'use client';

import React, { useMemo } from 'react';
import { PanelLeft } from 'lucide-react';
import { openAdminNavDrawer } from '@/components/admin/nav/AdminShell';
import { ExcatWorkspace } from '@/components/excat/ExcatWorkspace';
import { useCustomPresets } from '@/hooks/studio/useCustomPresets';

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
      className="h-8 px-2 rounded-md border border-[#0B1E4D]/15 bg-[#F8F7F4] hover:bg-[#E6EAF2] text-xs font-bold text-[#0B1E4D] inline-flex items-center gap-1.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1B45B4]"
    >
      <PanelLeft className="w-4 h-4" aria-hidden="true" />
      <span className="hidden xl:inline">Menu</span>
    </button>
  );

  return <ExcatWorkspace leadingNavSlot={navTrigger} externalLuts={externalLuts} />;
}
