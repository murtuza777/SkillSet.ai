import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  // Plain files. Cloudflare serves them free and without limits; only /api runs code.
  output: 'export',
  devIndicators: false,
  // `next dev` would write its own AGENTS.md into the folder of everybody who tries the game.
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: { unoptimized: true },
  ...(dev && {
    rewrites: async () => [{ source: '/api/:path*', destination: 'http://127.0.0.1:8787/api/:path*' }],
  }),
};

export default nextConfig;
