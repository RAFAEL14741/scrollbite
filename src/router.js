// Tiny router.
// Routes:
//   /  /discover  /friends  /you   tabs        /map /saved   under Discover and You, also depth 0
//   /place/:key  /go/:key  /u/:username  /checkin  /checkin/done/:key  /create(/:key)  /privacy  /join  /signin  /owner  /reset
//   /order/:key(/:id)  /order/:key/pay/:id   order, pay, follow it   /orders/:key  the shop's side (src/orders, the demo shop only)
//   /pick  /settings(/:part)  /edit  /help/remove  /terms  /about   pages (depth 1)
//   A password link is /#reset=TOKEN (older ones: /reset/TOKEN). The token leaves the address and the history at once and is only kept here.
//   key = "node-123" (OpenStreetMap id) or the place's row id. Pages can open each other, Back always goes one step.
// Three modes, picked once at start:
//   url    = real pushState URLs (http/https hosting). Hosts need an SPA fallback (public/_redirects does it on Netlify).
//   state  = pushState with the URL left alone (file://, a single .html file, some iframes). Back button still works.
//   memory = history is blocked (sandboxed iframe): an in-memory stack, the in-app back buttons still work.
// Layers: an open sheet pushes one extra history entry (pushLayer) so the phone's Back button closes the sheet, not the page.
let token = '' // of a password link, see above
export const TABS = ['watch', 'discover', 'map', 'friends', 'you', 'saved']
export const tabPath = t => (t === 'watch' ? '/' : '/' + t)

// -> { tab?, page?, placeId?, depth }
export function parse(p = '/') {
  p = (p || '/').replace(/\/+$/, '') || '/'
  if (p === '/') return { tab: 'watch', depth: 0 }
  const t = p.slice(1)
  if (TABS.includes(t)) return { tab: t, depth: 0 }
  let m
  if ((m = /^\/place\/([a-z0-9-]+)$/.exec(p))) return { page: 'place', key: m[1], depth: 1 }
  if ((m = /^\/go\/([a-z0-9-]+)$/.exec(p))) return { page: 'go', key: m[1], depth: 1 }
  if ((m = /^\/u\/([a-z0-9._]+)$/.exec(p))) return { page: 'person', username: m[1], depth: 1 }
  if (p === '/checkin') return { page: 'checkin', depth: 1 }
  if ((m = /^\/checkin\/done\/([a-z0-9-]+)$/.exec(p))) return { page: 'checkedin', key: m[1], depth: 1 }
  if ((m = /^\/create(?:\/([a-z0-9-]+))?$/.exec(p))) return { page: 'create', key: m[1] || null, depth: 1 }
  if (p === '/owner') return { page: 'owner', depth: 1 }
  if (p === '/reset') return { page: 'reset', key: token, depth: 1 } // key '' = opened again without the link: it says the link is used up
  // Links from outside carry their secret behind the # (it never reaches a web server): /t#abc a plan, /run#abc a shop hand-over, /at#abc a card on a table. See hashKey().
  if (p === '/t' || p === '/run' || p === '/at') return { page: p.slice(1), depth: 1 }
  if ((m = /^\/chat(?:\/([a-z0-9-]+))?$/.exec(p))) return { page: m[1] ? 'chat' : 'chats', id: m[1], depth: 1 }
  if ((m = /^\/ask\/([a-z0-9-]+)$/.exec(p))) return { page: 'ask', id: m[1], depth: 1 }
  if ((m = /^\/shop\/([a-z0-9-]+)((?:\/[a-z0-9-]+)*)$/.exec(p))) return { page: 'shop', key: m[1], part: m[2].slice(1), depth: 1 }
  if ((m = /^\/place\/([a-z0-9-]+)\/menu(?:\/([a-z0-9-]+))?$/.exec(p))) return { page: 'menu', key: m[1], id: m[2], depth: 1 }
  if (p === '/try') return { page: 'try', depth: 1 }
  if ((m = /^\/order\/([a-z0-9-]+)(\/pay)?\/([a-z0-9-]+)$/.exec(p))) return { page: m[2] ? 'orderpay' : 'order', key: m[1], id: m[3], depth: 1 }
  if (p === '/sell') return { page: 'sell', depth: 1 }
  if ((m = /^\/(order|orders)\/([a-z0-9-]+)$/.exec(p))) return { page: m[1], key: m[2], depth: 1 }
  if (p === '/pick') return { page: 'pick', depth: 1 }
  if ((m = /^\/settings(?:\/([a-z]+))?$/.exec(p))) return { page: 'settings', key: m[1] || '', depth: 1 }
  if (p === '/edit' || p === '/terms' || p === '/about') return { page: p.slice(1), depth: 1 }
  if (p === '/help/remove') return { page: 'remove', depth: 1 }
  if (p === '/privacy') return { page: 'privacy', depth: 1 }
  if (p === '/join' || p === '/signin') return { page: p.slice(1), depth: 1 }
  return { page: 'notfound', depth: 1 }
}
const canon = p => (p || '/').replace(/\/+$/, '') || '/'

const ROOTS = new Set([...TABS, 'place', 'go', 'u', 'checkin', 'create', 'privacy', 'join', 'signin', 'owner', 'reset', 'pick', 'settings', 'edit', 'help', 'terms', 'about', 't', 'at', 'run', 'shop', 'ask', 'chat', 'try', 'order', 'orders', 'sell'])
/** The folder the app is hosted in: '' or '/scrollbite'. */
export const appBase = () => { try { return findBase(location) } catch { return '' } }
const HASH = /(?:^#|&)reset=([a-f0-9]{64})(?=&|$)/i, OLD = /^\/reset\/([a-f0-9]{64})$/i
// A password link: keep the token, take it out of the address before anything else runs. true = open the reset page.
function takeReset() {
  const m = HASH.exec(location.hash); if (!m) return false
  token = m[1].toLowerCase(); const rest = location.hash.replace(HASH, '').replace(/^#?&?/, '')
  history.replaceState(history.state, '', location.pathname + location.search + (rest ? '#' + rest : '')); return true
}
function findBase({ hostname, pathname }) {
  const b = import.meta.env?.BASE_URL || './'
  if (!b.startsWith('.')) return b.replace(/\/$/, '') // an absolute vite `base` such as /scrollbite/
  const first = pathname.split('/')[1] || ''
  return /\.github\.io$/.test(hostname) && first && !ROOTS.has(first) && !/\.html?$/.test(first) ? '/' + first : ''
}
// Safari can throw the page away and load it again: the browser still has the entries, so what they were is kept for this tab.
const KEPT = 'sb-stack', keep = () => { if (mode === 'url') try { sessionStorage.setItem(KEPT, JSON.stringify({ stack, idx })) } catch { /* storage is off */ } }
/** The entries up to the one that is open now, or null when they do not fit this address. */
function kept(st, path) {
  try { const l = JSON.parse(sessionStorage.getItem(KEPT))?.stack; return st?.sb === path && Number.isInteger(st.i) && l?.[st.i] === path && l.slice(0, st.i + 1).every(p => typeof p === 'string') ? l.slice(0, st.i + 1) : null } catch { return null }
}
let mode = 'memory', base = '', stack = ['/'], idx = 0, listener = null, pending = null, started = false, layer = false
const APPLE = typeof navigator !== 'undefined' && /^Apple/.test(navigator.vendor || '') // Safari: hasUAVisualTransition only since 18, and older ones swipe too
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
  let path = '/', old_ = null, dead = false, secret = '' // the one-time key of a vote, shop or table link: it belongs to that page only, never to / or the next tab
  try {
    const { protocol, pathname } = location
    if (!/^https?:$/.test(protocol) || /\.html?$/.test(pathname)) throw new Error('no url mode')
    // Prefix = hosting folder, "" at a domain root. The single-file build uses a relative base ('./'), which means
    // "no fixed prefix": then GitHub Pages project sites (user.github.io/scrollbite/) are detected at run time.
    const hash = takeReset()
    base = findBase(location)
    // 404.html sends deep links here as ?sb=/place/slice (GitHub Pages has no SPA fallback): restore the real path.
    const redirected = new URLSearchParams(location.search).get('sb')
    let pn = pathname
    if (redirected && redirected.startsWith('/')) { pn = base + redirected.split(/[?#]/)[0]; const rest = redirected.slice(redirected.split(/[?#]/)[0].length); history.replaceState(null, '', pn + rest + location.hash) }
    path = canon(pn.startsWith(base) ? pn.slice(base.length) || '/' : '/')
    const old = OLD.exec(path); if (old) token = old[1].toLowerCase()
    if (hash || old) path = '/reset'
    secret = /^\/(t|run|at)$/.test(path) ? location.hash : ''
    const st = history.state; old_ = redirected || hash || old || secret ? null : kept(st, path)
    if (old_) dead = !!st.layer && st.i > 0 // a sheet was open: its entry goes away below
    else history.replaceState({ sb: '/', i: 0 }, '', secret ? `${base}/${location.search}` : url('/'))
    mode = 'url'
  } catch {
    try { history.replaceState({ sb: '/', i: 0 }, ''); mode = 'state' } catch { mode = 'memory' }
  }
  const r = parse(path)
  const chain = r.depth === 0 ? (path === '/' ? ['/'] : ['/', path]) : ['/', path]
  stack = old_ || ['/']; idx = stack.length - 1
  if (!old_) try { chain.slice(1).forEach(p => { stack.push(p); idx++; write(p, idx, false) }); if (secret && mode === 'url') history.replaceState(history.state, '', `${base}${path}${location.search}${secret}`) } catch { mode = 'memory' }
  if (mode !== 'memory') {
    addEventListener('popstate', e => {
      const st = e.state
      if (!st || typeof st.sb !== 'string') return
      if (pending?.type === 'layer') { if (!waiting.length) idx = st.i; settle(); return } // our own popLayer()
      // Safari's own swipe (and Android's) already moved the picture, and its Back button changes at once: then the app must not play its own move on top.
      const seen = !pending && (e.hasUAVisualTransition === true || APPLE)
      if (layer && st.i < idx && st.sb === stack[idx]) { layer = false; idx = st.i; layerBacks[layerBacks.length - 1]?.(seen); return } // Back with a sheet open
      layer = !!st.layer
      const type = pending?.type || (st.i < idx ? 'pop' : 'push'), dir = pending?.dir || 0
      pending = null; idx = st.i; stack[idx] = st.sb
      listener?.(st.sb, type, dir, seen)
    })
    addEventListener('popstate', keep)
    // A hash change (e.g. #now=14:00) adds a history entry with no state: stamp it with the current route.
    addEventListener('hashchange', () => { try {
      if (HASH.test(location.hash)) { takeReset(); layer = false; stack = stack.slice(0, idx + 1); stack.push('/reset'); idx++; write('/reset', idx, true); listener?.('/reset', 'push', 0); return } // a password link opened while the app is open
      if (!history.state?.sb) history.replaceState({ sb: stack[idx], i: idx }, '') } catch { /* blocked */ } })
  }
  keep(); if (dead) { layer = true; popLayer() }
  return stack[idx]
}

// Closing a sheet steps back in the history, and that step arrives a moment LATER. Whatever is asked for in between (a page, another sheet, Back)
// waits for it, else the late step lands on the new page: the address says one thing, the screen another, and the app stays asleep (Dec 23 2026).
let waiting = [], net = 0
const settle = () => { clearTimeout(net); pending = null; while (waiting.length && pending?.type !== 'layer') waiting.shift()() } // one of them may close a sheet again: the rest waits for that one
const later = f => { if (pending?.type !== 'layer') return false; waiting.push(f); return true }
const put = (p, i, over, sheet) => { const f = () => { try { write(p, i, over, sheet) } catch { mode = 'memory' } }; if (!later(f)) f() }

export const listen = fn => { listener = fn; return () => { if (listener === fn) listener = null } }
// fn runs when the phone's Back button is pressed while a layer (sheet) is open. The top sheet sets it.
export const onLayerBack = fn => { layerBacks.push(fn); return () => { const i = layerBacks.lastIndexOf(fn); if (i >= 0) layerBacks.splice(i, 1) } }
/** The pages on top of the tab you are on, oldest first (an open sheet's extra entry is skipped). */
export const trail = () => { const l = stack.slice(0, idx + 1).filter((p, i, a) => p !== a[i - 1]); let i = l.length; while (i > 0 && parse(l[i - 1]).depth > 0) i--; return l.slice(i) }
export const current = () => stack[idx]
/** The tab under the open page. */
export const baseTab = () => { for (let i = idx; i >= 0; i--) { const r = parse(stack[i]); if (r.depth === 0) return r.tab } return 'watch' }
export const previous = () => (idx > 0 ? stack[idx - 1] : null)
export const routeMode = () => mode
export const hasLayer = () => layer
export function push(p) {
  if (layer) { layer = false; stack[idx] = p; put(p, idx, true); keep(); return } // a sheet's entry becomes the page
  stack = stack.slice(0, idx + 1); stack.push(p); idx++
  put(p, idx, false); keep()
}
export function replace(p) {
  layer = false
  stack[idx] = p
  put(p, idx, true); keep()
}
// Go back one entry. Returns false when there is nothing to go back to (caller then replaces).
export function back(type = 'pop', dir = 0) {
  if (later(() => back(type, dir) || listener?.(stack[idx], type, dir))) return true
  let steps = 1
  if (layer) { layer = false; idx--; steps = 2 } // skip the sheet's entry too
  if (idx <= 0) { if (steps === 2 && mode !== 'memory') { pending = { type: 'layer' }; clearTimeout(net); net = setTimeout(settle, 500); try { history.back() } catch { settle() } } return false }
  if (mode === 'memory') { idx--; listener?.(stack[idx], type, dir); return true }
  pending = { type, dir }
  try { history.go(-steps) } catch { pending = null; mode = 'memory'; idx--; listener?.(stack[idx], type, dir) }
  return true
}
// Sheets: one history entry while any sheet is open.
export function pushLayer() {
  if (layer || mode === 'memory') return
  layer = true; stack = stack.slice(0, idx + 1); stack.push(stack[idx]); idx++
  put(stack[idx], idx, false, true); keep()
}
export function popLayer() {
  if (!layer) return
  layer = false
  if (mode === 'memory') return
  if (later(popLayer.bind(null, true))) { layer = true; return }
  pending = { type: 'layer' }; idx--; keep(); clearTimeout(net); net = setTimeout(settle, 500) // the net: a step back that never answers
  try { history.back() } catch { settle() }
}
/** The secret of a link: /t#abc123 -> 'abc123'. '' when there is none. Read it once, keep it in state. */
export const hashKey = () => (typeof location === 'undefined' ? '' : /^#([A-Za-z0-9_-]{6,90})(?=&|$)/.exec(location.hash)?.[1] || '')
