import { getTranslations } from 'next-intl/server'
import { PlaceholderPage } from '@/components/shell/placeholder-page'

export default async function CircleDetailPage() {
  const t = await getTranslations('pages')
  return <PlaceholderPage title={t('circleDetail')} showBackLink />
}
