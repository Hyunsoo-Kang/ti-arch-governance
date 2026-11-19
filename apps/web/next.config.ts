import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const config: NextConfig = {
  poweredByHeader: false,
  transpilePackages: ['@tig/api-client'],
}

export default createNextIntlPlugin('./src/i18n/request.ts')(config)
