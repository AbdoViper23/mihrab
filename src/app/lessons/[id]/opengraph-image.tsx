import { ImageResponse } from 'next/og'
import { OG_SIZE, OgFrame } from '@/lib/og-brand'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getSeriesSummary } from '@/core/lessons'

export const size = OG_SIZE
export const contentType = 'image/png'

interface LessonOgImageProps {
  params: Promise<{ id: string }>
}

export default async function LessonOpenGraphImage({ params }: LessonOgImageProps) {
  const { id } = await params

  let title = 'Lesson on Mihrab'
  let subtitle = 'Schedule, recordings & notes'
  let topic = 'lesson'

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient()
      const series = await getSeriesSummary(supabase, id)
      if (series) {
        title = series.title
        topic = series.topic
        subtitle = [series.teacher_name, series.mosque?.name, series.mosque?.city]
          .filter(Boolean)
          .join(' · ')
      }
    } catch {
      // Fallback labels
    }
  }

  return new ImageResponse(
    <OgFrame eyebrow={topic} title={title} subtitle={subtitle} footer="Schedule, recordings & notes on Mihrab" />,
    { ...size },
  )
}
