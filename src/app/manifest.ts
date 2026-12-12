import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mihrab',
    short_name: 'Mihrab',
    description: 'Mosques, lessons, and Quran circles near you',
    start_url: '/',
    display: 'standalone',
    background_color: '#fafaf9',
    theme_color: '#0f5132',
  }
}
