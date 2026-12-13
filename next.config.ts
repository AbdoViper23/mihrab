import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

const devDomain = process.env.REPLIT_DEV_DOMAIN

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    '127.0.0.1',
    'localhost',
    '*.replit.dev',
    '*.repl.co',
    '*.kira.replit.dev',
    '*.picard.replit.dev',
    '*.riker.replit.dev',
    '*.kirk.replit.dev',
    '*.spock.replit.dev',
    '*.janeway.replit.dev',
    ...(devDomain ? [devDomain] : []),
  ],
  images: {
    // YouTube thumbnails for recordings (youtubeThumbnail() in src/core/lessons.ts).
    remotePatterns: [{ protocol: 'https', hostname: 'i.ytimg.com', pathname: '/vi/**' }],
  },
  experimental: {
    // Phosphor ships ~9k icon modules (both entry points); without this every page
    // compiles all of them (dev: 7.5k → 1.5k modules per page).
    optimizePackageImports: ['@phosphor-icons/react', '@phosphor-icons/react/dist/ssr'],
    // Keep visited pages in the client router cache for 30 s (Next 15 defaults
    // to 0 for dynamic pages), so switching back to a tab is instant like a
    // social app. Server actions that write data still invalidate it.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
    serverActions: {
      allowedOrigins: ['*.replit.dev', '*.replit.app', 'localhost:3000', 'localhost:5000'],
      bodySizeLimit: '25mb',
    },
  },
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/.next/**',
          '**/.local/**',
          '**/.agents/**',
          '**/.cache/**',
          '**/attached_assets/**',
          '**/supabase/**',
        ],
      }
    }
    return config
  },
}

export default withNextIntl(nextConfig)
