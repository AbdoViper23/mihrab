import { getTranslations } from 'next-intl/server'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { mosquesInView, type MapMosque } from '@/core/discover'
import { MapExplorer } from '@/features/map/components/map-explorer'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

// Initial viewport around Cairo (demo city)
const INITIAL_CAIRO_BBOX = {
  south: 29.9,
  west: 31.1,
  north: 30.2,
  east: 31.45,
}

export default async function MapPage() {
  const t = await getTranslations('map')

  if (!isSupabaseConfigured()) {
    return (
      <Card className="mx-auto max-w-xl">
        <CardHeader className="text-start">
          <CardTitle>{t('notConfigured.title')}</CardTitle>
          <CardDescription>{t('notConfigured.description')}</CardDescription>
        </CardHeader>
      </Card>
    )
  }

  let initialMosques: MapMosque[] = []
  try {
    const supabase = await createClient()
    initialMosques = await mosquesInView(supabase, INITIAL_CAIRO_BBOX, 300)
  } catch {
    initialMosques = []
  }

  return <MapExplorer initialMosques={initialMosques} />
}
