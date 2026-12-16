import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compress: true,
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    resolveAlias: {
      sharp: { browser: './lib/studio/ai/empty-shim.ts' },
      'onnxruntime-node': { browser: './lib/studio/ai/empty-shim.ts' },
    },
  },
  experimental: {
    optimizePackageImports: ['lucide-react', 'gsap'],
  },
  images: {
    loader: 'custom',
    loaderFile: './lib/cloudinary/image-loader.ts',
    deviceSizes: [640, 828, 1080, 1200, 1600, 1920, 2560],
    imageSizes: [64, 128, 256, 384, 512],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      ...(process.env.NODE_ENV === 'production'
        ? [
            {
              source: '/(_next/static/.*)',
              headers: [
                { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
              ],
            },
          ]
        : []),
      {
        source: '/admin/studio-video/:path*',
        headers: [
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Cross-Origin-Embedder-Policy', value: 'credentialless' },
        ],
      },
    ];
  },
};

export default nextConfig;
