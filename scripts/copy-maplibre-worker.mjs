// MapLibre GL 6 loads its web worker from a URL next to its own module
// (import.meta.url). Webpack rewrites that to a file:// path, so in the Next
// bundle the worker never loads and the basemap stays blank. We serve the
// worker from /public and point MapLibre at it (see mosque-map.tsx).
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const pkgDir = path.dirname(require.resolve('maplibre-gl/package.json'))
const source = path.join(pkgDir, 'dist', 'maplibre-gl-worker.mjs')
const targetDir = path.join(process.cwd(), 'public', 'vendor')
mkdirSync(targetDir, { recursive: true })
copyFileSync(source, path.join(targetDir, 'maplibre-gl-worker.mjs'))
console.log('maplibre worker → public/vendor/maplibre-gl-worker.mjs')
