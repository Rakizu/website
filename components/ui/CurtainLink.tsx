'use client';

import React, { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { resolveResponsivePreloadUrl } from '@/lib/cloudinary/image-loader';

interface CurtainLinkProps {
  href: string;
  isRoute?: boolean;
  preloadImage?: string;
  className?: string;
  children: React.ReactNode;
}

export const CurtainLink: React.FC<CurtainLinkProps> = ({
  href,
  isRoute = true,
  preloadImage,
  className,
  children,
}) => {
  const router = useRouter();

  const warmDestination = useCallback(() => {
    if (isRoute && href.startsWith('/')) {
      router.prefetch(href);
    }
    if (preloadImage && typeof window !== 'undefined') {
      const img = new window.Image();
      img.decoding = 'async';
      img.src = resolveResponsivePreloadUrl(preloadImage, 1400);
    }
  }, [href, isRoute, preloadImage, router]);

  return (
    <a
      href={href}
      className={className}
      onMouseEnter={warmDestination}
      onFocus={warmDestination}
      onClick={(e) => {
        e.preventDefault();
        warmDestination();
        window.dispatchEvent(
          new CustomEvent('navigate-curtain', {
            detail: { href, isRoute, preloadImage },
          })
        );
      }}
    >
      {children}
    </a>
  );
};
