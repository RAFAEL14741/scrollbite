import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

// `npm run build`        one file (dist/index.html). No Home Screen version, no service worker.
// `npm run build:pages`  the real app for GitHub Pages at /scrollbite/ (dist-pages/): manifest, icons, service worker.
// `npm run build:fake`   the same app at / talking to test/fake-supabase.mjs (dist-fake/). Tests only, see .env.fake.
const sw = base => ({
  name: 'sb-sw', apply: 'build', generateBundle(_o, bundle) {
    // The map library and the larger food pictures are kept the first time they load, not at install. Clips always stream.
    const files = Object.values(bundle).filter(f => /\.(js|css|woff2)$/.test(f.fileName) && !/LiveMap|shrink/.test(f.fileName)).map(f => f.fileName).sort()
    const list = [...new Set(['index.html', ...files, 'manifest.webmanifest', 'icons/icon-192.png'])]
    const version = createHash('sha256').update(list.join() + Object.values(bundle).map(f => f.code || f.source || '').join('')).digest('hex').slice(0, 10)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('scripts/sw.template.js', 'utf8').replace('__VERSION__', version).replace('__BASE__', base).replace('__FILES__', JSON.stringify(list)) })
  },
})
export default defineConfig(({ mode }) => {
  if (mode === 'pages' || mode === 'fake') { const base = mode === 'pages' ? '/scrollbite/' : '/'; return { base, plugins: [react(), tailwindcss(), sw(base)], build: { outDir: mode === 'pages' ? 'dist-pages' : 'dist-fake', assetsInlineLimit: 4096 } } }
  // One file: the fonts are inside the styles, so a preload would only carry them twice.
  const noPreload = { name: 'sb-one-file', transformIndexHtml: { order: 'pre', handler: h => h.replace(/\s*<link rel="preload"[^>]*>/g, '') } }
  return { plugins: [react(), tailwindcss(), noPreload, viteSingleFile()] }
})
