import { createBrowserClient } from '@supabase/ssr'
import type { DB } from '@/core/client'
import type { Database } from '@/core/database.types'

export function createClient(): DB {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    )
  }

  return createBrowserClient<Database>(url, key) as unknown as DB
}
