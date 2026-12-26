// blackbox.js — when a tap does nothing, the page jumps to its top by itself, freezes or starts again, the phone says so (private.errors, place "box").
// Only how it happened: which button, what lay on it, sizes, times. No names, no words anybody typed, no position. At most 12 notes per visit. Never changes what the app does.
import { sb } from './db.js'

const LIVE = 'button,a,[role=button],[role=radio],[role=switch],[role=tab],input,label', now = () => Math.round(performance.now())
let left = 12, lastClick = -1e9, lastFile = -1e9, lastScroll = -1e9, finger = -1e9, changed = 0, down = null
const name = e => { if (!e || !e.tagName) return 'nothing'; const c = String(e.getAttribute('class') || '').split(/\s+/)[0].slice(0, 18); return `${e.tagName.toLowerCase()}${e.dataset?.testid ? '#' + e.dataset.testid : c ? '.' + c : ''}` }
// Only words of our own from this list: any other label can hold the name of a person or a place.
const OURS = new Set(['Back', 'Close', 'Like', 'Unlike', 'Save', 'Share', 'Comments', 'Send', 'Retry', 'Watch', 'Discover', 'Map', 'Friends', 'You', 'Saved', 'Pick', 'Go', 'Join', 'Filters', 'Clear search', 'Show the map', 'Show my location', 'Post comment'])
const word = b => { if (b.matches('input')) return 'field'; const l = b.getAttribute('aria-label'); return b.dataset.testid || (OURS.has(l) ? l : '') }
const vv = () => { const v = window.visualViewport; return `${innerWidth}x${innerHeight}/${v ? `${Math.round(v.height)}+${Math.round(v.offsetTop)}` : '-'}/${document.documentElement.clientHeight}/${Math.round(scrollY)}` }
const where = (p = location.pathname) => '/' + (p.replace(/^\/scrollbite/, '').split('/')[1] || '') // the kind of page, never whose or which
const note = (what, more = '') => { if (left-- <= 0) return; try { sb.rpc('log_error', { p_where: 'box', p_message: `${what} | ${where()} | ${more} | ${vv()}`.slice(0, 295), p_version: 'box3' }).then(() => {}, () => {}) } catch { /* never in the way */ } }

/** What happens with this tap. Runs for every single short touch on something you can press. */
function follow(t) {
  const { b, x, y, at, moving } = t, was = { path: location.pathname, n: changed }
  setTimeout(() => {
    if (!b.isConnected || lastClick >= at) return // it was a click: the second look is below
    const top = document.elementFromPoint(x, y), r = b.getBoundingClientRect(), shut = b.closest('[inert]')
    note('no click', `${word(b)} ${name(b)} top:${b.contains(top) ? 'own' : name(top)}${shut ? ' inert:' + name(shut) : ''}${b.disabled ? ' off' : ''} scrolled:${moving} moved:${t.d} ${t.stopped ? 'stopped' : ''} box:${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)} at:${x},${y}`)
  }, 650)
  setTimeout(() => { if (lastClick >= at && lastFile < at && location.pathname === was.path && changed === was.n && !b.matches('input,label,a[href]')) note('click, nothing changed', `${word(b)} ${name(b)}${b.disabled ? ' off' : ''} scrolled:${moving}`) }, 1300)
}
export function record() {
  if (navigator.webdriver && !/[?&]box\b/.test(location.search)) return // our own test robots
  const on = (k, f) => addEventListener(k, f, { capture: true, passive: true })
  on('touchstart', e => {
    finger = now(); const p = e.touches[0]; if (e.touches.length > 1) { down = null; return }
    const el = document.elementFromPoint(p.clientX, p.clientY), b = (e.target.closest || (() => null)).call(e.target, LIVE) || el?.closest(LIVE)
    down = { b, x: Math.round(p.clientX), y: Math.round(p.clientY), at: finger, d: 0, moving: now() - lastScroll < 250 ? 1 : 0 }
    if (b && e.target.closest?.(LIVE) !== b) note('finger missed', `${word(b)} ${name(b)} got:${name(e.target)} at:${down.x},${down.y}`) // the touch landed on something else than what is drawn there
  })
  on('touchmove', e => { finger = now(); if (!down) return; const p = e.touches[0]; down.d = Math.max(down.d, Math.round(Math.hypot(p.clientX - down.x, p.clientY - down.y))); if (e.defaultPrevented) down.stopped = 1 })
  on('touchend', e => { finger = now(); const t = down; down = null; if (e.defaultPrevented && t) t.stopped = 1; if (t?.b && t.d < 14 && now() - t.at < 600) follow(t) })
  on('touchcancel', () => { finger = now(); const t = down; down = null; if (t?.b && t.d < 14) note('cancelled', `${word(t.b)} ${name(t.b)} after:${now() - t.at} scrolled:${t.moving}`) })
  on('click', e => { lastClick = now(); if (e.target?.type === 'file') lastFile = lastClick }) // the phone's own photo picker opens: nothing changes on the page
  new MutationObserver(() => { changed++ }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'aria-label', 'aria-busy', 'aria-pressed', 'aria-checked', 'aria-expanded', 'inert', 'data-on'] })
  // A list that was far down and stands at its top a moment later, with no finger that took it there.
  const at = new WeakMap()
  on('scroll', e => {
    const el = e.target === document ? document.scrollingElement : e.target; if (!el || el.scrollHeight < el.clientHeight * 1.5) return
    lastScroll = now(); const o = at.get(el) || { y: 0, t: 0 }, y = el.scrollTop
    if (o.y > el.clientHeight * .9 && y < 4 && lastScroll - o.t < 1500) { const n = Math.round(o.y / el.clientHeight), k = (el.children[n]?.querySelector('[data-k]')?.dataset.k || '').replace(/[-:].*/, ''), f = lastScroll - finger, c = Math.min(99999, lastScroll - lastClick), long = el.scrollHeight, own = lastScroll - (el.sbPut || -1e9) < 400, hold = [...el.children].findIndex(x => x.contains(document.activeElement)); setTimeout(() => note('jumped to the top', `${name(el)} from:${Math.round(o.y)} high:${el.clientHeight} long:${long}/${el.scrollHeight} finger:${f} click:${c} card:${n}${k ? '/' + k : ''} focus:${hold}${own ? ' by:app' : ''} now:${Math.round(el.scrollTop)}`), 500) }
    at.set(el, { y, t: lastScroll })
  })
  // Started again: the page was open a moment ago. gone = it was left the normal way, else Safari threw it away.
  const K = 'sb-box'; try {
    const o = JSON.parse(sessionStorage.getItem(K) || 'null'), n = performance.getEntriesByType('navigation')[0]?.type || '?'
    if (o && Date.now() - o.at < 18e5 && (!o.gone || n === 'reload')) note('started again', `after:${Math.round((Date.now() - o.at) / 1000)}s how:${n} ${o.gone ? 'left' : 'KILLED'} was:${o.path} open:${o.s}s`)
    const t0 = Date.now(), keep = gone => { try { sessionStorage.setItem(K, JSON.stringify({ at: Date.now(), s: Math.round((Date.now() - t0) / 1000), path: where(), gone })) } catch { /* full */ } }
    keep(0); setInterval(() => document.hidden || keep(0), 4000); addEventListener('pagehide', () => keep(1)); addEventListener('pageshow', () => keep(0))
  } catch { /* storage is off */ }
  let last = now(), hid = false, slow = 0, told = 0; const beat = () => { const t = now(), gap = t - last; if (gap > 900) { if (!document.hidden && !hid && !slow && told < 3 && t > 4000) { told++; note('froze', `${gap}ms`) } slow = 1 } else slow = 0; hid = document.hidden; last = t; requestAnimationFrame(beat) } // a browser that draws a covered window once a second is not frozen; requestAnimationFrame(beat)
}
