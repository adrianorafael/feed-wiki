import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  // O AGENTS.md daqui é escrito à mão.
  agentRules: false,
  // Um abre conexões próprias e o outro carrega o próprio wasm: ficam fora do empacotamento.
  serverExternalPackages: ['postgres', '@electric-sql/pglite'],
  // A demonstração lê as migrações do disco ao subir.
  outputFileTracingIncludes: { '/*': ['./supabase/migrations/*.sql'] },
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  },
};
export default nextConfig;
