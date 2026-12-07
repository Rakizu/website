import React from 'react';

export function IconCheckerboardCutout({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="4" fill="#FFFFFF" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3 7h4v4H3V7zm8-4h4v4h-4V3zm4 4h4v4h-4V7zM7 11h4v4H7v-4zm8 0h4v4h-4v-4zm-4 4h4v4h-4v-4zm-8 0h4v4H3v-4z"
        fill="#CBD5E1"
      />
      <circle cx="12" cy="9" r="3" fill="#0B1E4D" />
      <path d="M6.5 19.5c.8-3 2.7-4.5 5.5-4.5s4.7 1.5 5.5 4.5" fill="#0B1E4D" />
    </svg>
  );
}

export function CheckerboardSplitPreview() {
  return (
    <svg className="w-12 h-9 rounded-md border border-[#0B1E4D]/20 shrink-0" viewBox="0 0 48 36" fill="none" aria-hidden="true">
      <rect width="24" height="36" fill="#1B45B4" fillOpacity="0.16" />
      <rect x="24" width="24" height="36" fill="#FFFFFF" />
      <path
        d="M24 0h6v6h-6V0zm12 0h6v6h-6V0zm-6 6h6v6h-6V6zm12 6h6v6h-6v-6zm-18 0h6v6h-6v-6zm12 6h6v6h-6v-6zm-6 6h6v6h-6v-6zm12 0h6v6h-6v-6zm-18 6h6v6h-6v-6zm12 0h6v6h-6v-6z"
        fill="#CBD5E1"
      />
      <circle cx="24" cy="13" r="5" fill="#0B1E4D" />
      <path d="M15 31c1.3-5.2 4.3-7.8 9-7.8s7.7 2.6 9 7.8" fill="#0B1E4D" />
      <line x1="24" y1="0" x2="24" y2="36" stroke="#C79A45" strokeWidth="1.5" />
    </svg>
  );
}

export function IconAutoCorrectSun({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" />
      <path d="M12 7.5a4.5 4.5 0 0 1 0 9V7.5z" fill="currentColor" />
      <path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
    </svg>
  );
}

export function IconCropBrackets({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </svg>
  );
}

export function IconToneSliders({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <line x1="4" y1="6" x2="20" y2="6" />
      <circle cx="9" cy="6" r="2.2" fill="#FDFCFA" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <circle cx="15" cy="12" r="2.2" fill="#FDFCFA" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="10" cy="18" r="2.2" fill="#FDFCFA" />
    </svg>
  );
}

export function IconMosaicPrivacy({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="5.5" height="5.5" rx="1" fill="currentColor" />
      <rect x="9.25" y="3" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.35" />
      <rect x="15.5" y="3" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.7" />
      <rect x="3" y="9.25" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.35" />
      <rect x="9.25" y="9.25" width="5.5" height="5.5" rx="1" fill="currentColor" />
      <rect x="15.5" y="9.25" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.35" />
      <rect x="3" y="15.5" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.7" />
      <rect x="9.25" y="15.5" width="5.5" height="5.5" rx="1" fill="currentColor" fillOpacity="0.35" />
      <rect x="15.5" y="15.5" width="5.5" height="5.5" rx="1" fill="currentColor" />
    </svg>
  );
}
