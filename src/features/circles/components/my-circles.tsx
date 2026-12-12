import { getTranslations } from 'next-intl/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

/**
 * Stub owned by Track B (Dev B will replace this with the real circles list / parent home).
 */
export async function MyCircles() {
  const t = await getTranslations('circles')

  return (
    <Card>
      <CardHeader className="text-start">
        <CardTitle>{t('myCirclesTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{t('stubEmpty')}</p>
      </CardContent>
    </Card>
  )
}
