import {fileURLToPath} from 'node:url'

// public files keep their names between deploys, so cache a day and refresh in the background
const CACHE = [{key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800'}]

// the repo root has its own package-lock (the app); this site is its own project
export default {
  turbopack: {root: fileURLToPath(new URL('.', import.meta.url))},
  headers: async () => ['/img/:path*', '/3d/:path*'].map(source => ({source, headers: CACHE})),
}
