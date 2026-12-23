import { cache } from 'react'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { isAuthRetryableFetchError } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import type { DB } from '@/core/client'
import type { Database } from '@/core/database.types'
import { SUPABASE_JWKS } from './jwks'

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

/** Thrown when we can't tell who is signed in because Supabase could not be reached. */
export class SessionUnavailableError extends Error {
  constructor() {
    super('Could not reach the sign-in service. Check your connection and try again.')
    this.name = 'SessionUnavailableError'
  }
}

/**
 * The signed-in user for rendering, read from the session JWT.
 *
 * getClaims() verifies the token's signature locally against the bundled public key
 * (SUPABASE_JWKS), so this normally costs no request at all — unlike getUser(), which did one
 * per page. Wrapped in React cache() so layout, page and metadata share one lookup per request.
 * Server Actions that write data keep using getUser() for a server-side check.
 *
 * A network failure is NOT a sign-out: the session cookie is still valid, we just couldn't
 * refresh or verify it right now (e.g. the hourly token refresh on a flaky connection). We
 * retry once, then throw SessionUnavailableError so the page shows "try again" instead of
 * redirecting a signed-in user to /login.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null
  const supabase = await createClient()
  for (let attempt = 1; ; attempt++) {
    let result: Awaited<ReturnType<typeof supabase.auth.getClaims>>
    try {
      result = await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS })
    } catch {
      return null
    }
    const { data, error } = result
    if (error && isAuthRetryableFetchError(error)) {
      if (attempt < 2) continue
      throw new SessionUnavailableError()
    }
    const claims = data?.claims
    if (error || !claims?.sub) return null
    return {
      id: claims.sub,
      email: typeof claims.email === 'string' ? claims.email : '',
      user_metadata: (claims.user_metadata as Record<string, unknown> | undefined) ?? {},
    }
  }
})
