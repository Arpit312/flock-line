import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@poultry/shared'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
