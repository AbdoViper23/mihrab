import type { Metadata } from 'next'
import { Inter, IBM_Plex_Sans_Arabic } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { unreadCount } from '@/core/notifications'
import { AppNav, type ShellUser } from '@/components/shell/app-nav'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-ibm-plex-arabic',
  display: 'swap',
})

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  return {
    title: {
      default: t('appName'),
      template: `%s · ${t('appName')}`,
    },
    description: t('tagline'),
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
      className={`${inter.variable} ${ibmPlexArabic.variable}`}
    >
      <body className="min-h-dvh bg-background text-foreground">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <div className="flex min-h-dvh flex-col">
            <AppNav user={user} initialUnreadCount={unread} />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-4 md:pb-10">
              {children}
            </main>
          </div>
          <Toaster position={dir === 'rtl' ? 'top-left' : 'top-right'} />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
