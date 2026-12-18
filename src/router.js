// Tiny router.
// Routes:
//   /                       Watch tab (feed)          /discover /friends /you   (tabs in the bar)
//   /map /saved /activity   screens reached from Discover (map) and You (saved, activity), also depth 0
//   /place/:id              place page (depth 1)      /place/:id/plate  build-a-plate swipe (depth 2)
//   /go/:id                 Go there (depth 1)
//   /checkin                scanner (depth 1)         /checkin/done/:id  Checked in (depth 1, replaces /checkin)
//   /counter/:id            printable counter card with the shop's QR (depth 1)
//   /create  /create/:id    post a clip (depth 1)
//   anything else           NotFound page (depth 1)
// Old links /r/:id and /r/:id/swipe are rewritten to /place/:id(/plate).
// Three modes, picked once at start:
//   url    = real pushState URLs (http/https hosting). Hosts need an SPA fallback (public/_redirects does it on Netlify).
//   state  = pushState with the URL left alone (file://, a single .html file, some iframes). Back button still works.
//   memory = history is blocked (sandboxed iframe): an in-memory stack, the in-app back buttons still work.
// Layers: an open sheet pushes one extra history entry (pushLayer) so the phone's Back button closes the sheet, not the page.
export const TABS = ['watch', 'discover', 'map', 'friends', 'activity', 'you', 'saved']
export const tabPath = t => (t === 'watch' ? '/' : '/' + t)

// -> { tab?, page?, placeId?, depth }
export function parse(p = '/') {
  p = (p || '/').replace(/\/+$/, '') || '/'
  if (p === '/') return { tab: 'watch', depth: 0 }
  const t = p.slice(1)
  if (TABS.includes(t)) return { tab: t, depth: 0 }
  let m
  if ((m = /^\/(?:place|r)\/([a-z0-9-]+)(\/plate|\/swipe)?$/.exec(p))) return m[2] ? { page: 'plate', placeId: m[1], depth: 2 } : { page: 'place', placeId: m[1], depth: 1 }
  if ((m = /^\/go\/([a-z0-9-]+)$/.exec(p))) return { page: 'go', placeId: m[1], depth: 1 }
  if (p === '/checkin') return { page: 'checkin', depth: 1 }
  if ((m = /^\/checkin\/done\/([a-z0-9-]+)$/.exec(p))) return { page: 'checkedin', placeId: m[1], depth: 1 }
  if ((m = /^\/counter\/([a-z0-9-]+)$/.exec(p))) return { page: 'counter', placeId: m[1], depth: 1 }
  if ((m = /^\/create(?:\/([a-z0-9-]+))?$/.exec(p))) return { page: 'create', placeId: m[1] || null, depth: 1 }
  return { page: 'notfound', depth: 1 }
}
const canon = p => { const x = parse(p); return x.page === 'place' ? `/place/${x.placeId}` : x.page === 'plate' ? `/place/${x.placeId}/plate` : (p || '/').replace(/\/+$/, '') || '/' }

const ROOTS = new Set([...TABS, 'place', 'r', 'go', 'checkin', 'counter', 'create'])
function findBase({ hostname, pathname }) {
  const b = import.meta.env.BASE_URL || '/'
  if (!b.startsWith('.')) return b.replace(/\/$/, '') // an absolute vite `base` such as /scrollbite/
  const first = pathname.split('/')[1] || ''
  return /\.github\.io$/.test(hostname) && first && !ROOTS.has(first) && !/\.html?$/.test(first) ? '/' + first : ''
}
let mode = 'memory', base = '', stack = ['/'], idx = 0, listener = null, pending = null, started = false, layer = false
const layerBacks = [] // newest first wins
const url = p => base + p + location.search + location.hash
const write = (p, i, replace, isLayer) => {
  if (mode === 'memory') return
  const st = { sb: p, i, layer: !!isLayer }
  if (mode === 'url') history[replace ? 'replaceState' : 'pushState'](st, '', url(p))
  else history[replace ? 'replaceState' : 'pushState'](st, '')
}

// Read the starting route and set up history. Deep links get a real entry under them so Back lands in the app.
export function start() {
  if (started) return stack[idx]
  started = true
  let path = '/'
  try {
    const { protocol, pathname } = location
    if (!/^https?:$/.test(protocol) || /\.html?$/.test(pathname)) throw new Error('no url mode')
    // Prefix = hosting folder, "" at a domain root. The single-file build uses a relative base ('./'), which means
    // "no fixed prefix": then GitHub Pages project sites (user.github.io/scrollbite/) are detected at run time.
    base = findBase(location)
    // 404.html sends deep links here as ?sb=/place/slice (GitHub Pages has no SPA fallback): restore the real path.
    const redirected = new URLSearchParams(location.search).get('sb')
    let pn = pathname
    if (redirected && redirected.startsWith('/')) { pn = base + redirected.split(/[?#]/)[0]; const rest = redirected.slice(redirected.split(/[?#]/)[0].length); history.replaceState(null, '', pn + rest + location.hash) }
    path = canon(pn.startsWith(base) ? pn.slice(base.length) || '/' : '/')
    history.replaceState({ sb: '/', i: 0 }, '', url('/'))
    mode = 'url'
  } catch {
    try { history.replaceState({ sb: '/', i: 0 }, ''); mode = 'state' } catch { mode = 'memory' }
  }
  const r = parse(path)
  const chain = r.depth === 0 ? (path === '/' ? ['/'] : ['/', path]) : r.page === 'plate' ? ['/', `/place/${r.placeId}`, path] : ['/', path]
  stack = ['/']; idx = 0
  try { chain.slice(1).forEach(p => { stack.push(p); idx++; write(p, idx, false) }) } catch { mode = 'memory' }
  if (mode !== 'memory') {
    addEventListener('popstate', e => {
      const st = e.state
      if (!st || typeof st.sb !== 'string') return
      if (pending?.type === 'layer') { pending = null; idx = st.i; return } // our own popLayer()
      if (layer && st.i < idx && st.sb === stack[idx]) { layer = false; idx = st.i; layerBacks[layerBacks.length - 1]?.(); return } // Back with a sheet open
      layer = !!st.layer
      const type = pending?.type || (st.i < idx ? 'pop' : 'push'), dir = pending?.dir || 0
      pending = null; idx = st.i; stack[idx] = st.sb
      listener?.(st.sb, type, dir)
    })
    // A hash change (e.g. #now=14:00) adds a history entry with no state: stamp it with the current route.
    addEventListener('hashchange', () => { try { if (!history.state?.sb) history.replaceState({ sb: stack[idx], i: idx }, '') } catch { /* blocked */ } })
  }
  return stack[idx]
}

export const listen = fn => { listener = fn; return () => { if (listener === fn) listener = null } }
// fn runs when the phone's Back button is pressed while a layer (sheet) is open. The top sheet sets it.
export const onLayerBack = fn => { layerBacks.push(fn); return () => { const i = layerBacks.lastIndexOf(fn); if (i >= 0) layerBacks.splice(i, 1) } }
export const current = () => stack[idx]
export const previous = () => (idx > 0 ? stack[idx - 1] : null)
export const routeMode = () => mode
export const hasLayer = () => layer
export function push(p) {
  if (layer) { layer = false; stack[idx] = p; try { write(p, idx, true) } catch { mode = 'memory' } return } // a sheet's entry becomes the page
  stack = stack.slice(0, idx + 1); stack.push(p); idx++
  try { write(p, idx, false) } catch { mode = 'memory' }
}
export function replace(p) {
  layer = false
  stack[idx] = p
  try { write(p, idx, true) } catch { mode = 'memory' }
}
// Go back one entry. Returns false when there is nothing to go back to (caller then replaces).
export function back(type = 'pop', dir = 0) {
  let steps = 1
  if (layer) { layer = false; idx--; steps = 2 } // skip the sheet's entry too
  if (idx <= 0) { if (steps === 2 && mode !== 'memory') { pending = { type: 'layer' }; try { history.back() } catch { pending = null } } return false }
  if (mode === 'memory') { idx--; listener?.(stack[idx], type, dir); return true }
  pending = { type, dir }
  try { history.go(-steps) } catch { pending = null; mode = 'memory'; idx--; listener?.(stack[idx], type, dir) }
  return true
}
// Sheets: one history entry while any sheet is open.
export function pushLayer() {
  if (layer || mode === 'memory') return
  layer = true; stack = stack.slice(0, idx + 1); stack.push(stack[idx]); idx++
  try { write(stack[idx], idx, false, true) } catch { layer = false; mode = 'memory' }
}
export function popLayer() {
  if (!layer) return
  layer = false
  if (mode === 'memory') return
  pending = { type: 'layer' }; idx--
  try { history.back() } catch { pending = null }
}
