/** @type {import('next').NextConfig} */
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8080';

const nextConfig = {
  reactStrictMode: true,
  // Standalone output = a minimal, self-contained server.js + the exact
  // node_modules it needs — what the production Dockerfile copies in.
  output: 'standalone',
  async rewrites() {
    // Proxies every backend call through this Next.js server, so from the
    // browser's point of view everything is same-origin: no CORS config,
    // no cross-site cookie headaches. The admin session cookie set by
    // Laravel is forwarded straight through (Set-Cookie passes transparently
    // through a rewrite), so plain fetch({credentials:'same-origin'}) works.
    return [
      { source: '/api/:path*', destination: `${API_BASE_URL}/api/:path*` },
      { source: '/osint-logo/:path*', destination: `${API_BASE_URL}/osint-logo/:path*` },
      { source: '/osint-avatar/:path*', destination: `${API_BASE_URL}/osint-avatar/:path*` },
      { source: '/report/:id/export/:format', destination: `${API_BASE_URL}/report/:id/export/:format` },
    ];
  },
};

module.exports = nextConfig;
