import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const apiOrigin = process.env['API_ORIGIN'] ?? 'http://localhost:4000'

const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@tig/api-client'],
  rewrites() {
    return Promise.resolve([{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }])
  },
}

export default createNextIntlPlugin('./src/i18n/request.ts')(config)
