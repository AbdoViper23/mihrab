import { ImageResponse } from 'next/og'
import { OG_SIZE, OgFrame } from '@/lib/og-brand'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMosqueBySlug } from '@/core/mosques'

export const size = OG_SIZE
export const contentType = 'image/png'

interface OgImageProps {
  params: Promise<{ slug: string }>
}

export default async function MosqueOpenGraphImage({ params }: OgImageProps) {
  const { slug } = await params

  let name = slug.replace(/-/g, ' ')
  let city = ''

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient()
      const mosque = await getMosqueBySlug(supabase, slug)
      if (mosque) {
        name = mosque.name
        city = mosque.city ?? ''
      }
    } catch {
      // Fallback to slug label
    }
  }

  return new ImageResponse(
    <OgFrame title={name} subtitle={city || undefined} footer="Lessons & schedule on Mihrab" />,
    { ...size },
  )
}
