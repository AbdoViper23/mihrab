import type { Metadata, Viewport } from 'next'
import { Readex_Pro } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured, getSessionUser } from '@/lib/supabase/server'
import { unreadCount } from '@/core/notifications'
import { AppNav, type ShellUser } from '@/components/shell/app-nav'
import { DirectionProvider } from '@/components/shell/direction-provider'
import { SiteFooter } from '@/components/shell/site-footer'
import { Toaster } from '@/components/ui/sonner'
import { getSiteUrl } from '@/lib/site-url'
import './globals.css'

// One family for both scripts (social redesign): Readex Pro, latin + arabic.
const readex = Readex_Pro({
  subsets: ['latin', 'arabic'],
  weight: ['400', '500', '600'],
  variable: '--font-readex',
  display: 'swap',
})

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  width: 'device-width',
  initialScale: 1,
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  const siteUrl = getSiteUrl()
  return {
    // Makes og:image / twitter:image absolute so WhatsApp & co. can load the preview.
    metadataBase: new URL(siteUrl),
    applicationName: t('appName'),
    title: {
      default: t('appName'),
      template: `%s · ${t('appName')}`,
    },
    description: t('tagline'),
    manifest: '/manifest.webmanifest',
    appleWebApp: { capable: true, title: t('appName'), statusBarStyle: 'default' },
    openGraph: {
      type: 'website',
      siteName: t('appName'),
      title: t('appName'),
      description: t('tagline'),
      url: siteUrl,
    },
    twitter: {
      card: 'summary_large_image',
      title: t('appName'),
      description: t('tagline'),
    },
  }
}

async function getShellSession(): Promise<{ user: ShellUser | null; unread: number }> {
  if (!isSupabaseConfigured()) return { user: null, unread: 0 }

  try {
    const supabase = await createClient()
    const user = await getSessionUser()

    if (!user) return { user: null, unread: 0 }

    const meta = user.user_metadata as { display_name?: string; full_name?: string } | undefined
    const displayName =
      meta?.display_name?.trim() ||
      meta?.full_name?.trim() ||
      user.email?.split('@')[0] ||
      'Member'

    const unread = await unreadCount(supabase).catch(() => 0)

    return {
      user: {
        id: user.id,
        email: user.email ?? '',
        displayName,
      },
      unread,
    }
  } catch {
    return { user: null, unread: 0 }
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const locale = await getLocale()
  const messages = await getMessages()
  const { user, unread } = await getShellSession()
  const dir = locale === 'ar' ? 'rtl' : 'ltr'

  return (
    <html lang={locale} dir={dir} className={readex.variable}>
      <body className="min-h-dvh bg-background text-foreground">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <DirectionProvider dir={dir}>
          <AppNav user={user} initialUnreadCount={unread} />
          {/* Desktop: room for the fixed sidebar (72px md, 244px lg+).
              Mobile: room for the fixed bottom tab bar (--tabbar-h + safe area). */}
          <div className="flex min-h-dvh flex-col md:ps-[72px] lg:ps-[244px]">
            <main
              id="main"
              className="app-main w-full min-w-0 flex-1 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] md:pb-10"
            >
              {children}
            </main>
            <SiteFooter />
          </div>
          <Toaster position={dir === 'rtl' ? 'top-left' : 'top-right'} />
          </DirectionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
