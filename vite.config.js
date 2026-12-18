import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'

// `npm run build`        one offline file (dist/index.html), for the claude.ai artifact.
// `npm run build:pages`  normal files for GitHub Pages at /scrollbite/ (dist-pages/): clips and the map load on their own, so the
//                        phone opens the app in a moment and video can stream (a clip inside the HTML cannot).
export default defineConfig(({ mode }) => mode === 'pages'
  ? { base: '/scrollbite/', plugins: [react(), tailwindcss()], build: { outDir: 'dist-pages', assetsInlineLimit: 4096 } }
  : { plugins: [react(), tailwindcss(), viteSingleFile()] })
