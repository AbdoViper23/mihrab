import { ImageResponse } from 'next/og'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getSeries } from '@/core/lessons'

export const size = {
  width: 1200,
  height: 630,
}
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
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#fafaf9',
          padding: '64px',
          borderTop: '14px solid #0f5132',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '52px',
                height: '52px',
                borderRadius: '14px',
                backgroundColor: '#0f5132',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '28px',
                fontWeight: 700,
              }}
            >
              M
            </div>
            <span style={{ fontSize: '30px', fontWeight: 700, color: '#0f5132' }}>Mihrab</span>
          </div>

          <div
            style={{
              backgroundColor: '#fef3c7',
              color: '#92400e',
              padding: '8px 20px',
              borderRadius: '999px',
              fontSize: '22px',
              fontWeight: 600,
              textTransform: 'capitalize',
            }}
          >
            {topic}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '56px',
              fontWeight: 700,
              color: '#1c1917',
              lineHeight: 1.15,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: '28px', color: '#57534e' }}>{subtitle}</div>
        </div>

        <div
          style={{
            display: 'flex',
            borderTop: '2px solid #e7e5e4',
            paddingTop: '24px',
            fontSize: '24px',
            color: '#0f5132',
            fontWeight: 600,
          }}
        >
          <span>Schedule, recordings &amp; notes on Mihrab</span>
        </div>
      </div>
    ),
    { ...size },
  )
}
