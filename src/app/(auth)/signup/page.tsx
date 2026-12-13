import { getTranslations } from 'next-intl/server'
import { SignupForm } from '@/features/auth/components/signup-form'

interface SignupPageProps {
  searchParams: Promise<{ next?: string }>
}

export async function generateMetadata() {
  const t = await getTranslations('auth')
  return { title: t('signup.submit') }
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams
  return <SignupForm nextPath={params.next} />
}
