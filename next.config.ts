import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const nextConfig: NextConfig = {
  allowedDevOrigins: ['*.replit.dev', '*.repl.co', '*.picard.replit.dev', '*.riker.replit.dev', '*.kirk.replit.dev', '*.spock.replit.dev', '*.janeway.replit.dev'],
  experimental: {
    serverActions: {
      allowedOrigins: ['*.replit.dev', '*.replit.app', 'localhost:3000', 'localhost:5000'],
    },
  },
}

export default withNextIntl(nextConfig)
