// SPDX-License-Identifier: MIT

export const EXCAT_FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-[#00D4DA] focus-visible:outline-offset-1';

export const EXCAT_PRESS =
  'transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:active:scale-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer';

export const EXCAT_BTN_PRIMARY =
  `bg-[#00D4DA] hover:bg-[#24E3E8] text-[#071316] font-extrabold ${EXCAT_PRESS} focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2`;

export const EXCAT_BTN_SECONDARY =
  `bg-[#202026] hover:bg-[#2B2B33] text-[#E4E4E7] hover:text-white border border-white/10 hover:border-white/20 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;

export const EXCAT_BTN_ACCENT_SOFT =
  `bg-[#00D4DA]/15 hover:bg-[#00D4DA]/24 text-[#00D4DA] border border-[#00D4DA]/40 hover:border-[#00D4DA]/65 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;

export const EXCAT_BTN_DANGER =
  `bg-[#202026] hover:bg-red-500/15 text-red-400 border border-white/10 hover:border-red-400/35 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;

export const EXCAT_CHIP_ACTIVE =
  `bg-[#00D4DA]/20 text-[#00D4DA] border border-[#00D4DA]/45 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;

export const EXCAT_CHIP_IDLE =
  `bg-[#202026] text-[#A1A1AA] hover:text-white hover:bg-[#2B2B33] border border-white/8 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`;
