import { ImageResponse } from 'next/og'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { getMosqueBySlug } from '@/core/mosques'

export const size = {
  width: 1200,
  height: 630,
}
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

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              fontSize: '60px',
              fontWeight: 700,
              color: '#1c1917',
              lineHeight: 1.15,
            }}
          >
            {name}
          </div>
          {city && (
            <div style={{ fontSize: '30px', color: '#57534e' }}>{city}</div>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderTop: '2px solid #e7e5e4',
            paddingTop: '24px',
            fontSize: '26px',
            color: '#0f5132',
            fontWeight: 600,
          }}
        >
          <span>Lessons &amp; schedule on Mihrab</span>
        </div>
      </div>
    ),
    { ...size },
  )
}
