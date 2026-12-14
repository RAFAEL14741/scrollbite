// Tiny router. Paths: /feed /saved /discover /activity /profile, /r/:slug, /r/:slug/swipe, /create, /owner.
// Three modes, picked once at start:
//   url    = real pushState URLs (http/https hosting). Hosts need an SPA fallback (public/_redirects does it on Netlify).
//   state  = pushState with the URL left alone (file://, a single .html file, some iframes). Back button still works.
//   memory = history is blocked (sandboxed iframe): an in-memory stack, the in-app back buttons still work.
export const TABS = ['feed', 'saved', 'discover', 'activity', 'profile']
const ROUTE_RE = /\/(feed|saved|discover|activity|profile|create|owner|r\/[a-z0-9-]+(?:\/swipe)?)\/?$/

export function parse(p) {
  const m = /^\/r\/([a-z0-9-]+)(\/swipe)?$/.exec(p || '')
  if (m) return { rest: m[1], swipe: !!m[2], depth: m[2] ? 2 : 1 }
  if (p === '/create') return { create: true, depth: 1 }
  if (p === '/owner') return { owner: true, depth: 1 } // OWNER MODE: phone back button closes it
  const t = (p || '').replace(/^\/|\/$/g, '')
  return { tab: TABS.includes(t) ? t : 'feed', depth: 0 }
}

let mode = 'memory', base = '', stack = ['/feed'], idx = 0, listener = null, pending = null, started = false
const url = p => base + p + location.search + location.hash
const write = (p, i, replace) => {
  if (mode === 'memory') return
  const st = { sb: p, i }
  if (mode === 'url') history[replace ? 'replaceState' : 'pushState'](st, '', url(p))
  else history[replace ? 'replaceState' : 'pushState'](st, '')
}

// Read the starting route and set up history. Deep links get a real entry under them so Back lands in the app.
export function start(ok = () => true) {
  if (started) return stack[idx]
  started = true
  let path = '/feed'
  try {
    const { protocol, pathname } = location
    if (!/^https?:$/.test(protocol) || /\.html?$/.test(pathname)) throw new Error('no url mode')
    const m = ROUTE_RE.exec(pathname)
    if (m) path = pathname.slice(m.index).replace(/\/$/, '')
    base = (m ? pathname.slice(0, m.index) : pathname).replace(/\/$/, '')
    history.replaceState({ sb: '/feed', i: 0 }, '', url('/feed'))
    mode = 'url'
  } catch {
    try { history.replaceState({ sb: '/feed', i: 0 }, ''); mode = 'state' } catch { mode = 'memory' }
  }
  const r = parse(path)
  if (r.rest && !ok(r.rest)) path = '/feed'
  const chain = r.rest && ok(r.rest) ? ['/feed', `/r/${r.rest}`, ...(r.swipe ? [path] : [])] : path === '/feed' ? ['/feed'] : ['/feed', path]
  stack = ['/feed']; idx = 0
  try { chain.slice(1).forEach(p => { stack.push(p); idx++; write(p, idx, false) }) } catch { mode = 'memory' }
  if (mode !== 'memory') {
    addEventListener('popstate', e => {
      const st = e.state
      if (!st || typeof st.sb !== 'string') return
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
export const current = () => stack[idx]
export const previous = () => (idx > 0 ? stack[idx - 1] : null)
export const routeMode = () => mode
export function push(p) {
  stack = stack.slice(0, idx + 1); stack.push(p); idx++
  try { write(p, idx, false) } catch { mode = 'memory' }
}
export function replace(p) {
  stack[idx] = p
  try { write(p, idx, true) } catch { mode = 'memory' }
}
// Go back one entry. Returns false when there is nothing to go back to (caller then replaces).
export function back(type = 'pop', dir = 0) {
  if (idx <= 0) return false
  if (mode === 'memory') { idx--; listener?.(stack[idx], type, dir); return true }
  pending = { type, dir }
  try { history.back() } catch { pending = null; mode = 'memory'; idx--; listener?.(stack[idx], type, dir) }
  return true
}
