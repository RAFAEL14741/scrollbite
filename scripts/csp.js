// csp.js — writes the page's Content-Security-Policy into the built index.html and t/index.html: which hosts the app may talk to, and that no script runs
// but our own files and the two inline ones, by their hash. A second wall: should somebody ever get code into a page, it cannot run or send anything out.
// GitHub Pages sends no headers of ours, so it is a <meta>, first in the head. A meta cannot say who may put us in a frame (frame-ancestors).
// A new host in src/ must be added here: `python3 test/lock.py --only=csp` finds one that is missing.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const origins = l => [...new Set(l.flatMap(x => String(x || '').split(',')).filter(x => /^https?:/.test(x)).map(x => new URL(x).origin))]
export function policy(env, html) {
  const sb = origins([env.VITE_SB_URL || 'https://oawndumyoobvmcrxldpj.supabase.co']).join(' ')
  const talk = origins([sb, env.VITE_TILES || 'https://tiles.openfreemap.org', env.VITE_MAP_TILES, env.VITE_MAP_STYLE, env.VITE_OVERPASS || 'https://overpass-api.de,https://overpass.private.coffee', env.VITE_ROUTER || 'https://routing.openstreetmap.de', env.VITE_PLACES]).join(' ')
  const own = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ')
  return ["default-src 'none'", `script-src 'self' ${own}`, "style-src 'self' 'unsafe-inline'", `img-src 'self' data: blob: ${sb}`, `media-src 'self' data: blob: ${sb}`, "font-src 'self' data:", `connect-src 'self' blob: data: ${talk}`, "worker-src 'self' blob:", "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'self'"].join('; ')
}
export const csp = () => { let c; return { name: 'sb-csp', apply: 'build', enforce: 'post', configResolved: x => { c = x }, closeBundle() {
  for (const f of ['index.html', 't/index.html']) { const p = `${c.build.outDir}/${f}`; if (!existsSync(p)) continue; const h = readFileSync(p, 'utf8').replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, ''); writeFileSync(p, h.replace(/<meta charset="UTF-8" \/>/i, m => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${policy(c.env, h)}" />`)) } } } }
