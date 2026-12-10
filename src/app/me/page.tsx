import { getTranslations } from 'next-intl/server'
import { MyCircles } from '@/features/circles/components/my-circles'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export default async function MePage() {
  const tPages = await getTranslations('pages')
  const tStates = await getTranslations('common.states')

  return (
    <section className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-6">
      <div className="flex flex-col gap-1 text-start">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{tPages('me')}</h1>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="text-start">
            <div className="mb-1">
              <Badge variant="accent">{tStates('comingSoon')}</Badge>
            </div>
            <CardTitle>{tPages('myMosques')}</CardTitle>
            <CardDescription>{tStates('comingSoonDesc')}</CardDescription>
          </CardHeader>
          <CardContent />
        </Card>

        <MyCircles />
      </div>
    </section>
  )
}
