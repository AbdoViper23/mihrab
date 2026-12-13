import { cache } from 'react'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { DB } from '@/core/client'
import type { Database } from '@/core/database.types'

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  )
}

export async function createClient(): Promise<DB> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    )
  }

  const cookieStore = await cookies()

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Called from a Server Component where mutating cookies is not allowed.
          // Middleware refreshes the session cookie on subsequent requests.
        }
      },
    },
  }) as unknown as DB
}

export interface SessionUser {
  id: string
  email: string
  user_metadata: Record<string, unknown>
}

/**
 * The signed-in user for rendering, read from the session JWT.
 *
 * getClaims() verifies the token's signature locally (ES256 key, cached), so this
 * costs no request to Supabase Auth — unlike getUser(), which did one per page.
 * Wrapped in React cache() so layout, page and metadata share one lookup per request.
 * Server Actions that write data keep using getUser() for a server-side check.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getClaims()
    const claims = data?.claims
    if (error || !claims?.sub) return null
    return {
      id: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : '',
      user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? {},
    }
  } catch {
    return null
  }
})
