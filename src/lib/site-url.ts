function normalize(raw: string): string {
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
  return withScheme.replace(/\/+$/, '')
}

/**
 * Public base URL of the site, used for share links and as Next's `metadataBase`
 * (so og:image is an absolute URL that WhatsApp/Telegram can fetch).
 * Order: NEXT_PUBLIC_SITE_URL → Replit's REPLIT_DOMAINS / REPLIT_DEV_DOMAIN → localhost.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (explicit) return normalize(explicit)

  const replitDomain =
    process.env.REPLIT_DOMAINS?.split(',')[0]?.trim() || process.env.REPLIT_DEV_DOMAIN?.trim()
  if (replitDomain) return normalize(replitDomain)

  return 'http://localhost:3000'
}

export function absoluteUrl(path: string): string {
  const base = getSiteUrl()
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalized}`
}
