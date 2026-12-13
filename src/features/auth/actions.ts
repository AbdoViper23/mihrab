'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { loginSchema, signupSchema } from '@/core/schemas/auth'

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: string }

function sanitizeNextPath(next?: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return '/me'
  }
  return next
}

export async function signUpAction(input: {
  displayName: string
  email: string
  password: string
  next?: string
}): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signupSchema.safeParse({
    displayName: input.displayName,
    email: input.email,
    password: input.password,
  })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Secrets.',
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        display_name: parsed.data.displayName,
      },
    },
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  revalidatePath('/', 'layout')
  return { ok: true, data: { redirectTo: sanitizeNextPath(input.next) } }
}

export async function loginAction(input: {
  email: string
  password: string
  next?: string
}): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = loginSchema.safeParse({ email: input.email, password: input.password })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Secrets.',
    }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  revalidatePath('/', 'layout')
  return { ok: true, data: { redirectTo: sanitizeNextPath(input.next) } }
}

export type DemoRole = 'admin' | 'teacher' | 'parent' | 'user'

const DEMO_EMAILS: Record<DemoRole, string> = {
  admin: 'admin@mihrab.demo',
  teacher: 'teacher@mihrab.demo',
  parent: 'parent@mihrab.demo',
  user: 'user@mihrab.demo',
}

export async function demoLoginAction(
  role: DemoRole,
  next?: string,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== 'true') {
    return { ok: false, error: 'Demo mode is not enabled.' }
  }

  const demoPassword = process.env.DEMO_PASSWORD
  if (!demoPassword) {
    return { ok: false, error: 'DEMO_PASSWORD is not configured on the server.' }
  }

  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in Secrets.',
    }
  }

  const email = DEMO_EMAILS[role]
  if (!email) {
    return { ok: false, error: 'Unknown demo role.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: demoPassword,
  })

  if (error) {
    return { ok: false, error: error.message }
  }

  revalidatePath('/', 'layout')
  return { ok: true, data: { redirectTo: sanitizeNextPath(next) } }
}

export async function logoutAction(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createClient()
    await supabase.auth.signOut()
  }
  revalidatePath('/', 'layout')
  redirect('/')
}
