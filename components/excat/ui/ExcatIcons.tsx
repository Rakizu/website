// SPDX-License-Identifier: MIT
'use client';

import React from 'react';

interface IconProps {
  readonly className?: string;
}

export function IconSelectCursor({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M4 2.5L13.5 9.2L8.8 10.2L11 15L9 15.8L6.8 11L4 13.8V2.5Z" strokeLinejoin="round" />
    </svg>
  );
}

export function IconSplitRazor({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <rect x="2.5" y="4.5" width="4.5" height="9" rx="1" />
      <rect x="11" y="4.5" width="4.5" height="9" rx="1" />
      <path d="M9 2V16" stroke="#00D4DA" strokeDasharray="2 1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconDeleteLeft({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M9 2.5V15.5" strokeLinecap="round" />
      <path d="M6.5 6L3 9L6.5 12" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10.5" y="5" width="4.5" height="8" rx="1" />
    </svg>
  );
}

export function IconDeleteRight({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M9 2.5V15.5" strokeLinecap="round" />
      <path d="M11.5 6L15 9L11.5 12" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="3" y="5" width="4.5" height="8" rx="1" />
    </svg>
  );
}

export function IconMagnetTrack({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M5 4V10C5 12.2 6.8 14 9 14C11.2 14 13 12.2 13 10V4" strokeLinecap="round" />
      <path d="M4 6.5H6.5M11.5 6.5H14" strokeLinecap="round" />
    </svg>
  );
}

export function IconAutoSnap({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M9 2V16" strokeLinecap="round" />
      <path d="M4.5 6.5L7 9L4.5 11.5M13.5 6.5L11 9L13.5 11.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconLinkage({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <rect x="2.5" y="6.5" width="6.5" height="5" rx="2.5" />
      <rect x="9" y="6.5" width="6.5" height="5" rx="2.5" />
    </svg>
  );
}

export function IconFreezeFrame({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M9 2.5V15.5M3.4 5.8L14.6 12.2M14.6 5.8L3.4 12.2" strokeLinecap="round" />
      <circle cx="9" cy="9" r="2" fill="currentColor" />
    </svg>
  );
}

export function IconReverseClip({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M4.5 6.5H11.5C13.4 6.5 14.8 7.8 14.8 9.6C14.8 11.4 13.4 12.8 11.5 12.8H6" strokeLinecap="round" />
      <path d="M6.8 4L4 6.5L6.8 9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconDetachAudio({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <rect x="2.5" y="3" width="13" height="5" rx="1" />
      <path d="M3 13V14.5M6 11.5V15.5M9 12.5V14.5M12 11.5V15.5M15 13V14.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconEffectFx({ className = 'w-4 h-4' }: IconProps) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <rect x="2" y="3" width="14" height="12" rx="2.5" />
      <path d="M5 12V6H8.2M5 9H7.5M10.2 12L13.2 7M13.2 12L10.2 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconKeyframeDiamond({ className = 'w-3.5 h-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" className={className} aria-hidden="true">
      <path d="M8 2.2L13.8 8L8 13.8L2.2 8L8 2.2Z" strokeLinejoin="round" />
    </svg>
  );
}
