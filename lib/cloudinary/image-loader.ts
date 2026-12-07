import type { ImageLoaderProps } from 'next/image';

export const RESPONSIVE_DEVICE_SIZES = [640, 828, 1080, 1200, 1600, 1920, 2560] as const;

export function toSizedCloudinaryUrl(
  rawUrl: string,
  width: number,
  quality?: number,
  extraTransform?: string
): string {
  const clean = String(rawUrl || '').trim();
  if (!clean.startsWith('https://res.cloudinary.com/')) return clean;

  const marker = '/image/upload/';
  const idx = clean.indexOf(marker);
  if (idx === -1) return clean;

  const prefix = clean.slice(0, idx + marker.length);
  let rest = clean.slice(idx + marker.length);

  // Strip delivery-only flags so responsive width/quality transforms never stack
  const firstSlash = rest.indexOf('/');
  if (firstSlash > 0) {
    const firstSeg = rest.slice(0, firstSlash);
    if (!/^v\d+$/.test(firstSeg) && /^(f_|q_|c_|w_|dpr_|e_)/.test(firstSeg)) {
      rest = rest.slice(firstSlash + 1);
    }
  }

  const safeQuality = typeof quality === 'number' ? Math.max(quality, 82) : null;
  const qToken = safeQuality ? `q_${safeQuality}` : 'q_auto:best';
  const chain = ['f_auto', qToken, 'c_limit', `w_${width}`, extraTransform]
    .filter(Boolean)
    .join(',');

  return `${prefix}${chain}/${rest}`;
}

export default function cloudinaryImageLoader({
  src,
  width,
  quality,
}: ImageLoaderProps): string {
  // Keep photo slots >= 828px so 1x DPR laptops stay crisp without upscaling
  const effectiveWidth = width >= 640 && width < 828 ? 828 : width;
  if (src.startsWith('https://res.cloudinary.com/')) {
    return toSizedCloudinaryUrl(src, effectiveWidth, quality);
  }
  if (src.startsWith('/')) {
    return `${src}${src.includes('?') ? '&' : '?'}w=${effectiveWidth}`;
  }
  return src;
}

export function resolveResponsivePreloadUrl(src: string, maxCssWidth = 1400): string {
  if (!src || typeof window === 'undefined') return src;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetPx = Math.min(window.innerWidth || maxCssWidth, maxCssWidth) * dpr;
  const matchedWidth =
    RESPONSIVE_DEVICE_SIZES.find((w) => w >= targetPx) ??
    RESPONSIVE_DEVICE_SIZES[RESPONSIVE_DEVICE_SIZES.length - 1];
  return cloudinaryImageLoader({ src, width: matchedWidth });
}
