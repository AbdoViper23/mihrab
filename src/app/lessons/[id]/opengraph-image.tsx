import { ImageResponse } from 'next/og'
import { OG_SIZE, OgFrame } from '@/lib/og-brand'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getSeries } from '@/core/lessons'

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
      const detail = await getSeries(supabase, id)
      if (detail) {
        title = detail.series.title
        topic = detail.series.topic
        subtitle = [detail.series.teacher_name, detail.mosque.name, detail.mosque.city]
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
