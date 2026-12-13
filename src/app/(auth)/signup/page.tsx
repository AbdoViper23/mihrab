import { SignupForm } from '@/features/auth/components/signup-form'

interface SignupPageProps {
  searchParams: Promise<{ next?: string }>
}

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams
  return <SignupForm nextPath={params.next} />
}
