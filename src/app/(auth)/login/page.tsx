import { getTranslations } from 'next-intl/server'
import { LoginForm } from '@/features/auth/components/login-form'

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>
}

export async function generateMetadata() {
  const t = await getTranslations('auth')
  return { title: t('login.submit') }
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'
  return <LoginForm nextPath={params.next} demoMode={demoMode} />
}
