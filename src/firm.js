// firm.js: Back and Close answer while the page is still rolling. An iPhone uses the first tap on a rolling page to stop it and sends no click
// (seen on a place, Dec 23 2026). These two lie still above the page, so a tap on them means them.
export const FIRM = 'button[aria-label="Back"],button[aria-label="Close"]'
/** Was it a tap on b, and did the phone stay silent about it? t = { x, y, at }, end = { x, y, at }, clicked = when the last real click came. */
export const silent = (t, end, clicked) => end.at - t.at < 500 && Math.hypot(end.x - t.x, end.y - t.y) < 12 && clicked < t.at
if (typeof addEventListener === 'function') {
  let t = null, clicked = -1e9, did = null
  const now = () => performance.now(), on = (k, f, o) => addEventListener(k, f, { capture: true, passive: true, ...o })
  on('click', e => {
    if (!e.isTrusted) return
    clicked = now(); if (did && clicked - did.at < 700 && Math.hypot(e.clientX - did.x, e.clientY - did.y) < 24) { did = null; e.preventDefault(); e.stopImmediatePropagation() } // it came after all: it was answered already
  }, { passive: false })
  on('touchstart', e => { did = null; const p = e.touches[0], b = e.touches.length === 1 && e.target.closest?.(FIRM); t = b ? { b, x: p.clientX, y: p.clientY, at: now() } : null })
  on('touchend', e => {
    const s = t, p = e.changedTouches[0]; t = null; if (!s || !p) return; const end = { x: p.clientX, y: p.clientY, at: now() }
    setTimeout(() => { if (silent(s, end, clicked) && s.b.isConnected && !s.b.disabled && !s.b.closest('[inert]') && s.b.contains(document.elementFromPoint(end.x, end.y))) { did = { ...end, at: now() }; s.b.click() } }, 120)
  })
  on('touchcancel', () => { t = null })
}
