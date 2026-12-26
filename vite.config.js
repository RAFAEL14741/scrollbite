import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { defineConfig } from 'vite'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, basename, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { csp } from './scripts/csp.js'

// `npm run build`        one file (dist/index.html). No Home Screen version, no service worker.
// `npm run build:pages`  the real app for GitHub Pages at /scrollbite/ (dist-pages/): manifest, icons, service worker.
// `npm run build:fake`   the same app at / talking to test/fake-supabase.mjs (dist-fake/). Tests only, see .env.fake.
const sw = base => ({
  name: 'sb-sw', apply: 'build', generateBundle(_o, bundle) {
    // The map library and the larger food pictures are kept the first time they load, not at install. Clips always stream.
    const files = Object.values(bundle).filter(f => /\.(js|css|woff2)$/.test(f.fileName) && !/LiveMap|shrink|shop-|DeskShops|Paper|browser-|Ask-|Desk-|Orders-|anton-(ext|viet)|vietnamese/.test(f.fileName)).map(f => f.fileName).sort()
    const list = [...new Set(['index.html', ...files, 'manifest.webmanifest', 'icons/icon-192.png'])]
    const version = createHash('sha256').update(list.join() + Object.values(bundle).map(f => f.code || f.source || '').join('')).digest('hex').slice(0, 10)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('scripts/sw.template.js', 'utf8').replace('__VERSION__', version).replace('__BASE__', base).replace('__FILES__', JSON.stringify(list)) })
  },
})
// Passkeys, crypto wallets and the admin side of the sign-in library: we use none of them, and they ride in the first file.
const lean = { name: 'sb-lean', enforce: 'pre', load(id) {
  if (!/auth-js[\\/]dist[\\/]module/.test(id)) return null
  if (/lib[\\/]webauthn\.js$/.test(id)) return "const no = () => { throw new Error('off') }; export const createCredential = no, deserializeCredentialCreationOptions = no, deserializeCredentialRequestOptions = no, getCredential = no, serializeCredentialCreationResponse = no, serializeCredentialRequestResponse = no, browserSupportsWebAuthn = () => false, webAuthnAbortService = { createNewAbortSignal: no, cancelCeremony() {} }; export class WebAuthnApi {}"
  if (/web3[\\/]ethereum\.js$/.test(id)) return "const no = () => { throw new Error('off') }; export const createSiweMessage = no, fromHex = no, getAddress = no, toHex = no"
  if (/GoTrueAdminApi\.js$/.test(id)) return 'export default class GoTrueAdminApi {}'
  return null } }
// Guide.jsx and guide.js are two files, but Windows and Mac say yes to either spelling: pick the one with exactly the asked name.
const exact = { name: 'sb-exact', enforce: 'pre', resolveId(id, from) {
  if (!from || !/^\.\.?\//.test(id) || /\.\w+(\?.*)?$/.test(id)) return null
  const p = resolve(dirname(from.split('?')[0]), id), n = basename(p); let l; try { l = readdirSync(dirname(p)) } catch { return null }
  const hit = ['.js', '.jsx'].map(x => n + x).find(x => l.includes(x))
  return hit ? (dirname(p) + '/' + hit).replace(/\\/g, '/') : null } }
export default defineConfig(({ mode }) => {
  if (mode === 'pages' || mode === 'fake') { const base = mode === 'pages' ? '/scrollbite/' : '/'; return { base, plugins: [exact, lean, react(), tailwindcss(), sw(base), csp()], build: { outDir: mode === 'pages' ? 'dist-pages' : 'dist-fake', assetsInlineLimit: 4096 } } }
  // One file: the fonts are inside the styles, so a preload would only carry them twice.
  const noPreload = { name: 'sb-one-file', transformIndexHtml: { order: 'pre', handler: h => h.replace(/\s*<link rel="preload"[^>]*>/g, '') } }
  return { plugins: [exact, react(), tailwindcss(), noPreload, viteSingleFile()] }
})
