import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { DatabaseIcon } from '@phosphor-icons/react/dist/ssr'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { mosquesInView, type MapMosque } from '@/core/discover'
import { PageHeader } from '@/components/shell/page-header'
import { EmptyState } from '@/components/social/empty-state'
import { MapExplorer } from '@/features/map/components/map-explorer'

// Initial viewport around Cairo (demo city)
const INITIAL_CAIRO_BBOX = {
  south: 29.9,
  west: 31.1,
  north: 30.2,
  east: 31.45,
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('map')
  return { title: t('title') }
}

export default async function MapPage() {
  const t = await getTranslations('map')

  if (!isSupabaseConfigured()) {
    return (
      <>
        <PageHeader back title={t('title')} />
        <EmptyState
          icon={DatabaseIcon}
          title={t('notConfigured.title')}
          body={t('notConfigured.description')}
        />
      </>
    )
  }

  let initialMosques: MapMosque[] = []
  try {
    const supabase = await createClient()
    initialMosques = await mosquesInView(supabase, INITIAL_CAIRO_BBOX, 300)
  } catch {
    // The map still opens; MapExplorer reloads mosques when the view moves.
    initialMosques = []
  }

  return <MapExplorer initialMosques={initialMosques} />
}
