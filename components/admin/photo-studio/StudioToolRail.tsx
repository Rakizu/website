import React from 'react';
import type { StudioToolId } from '@/lib/studio/core/types';
import {
  IconAutoCorrectSun,
  IconCheckerboardCutout,
  IconCropBrackets,
  IconMosaicPrivacy,
  IconToneSliders,
} from './StudioIcons';

interface ToolRailItem {
  id: StudioToolId;
  label: string;
  hint: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const TOOL_ITEMS: readonly ToolRailItem[] = [
  {
    id: 'cutout',
    label: 'Hapus BG',
    hint: 'Hapus & ganti latar belakang otomatis',
    Icon: IconCheckerboardCutout,
  },
  {
    id: 'autofix',
    label: 'Perbaiki',
    hint: 'Rapikan cahaya & pilih filter cepat',
    Icon: IconAutoCorrectSun,
  },
  {
    id: 'crop',
    label: 'Potong',
    hint: 'Atur rasio, putar & muatkan utuh',
    Icon: IconCropBrackets,
  },
  {
    id: 'tone',
    label: 'Cahaya',
    hint: 'Atur terang, kontras, warna & tajam',
    Icon: IconToneSliders,
  },
  {
    id: 'privacy',
    label: 'Sensor',
    hint: 'Sensor privasi wajah & logo sekolah',
    Icon: IconMosaicPrivacy,
  },
];

interface StudioToolRailProps {
  activeTool: StudioToolId;
  onSelectTool: (tool: StudioToolId) => void;
}

export function StudioToolRail({ activeTool, onSelectTool }: StudioToolRailProps) {
  return (
    <nav
      aria-label="Alat Studio Foto"
      className="bg-[#FDFCFA] border-b lg:border-b-0 lg:border-r border-[#0B1E4D]/12 flex lg:flex-col items-stretch justify-around lg:justify-start lg:w-[92px] shrink-0 p-1.5 gap-1 overflow-x-auto"
    >
      {TOOL_ITEMS.map((item) => {
        const isActive = item.id === activeTool;
        const Icon = item.Icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTool(item.id)}
            aria-pressed={isActive}
            title={item.hint}
            className={`relative flex flex-col items-center justify-center gap-1 px-2.5 py-2.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer min-w-[68px] lg:min-w-0 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
              isActive
                ? 'bg-[#F8F7F4] text-[#0B1E4D] font-bold border border-[#0B1E4D]/15'
                : 'text-[#4D5B7C] hover:bg-[#F8F7F4] hover:text-[#141D33] border border-transparent'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="hidden lg:block absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#C79A45]"
              />
            )}
            <Icon className="w-6 h-6 shrink-0" />
            <span className="leading-tight text-center">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
