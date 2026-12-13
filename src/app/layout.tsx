import type { Metadata, Viewport } from 'next'
import { IBM_Plex_Sans, IBM_Plex_Sans_Arabic } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { unreadCount } from '@/core/notifications'
import { AppNav, type ShellUser } from '@/components/shell/app-nav'
import { SiteFooter } from '@/components/shell/site-footer'
import { Toaster } from '@/components/ui/sonner'
import { getSiteUrl } from '@/lib/site-url'
import './globals.css'

// One family across scripts, as in the brand guidelines: IBM Plex Sans + IBM Plex Sans Arabic.
const plexSans = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex-sans',
  display: 'swap',
})

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-arabic',
  display: 'swap',
})

export const viewport: Viewport = {
  themeColor: '#1B2A4A',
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
    const {
      data: { user },
    } = await supabase.auth.getUser()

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
    <html
      lang={locale}
      dir={dir}
      className={`${plexSans.variable} ${ibmPlexArabic.variable}`}
    >
      <body className="min-h-dvh bg-background text-foreground">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="flex min-h-dvh flex-col">
            <AppNav user={user} initialUnreadCount={unread} />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-4 md:pt-6">
              {children}
            </main>
            <SiteFooter />
          </div>
          <Toaster position={dir === 'rtl' ? 'top-left' : 'top-right'} />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
