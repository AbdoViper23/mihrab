import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/core/database.types'
import { SUPABASE_JWKS } from './jwks'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) {
    return supabaseResponse
  }

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        )
      },
    },
  })

  // Refresh the auth session cookie if expired. getClaims() verifies the JWT
  // locally against the bundled public ES256 key, so — unlike getUser() — it
  // costs no network round trip on every request and every link prefetch
  // (only the hourly refresh talks to Supabase Auth). A failed refresh leaves
  // the cookies alone; the page then retries (see getSessionUser).
  await supabase.auth.getClaims(undefined, { jwks: SUPABASE_JWKS })

  return supabaseResponse
}
