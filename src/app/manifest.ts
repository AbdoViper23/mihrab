import type { MetadataRoute } from 'next'

// Brand colours: navy #1B2A4A (primary), ivory #F7F3EA (background). See design/logo/kit/GUIDELINES.md.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mihrab · مِحراب',
    short_name: 'Mihrab',
    description: 'Mosques, lessons, and Quran circles near you',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#F7F3EA',
    theme_color: '#1B2A4A',
    categories: ['education', 'lifestyle', 'social'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
