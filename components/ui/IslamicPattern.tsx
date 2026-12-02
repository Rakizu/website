'use client';

// Precision 8-point Islamic star (Khatam / Rub el Hizb) geometry tile cached once in GPU memory via CSS mask-image.
const KHATAM_TILE_MASK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'%3E%3Cg fill='none' stroke='%23000' stroke-width='1.35' stroke-linejoin='miter'%3E%3Cpath d='M36 6L43.5 21L58.5 13.5L51 28.5L66 36L51 43.5L58.5 58.5L43.5 51L36 66L28.5 51L13.5 58.5L21 43.5L6 36L21 28.5L13.5 13.5L28.5 21Z'/%3E%3Ccircle cx='36' cy='36' r='6.5'/%3E%3Cpath d='M0 0L11 11M72 0L61 11M0 72L11 61M72 72L61 61'/%3E%3C/g%3E%3C/svg%3E")`;

export function IslamicPattern({
  className = '',
  color = 'currentColor',
  opacity = 0.08,
  vignette = 'none',
  fixed = false,
}: {
  className?: string;
  color?: string;
  opacity?: number;
  vignette?: 'none' | 'radial-soft';
  fixed?: boolean;
}) {
  const vignetteMask =
    vignette === 'radial-soft'
      ? 'radial-gradient(ellipse 82% 76% at 50% 45%, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.88) 60%, rgba(0,0,0,1) 100%)'
      : undefined;

  return (
    <div
      aria-hidden="true"
      className={`${fixed ? 'fixed inset-0 h-[100dvh]' : 'absolute inset-0'} pointer-events-none ${className}`}
      style={vignetteMask ? { WebkitMaskImage: vignetteMask, maskImage: vignetteMask } : undefined}
    >
      <div
        className="w-full h-full"
        style={{
          backgroundColor: color,
          opacity,
          WebkitMaskImage: KHATAM_TILE_MASK,
          maskImage: KHATAM_TILE_MASK,
          WebkitMaskRepeat: 'repeat',
          maskRepeat: 'repeat',
          WebkitMaskSize: '72px 72px',
          maskSize: '72px 72px',
        }}
      />
    </div>
  );
}

// A small centered ornament used to separate narrative beats.
export function OrnamentDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 ${className}`}>
      <span className="h-px w-16 bg-current opacity-30" />
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="1.2">
          <path d="M17 2 L21 13 L32 17 L21 21 L17 32 L13 21 L2 17 L13 13 Z" />
          <circle cx="17" cy="17" r="3.5" />
        </g>
      </svg>
      <span className="h-px w-16 bg-current opacity-30" />
    </div>
  );
}
