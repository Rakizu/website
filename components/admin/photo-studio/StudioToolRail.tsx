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
  { id: 'cutout', label: 'Hapus BG', hint: 'Hapus & ganti latar belakang otomatis', Icon: IconCheckerboardCutout },
  { id: 'autofix', label: 'Perbaiki', hint: 'Preset warna, impor LUT & auto fix', Icon: IconAutoCorrectSun },
  { id: 'crop', label: 'Potong', hint: 'Atur rasio, putar & muatkan utuh', Icon: IconCropBrackets },
  { id: 'tone', label: 'Cahaya', hint: 'Atur terang, kontras, warna & tajam', Icon: IconToneSliders },
  { id: 'privacy', label: 'Sensor', hint: 'Sensor privasi wajah & logo sekolah', Icon: IconMosaicPrivacy },
];

interface StudioToolRailProps {
  activeTool: StudioToolId;
  modifiedTools?: Partial<Record<StudioToolId, boolean>>;
  onSelectTool: (tool: StudioToolId) => void;
}

export function StudioToolRail({ activeTool, modifiedTools, onSelectTool }: StudioToolRailProps) {
  return (
    <nav
      aria-label="Alat Studio Foto"
      className="bg-[#FDFCFA] border-b lg:border-b-0 lg:border-r border-[#0B1E4D]/12 flex lg:flex-col items-stretch justify-around lg:justify-start lg:w-[66px] shrink-0 p-1 lg:p-1.5 gap-1 overflow-x-auto"
    >
      {TOOL_ITEMS.map((item) => {
        const isActive = item.id === activeTool;
        const isModified = Boolean(modifiedTools?.[item.id]);
        const Icon = item.Icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTool(item.id)}
            aria-pressed={isActive}
            title={item.hint}
            className={`relative flex flex-col items-center justify-center gap-1 px-1.5 py-2 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer min-w-[60px] lg:min-w-0 focus-visible:outline-2 focus-visible:outline-[#1B45B4] focus-visible:outline-offset-2 ${
              isActive
                ? 'bg-[#E6EAF2]/85 text-[#0B1E4D] font-bold border border-[#0B1E4D]/20'
                : 'text-[#4D5B7C] hover:bg-[#F8F7F4] hover:text-[#141D33] border border-transparent'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="hidden lg:block absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#C79A45]"
              />
            )}
            {isModified && (
              <span
                aria-hidden="true"
                title="Ada penyesuaian aktif"
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#C79A45]"
              />
            )}
            <Icon className="w-5 h-5 shrink-0" />
            <span className="leading-tight text-center">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
