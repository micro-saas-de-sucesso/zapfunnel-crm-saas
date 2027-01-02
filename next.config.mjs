/** @type {import('next').NextConfig} */

// Cabeçalhos de segurança (defesa em profundidade). CSP permissiva p/ Next + Supabase.
const csp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: data:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://va.vercel-scripts.com https://sistemas.estevamsouza.com.br",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://challenges.cloudflare.com https://sistemas.estevamsouza.com.br",
  "frame-src 'self' https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(self), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // a caixa isolada do JavaScript das automações carrega como pacote comum
  serverExternalPackages: ["quickjs-emscripten-core", "@jitl/quickjs-singlefile-cjs-release-sync"],
  images: {
    unoptimized: true,
  },
  async redirects() {
    // endereço antigo (whats.sysresearch.com.br): as páginas vão para o novo; /api continua respondendo nos dois
    return [{ source: '/:p((?!api/).*)', has: [{ type: 'host', value: 'whats.sysresearch.com.br' }], destination: 'https://zapfunnel.sysresearch.com.br/:p', permanent: true }]
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }, { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
}

export default nextConfig
