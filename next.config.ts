import type { NextConfig } from 'next';

const isDesktopBuild = process.env.ARCTUNE_DESKTOP_BUILD === '1';

const baseConfig: NextConfig = {
  transpilePackages: ['@material/material-color-utilities'],
  images: {
    ...(isDesktopBuild ? { unoptimized: true } : {}),
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
        pathname: '/vi/**',
      },
      {
        protocol: 'https',
        hostname: 'i9.ytimg.com',
        pathname: '/vi/**',
      },
      {
        protocol: 'https',
        hostname: 'yt3.ggpht.com',
      },
    ],
  },
};

const nextConfig: NextConfig = isDesktopBuild
  ? {
      ...baseConfig,
      output: 'export',
      trailingSlash: true,
      typescript: {
        tsconfigPath: 'tsconfig.desktop.json',
      },
    }
  : {
      ...baseConfig,
      async redirects() {
        return [
          {
            source: '/playlist/:id',
            destination: '/playlist?id=:id',
            permanent: false,
          },
        ];
      },
      async headers() {
        const corsHeaders = [
          { key: 'Access-Control-Allow-Origin', value: '*' },
          { key: 'Access-Control-Allow-Methods', value: 'GET, OPTIONS' },
          { key: 'Access-Control-Allow-Headers', value: 'Content-Type' },
        ];
        return [
          { source: '/api/youtube/:path*', headers: corsHeaders },
          { source: '/api/music/:path*', headers: corsHeaders },
        ];
      },
    };

export default nextConfig;
