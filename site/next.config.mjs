import {fileURLToPath} from 'node:url'

// the repo root has its own package-lock (the app); this site is its own project
export default {turbopack: {root: fileURLToPath(new URL('.', import.meta.url))}}
