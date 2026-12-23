// kept.js — the card you were on, so that a page that starts again (Safari needed the memory, a new version, back from Maps) opens there and not at the top.
// Half an hour, then it is a new visit. In the tab (sessionStorage); the Home Screen app also on the phone, because closing it ends the tab.
const K = 'sb-watch', OLD = 18e5
const home = () => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches } catch { return false } }
const stores = () => { try { return home() ? [sessionStorage, localStorage] : [sessionStorage] } catch { return [] } }
/** { at, k: the card, ks: all cards in their order, clip, first, chose } or null */
export function kept(now = Date.now()) {
  for (const s of stores()) try { const x = JSON.parse(s.getItem(K)); if (x?.k && Array.isArray(x.ks) && Math.abs(now - x.at) < OLD) return x } catch { /* not readable: as if new */ }
  return null
}
export const keep = x => { for (const s of stores()) try { s.setItem(K, JSON.stringify({ ...x, at: Date.now() })) } catch { /* full or off */ } }

// ---- the other pages: how far down they were (Discover, a place, a chat). Same half an hour, same tab. In and out of a page needs none of this: pages stay where they are.
const T = 'sb-down', roll = p => (p.classList.contains('layer') ? p : p.querySelector('.screen')), pages = () => [...document.querySelectorAll('[data-page]:not([data-page="/"])')]
function down() { const o = {}; for (const p of pages()) { const y = roll(p)?.scrollTop; if (y > 0) o[p.dataset.page] = Math.round(y) } try { sessionStorage.setItem(T, JSON.stringify({ at: Date.now(), o })) } catch { /* full or off */ } }
/** The page is built up piece by piece: go down as soon as it is long enough, for four seconds at most, and never against a finger. */
function goDown() {
  let x = null; try { x = JSON.parse(sessionStorage.getItem(T)) } catch { /* as if new */ } if (!x?.o || Math.abs(Date.now() - x.at) >= OLD) return
  const left = { ...x.o }, end = Date.now() + 4000, stop = () => { clearInterval(t); ['pointerdown', 'wheel', 'keydown'].forEach(k => removeEventListener(k, stop, true)) }
  const t = setInterval(() => { for (const p of pages()) { const y = left[p.dataset.page], el = y && roll(p); if (el && el.scrollHeight - el.clientHeight >= y) { el.scrollTop = y; delete left[p.dataset.page] } } if (!Object.keys(left).length || Date.now() > end) stop() }, 80)
  ;['pointerdown', 'wheel', 'keydown'].forEach(k => addEventListener(k, stop, true))
}
if (typeof document !== 'undefined') { goDown(); addEventListener('pagehide', down); document.addEventListener('visibilitychange', () => document.hidden && down()) }
