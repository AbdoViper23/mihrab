import { getTranslations } from 'next-intl/server'
import { PlaceholderPage } from '@/components/shell/placeholder-page'

export default async function StudentDetailPage() {
  const t = await getTranslations('pages')
  return <PlaceholderPage title={t('studentDetail')} showBackLink />
}
