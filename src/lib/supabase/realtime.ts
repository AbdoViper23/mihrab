import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Hand the signed-in user's JWT to Realtime before subscribing. Without it the socket
 * joins as `anon`, which has no SELECT on private tables (notifications, circle chat), so
 * Postgres-changes subscriptions are rejected with "invalid column for filter …" and no
 * live updates ever arrive.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function authorizeRealtime(supabase: SupabaseClient<any, any, any>): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (token) await supabase.realtime.setAuth(token)
}
