import { LoginForm } from '@/features/auth/components/login-form'

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams
  const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === 'true'
  return <LoginForm nextPath={params.next} demoMode={demoMode} />
}
