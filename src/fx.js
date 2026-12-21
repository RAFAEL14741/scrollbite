import { flushSync } from 'react-dom'

// Small feel helpers: reduced-motion check, haptics and page transitions.
export const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Haptics. Android: navigator.vibrate. iPhone (iOS 18+): a hidden <input switch> clicked inside a tap gives a light tick.
// Reduce Motion does NOT turn haptics off (Apple keeps them). Never blocks: every path is try/catch.
let hapLabel = null, lastBuzz = 0
const iosTick = () => {
  if (!hapLabel) {
    hapLabel = document.createElement('label'); hapLabel.setAttribute('aria-hidden', 'true')
    hapLabel.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0;pointer-events:none;width:1px;height:1px;overflow:hidden'
    const i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1
    hapLabel.appendChild(i); document.body.appendChild(hapLabel)
  }
  hapLabel.click()
}
export const buzz = (ms = 8) => {
  try {
    const n = performance.now(); if (n - lastBuzz < 25) return; lastBuzz = n
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return // browsers refuse to buzz before the first tap
    if (navigator.vibrate) navigator.vibrate(ms)
    else if (typeof document !== 'undefined' && /iP(hone|ad|od)/.test(navigator.userAgent)) { iosTick(); if (Array.isArray(ms) && ms.length > 2) setTimeout(() => { try { iosTick() } catch { /* */ } }, 70) }
  } catch { /* blocked */ }
}
// Names for the three kinds of feedback (one per meaningful state change, never per tap).
export const tick = () => buzz(4)          // selection: tabs, segments, chips
export const impact = () => buzz(10)       // a threshold crossed, a sheet snapping
export const success = () => buzz([10, 40, 16]) // something finished

// Next navigation runs instantly (the gesture already moved the page where it was going).
let skip = false
export const skipVT = () => { skip = true }

// ---- Page transitions without the View Transitions API ----
// VT snapshots the whole screen (several full-screen textures at 3x on iPhone), re-styles the document every frame,
// and eats taps until it ends. Here the real layers move instead: WAAPI transform/opacity only (compositor), the
// page that leaves is a throwaway DOM clone, and the shared photo is a small ghost. Taps keep working mid-transition.
// type: tab | push | pop | replace (crossfade of the new top page). dir: +1/-1 for tabs. hero: { name, from: el, to: el | () => el }. leaving: page that goes away on pop.
let live = [], seq = 0
const DUR = 460
const smooth = () => document.documentElement.style.getPropertyValue('--spring-smooth') || 'cubic-bezier(.2,1,.3,1)'
const log = e => { try { const l = (window.__nav = window.__nav || []); l.push(e); if (l.length > 30) l.shift() } catch { /* */ } }
const settle = () => { const l = live; live = []; l.forEach(a => { try { a.finish() } catch { /* */ } }) }
const pagesNow = () => [...document.querySelectorAll('[data-page]:not([data-tab])')]
const baseLayers = () => [document.querySelector('[data-tab]'), document.querySelector('[data-navbar]')].filter(Boolean)

// Parts of the copy that are off screen keep their size but skip layout/paint (content-visibility), so copying a
// long page costs about one screen of layout instead of the whole menu.
function pruneOffscreen(orig, copy, depth) {
  const H = innerHeight, kids = orig.children, ck = copy.children
  for (let i = 0; i < kids.length && i < ck.length; i++) {
    const r = kids[i].getBoundingClientRect()
    if (r.bottom < 0 || r.top > H) Object.assign(ck[i].style, { contentVisibility: 'hidden', height: r.height + 'px', overflow: 'hidden' })
    else if (depth > 0 && kids[i].children.length) pruneOffscreen(kids[i], ck[i], depth - 1)
  }
}
function cloneOut(el) {
  const c = el.cloneNode(true)
  try { pruneOffscreen(el, c, 3) } catch { /* only an optimisation */ }
  c.removeAttribute('data-page'); c.querySelectorAll('[data-testid],[id]').forEach(n => { n.removeAttribute('data-testid'); n.removeAttribute('id') })
  c.querySelectorAll('[data-hero]').forEach(n => { n.dataset.heroGhost = n.dataset.hero; n.removeAttribute('data-hero') })
  c.removeAttribute('data-testid'); c.setAttribute('aria-hidden', 'true'); c.inert = true
  c.style.pointerEvents = 'none'; c.style.zIndex = '45'
  return c
}
// A copy of an element's look sitting at (0,0) in the ghost, natural size w x h.
function ghostLayer(el, w, h) {
  const c = el.cloneNode(true)
  c.querySelectorAll('.kenburns').forEach(n => n.classList.remove('kenburns'))
  c.querySelectorAll('[data-testid],[id]').forEach(n => { n.removeAttribute('data-testid'); n.removeAttribute('id') })
  Object.assign(c.style, { position: 'absolute', left: '0', top: '0', right: 'auto', bottom: 'auto', width: w + 'px', height: h + 'px', margin: '0', transformOrigin: '0 0', visibility: 'visible' })
  return c
}
// Shared photo morph. Outer box = window that moves/resizes (non-uniform scale); each inner copy is counter-scaled
// so it keeps its own aspect ratio and covers the window. Sampled keyframes (spring progress) keep the counter-scale exact.
function morph(fromEl, A, toEl, B, pop) {
  if (!A || !B.width || !A.width) return []
  const outer = document.createElement('div')
  Object.assign(outer.style, { position: 'fixed', left: B.left + 'px', top: B.top + 'px', width: B.width + 'px', height: B.height + 'px', overflow: 'hidden', zIndex: '46', pointerEvents: 'none', transformOrigin: '0 0', contain: 'strict' })
  outer.setAttribute('aria-hidden', 'true')
  const la = ghostLayer(fromEl, A.width, A.height), lb = ghostLayer(toEl, B.width, B.height)
  outer.append(la, lb); document.body.appendChild(outer)
  const show = toEl.animate([{ opacity: 0 }, { opacity: 0, offset: 0.62 }, { opacity: 1, offset: 0.64 }, { opacity: 1 }], { duration: DUR, id: 'hero-show' })
  const N = 24, w = (2 * Math.PI) / 0.4, o = [], ka = [], kb = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (DUR / 1000), p = i === N ? 1 : 1 - Math.exp(-w * t) * (1 + w * t) // critically damped spring
    const x = A.left + (B.left - A.left) * p, y = A.top + (B.top - A.top) * p, ww = A.width + (B.width - A.width) * p, hh = A.height + (B.height - A.height) * p
    const ox = ww / B.width, oy = hh / B.height
    // The ghost melts away over the real screen at the end, so text and buttons under it never snap in.
    o.push({ transform: `translate(${x - B.left}px,${y - B.top}px) scale(${ox},${oy})`, opacity: i / N < 0.66 ? 1 : 1 - (i / N - 0.66) / 0.34 })
    const inner = (nw, nh) => { const k = Math.max(ww / nw, hh / nh); return `translate(${(ww - k * nw) / 2 / ox}px,${(hh - k * nh) / 2 / oy}px) scale(${k / ox},${k / oy})` }
    const f = i / N
    // The old photo stays solid underneath while the new one fades in on top: two half-clear photos would show the page through.
    ka.push({ transform: inner(A.width, A.height) })
    kb.push({ transform: inner(B.width, B.height), opacity: pop ? Math.min(1, Math.max(0, (f - 0.35) / 0.3)) : Math.min(1, f / 0.35) })
  }
  const opt = { duration: DUR, easing: 'linear', fill: 'forwards' } // forwards: never one frame of the ghost snapping back before it is removed
  const a1 = outer.animate(o, { ...opt, id: 'hero-morph' }), a2 = la.animate(ka, { ...opt, id: pop ? 'hero-fade-out-late' : 'hero-fade-out' }), a3 = lb.animate(kb, { ...opt, id: pop ? 'hero-fade-in-late' : 'hero-fade-in-early' })
  a1.finished.catch(() => {}).finally(() => { outer.remove() })
  // Text that sits over the photo it lands on (a feed card) waits for it, so it appears once instead of show, hide, show.
  const over = pop && toEl.parentElement?.querySelector('[data-over]')
  const late = over ? [over.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1 }], { duration: DUR, id: 'hero-text' })] : []
  return [a1, a2, a3, show, ...late]
}

export function vt(update, { type = 'tab', dir = 0, hero = null, leaving = null } = {}) {
  const html = document.documentElement
  html.dataset.dir = dir > 0 ? '1' : dir < 0 ? '-1' : '0'
  settle()
  if (skip || document.visibilityState === 'hidden' || typeof Element === 'undefined' || !Element.prototype.animate) { skip = false; flushSync(update); return }
  const id = ++seq, red = reduced(), W = document.querySelector('[data-tab]')?.offsetWidth || innerWidth
  // Before the change: copy the page that leaves (pop) and measure the shared photo's start.
  let ghost = null
  if ((type === 'pop' || type === 'replace') && leaving?.isConnected) {
    ghost = cloneOut(leaving); const st = leaving.scrollTop
    leaving.parentNode.insertBefore(ghost, leaving.nextSibling); ghost.scrollTop = st
  }
  const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > 20 && r.top < innerHeight - 20 }
  const heroFrom = !red && hero?.from?.isConnected && seen(hero.from) ? hero.from : null, A = heroFrom?.getBoundingClientRect()
  if (heroFrom && ghost) { const h = ghost.querySelector('[data-hero-ghost]'); if (h) h.style.visibility = 'hidden' }
  flushSync(update)
  html.dataset.nav = type; html.dataset.vt = '1'
  // Measure the shared photo's end BEFORE any page animation starts (getBoundingClientRect includes transforms).
  const heroTo = heroFrom && A ? (typeof hero.to === 'function' ? hero.to() : hero.to) : null, B = heroTo?.isConnected ? heroTo.getBoundingClientRect() : null
  // replace (scanner -> Checked in): fade through Window Black, so the page underneath never flashes.
  let cover = null
  if (type === 'replace' && ghost) {
    const tp = pagesNow().pop()
    if (tp) { cover = document.createElement('div'); cover.setAttribute('aria-hidden', 'true'); Object.assign(cover.style, { position: 'absolute', inset: '0', zIndex: '29', background: '#121110', pointerEvents: 'none' }); tp.parentNode.insertBefore(cover, tp) }
  }
  const anims = [], ease = smooth()
  const run = (el, kf, opt, name) => { if (!el) return; const a = el.animate(kf, { duration: DUR, easing: ease, ...opt, id: name }); anims.push(a) }
  const pages = pagesNow(), top = pages[pages.length - 1], under = pages.length > 1 ? [pages[pages.length - 2]] : baseLayers()
  const back = [{ transform: 'none', opacity: 1 }, { transform: `translate3d(${-0.3 * W}px,0,0)`, opacity: 0.85 }]
  if (type === 'tab' && !red) {
    // Tabs swap at once (no dip to black): the new screen only settles a few px from the side it lives on.
    run(document.querySelector('[data-tab]'), [{ transform: `translate3d(${dir * 18}px,0,0)`, opacity: 0.6 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 260 }, 'tab-in')
  } else if (B && (type === 'push' || type === 'pop')) {
    // With a shared photo the photo IS the transition: the page rises and fades in around it, it does not also slide sideways.
    const page = type === 'push' ? top : ghost, dim = type === 'push' ? under : pages.length ? [top] : baseLayers()
    const a = [{ opacity: 0, transform: 'translate3d(0,26px,0)' }, { opacity: 1, offset: 0.45 }, { opacity: 1, transform: 'none' }]
    const b = [{ opacity: 1, transform: 'none' }, { opacity: 0, offset: 0.4 }, { opacity: 0, transform: 'translate3d(0,26px,0)' }]
    if (page) run(page, type === 'push' ? a : b, type === 'pop' ? { fill: 'forwards' } : {}, type === 'push' ? 'page-rise' : 'page-fall')
    dim.forEach(el => run(el, type === 'push' ? [{ opacity: 1 }, { opacity: 0.15, offset: 0.3 }, { opacity: 0.15 }] : [{ opacity: 0.15 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }], {}, 'page-dim'))
  } else if (type === 'tab' || type === 'replace' || red) {
    const el = type === 'tab' ? document.querySelector('[data-tab]') : type === 'push' || type === 'replace' ? top : null
    if (el) run(el, [{ opacity: 0 }, { opacity: 1 }], { duration: cover ? 180 : 150, delay: cover ? 90 : 0, fill: 'backwards', easing: 'ease-out' }, 'fade-in')
    if (ghost) run(ghost, [{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out' }, 'fade-out')
  } else if (type === 'push') {
    run(top, [{ transform: 'translate3d(100%,0,0)' }, { transform: 'none' }], {}, 'page-in')
    under.forEach(el => run(el, back, {}, 'page-back'))
  } else if (type === 'pop') {
    if (ghost) run(ghost, [{ transform: 'none' }, { transform: 'translate3d(100%,0,0)' }], {}, 'page-out')
    const now = pages.length ? [top] : baseLayers()
    now.forEach(el => run(el, [...back].reverse(), {}, 'page-fwd'))
  }
  if (B) morph(heroFrom, A, heroTo, B, type === 'pop').forEach(a => anims.push(a))
  live = anims
  log({ nav: type, dir: html.dataset.dir, anims: anims.map(a => a.id + (a.id.startsWith('hero') && hero ? '|' + hero.name : '')) })
  const end = () => { ghost?.remove(); cover?.remove(); if (id === seq) { delete html.dataset.nav; delete html.dataset.vt } }
  if (!anims.length) { end(); return }
  Promise.all(anims.map(a => a.finished.catch(() => {}))).then(end)
}

// Apple-style spring (duration, bounce) sampled into a CSS linear() easing, so springs run as plain CSS transitions.
// The curve is sampled out to 1.15x the duration, so the CSS duration that goes with it is duration*1.15 (--dur-*).
export function springCSS(duration, bounce) {
  const w = (2 * Math.PI) / duration, z = Math.min(0.999, Math.max(0.05, 1 - bounce)), wd = w * Math.sqrt(1 - z * z)
  const pts = [], N = 40
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * duration * 1.15
    const v = 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
    pts.push(+(i === N ? 1 : v).toFixed(4))
  }
  return `linear(${pts.join(', ')})`
}
// Presets become CSS vars --spring-<name> + --dur-<name>. Bounce only on pop/reward (rare moments).
// Tokens from MOTION-SPEC 1.3 (duration, bounce): snap = spring.snappy, sheet, push, hero, pop, reward.
const PRESETS = { snap: [0.35, 0.1], sheet: [0.45, 0.05], push: [0.42, 0], hero: [0.5, 0.12], pop: [0.35, 0.4], reward: [0.6, 0.32] }
export function installSprings() {
  try {
    const r = document.documentElement.style
    for (const [k, [d, b]] of Object.entries(PRESETS)) { r.setProperty('--spring-' + k, springCSS(d, b)); r.setProperty('--dur-' + k, (d * 1.15).toFixed(3) + 's') }
    r.setProperty('--spring-smooth', springCSS(0.42, 0)); r.setProperty('--dur-smooth', '0.483s')
  } catch { /* old browser keeps the cubic-bezier fallbacks from the stylesheet */ }
}
// JS spring for gestures: starts from the finger's velocity (px/ms) so a release keeps its momentum, and can be
// cancelled by the next touch. cb(x, done) runs every frame. Returns { cancel, x() }.
export function springTo(from, to, { v0 = 0, duration = 0.5, bounce = 0 } = {}, cb) {
  if (reduced()) { cb(to, true); return { cancel() {}, x: () => to } }
  const w = (2 * Math.PI) / duration, z = Math.min(0.999, Math.max(0.05, 1 - bounce)), wd = w * Math.sqrt(1 - z * z)
  const A = from - to, B = (v0 * 1000 + z * w * A) / wd, T = duration * 1.15
  let raf, t0 = null, cur = from, dead = false
  const at = t => to + Math.exp(-z * w * t) * (A * Math.cos(wd * t) + B * Math.sin(wd * t))
  const tick = now => {
    if (dead) return
    if (t0 == null) t0 = now
    const t = (now - t0) / 1000
    if (t >= T) { cur = to; cb(to, true); return }
    cur = at(t); cb(cur, false); raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return { cancel() { dead = true; cancelAnimationFrame(raf) }, x: () => cur }
}
// Rubber band: resistance grows the further you pull past a limit (Apple's curve, c = .55).
export const rubber = (x, d) => (1 - 1 / ((x * 0.55) / d + 1)) * d
// Average velocity (px/ms) over the last ~80ms of [t, pos] samples.
export function velocity(samples) {
  const n = performance.now(), s = samples.filter(p => n - p[0] < 100)
  if (s.length < 2) return 0
  const a = s[0], b = s[s.length - 1]; return (b[1] - a[1]) / Math.max(1, b[0] - a[0])
}
// Big heart at a point inside box (double-tap to like). ~700ms, scale + opacity only.
export function heartAt(box, x, y) {
  try {
    const r = box.getBoundingClientRect(), s = 104, d = document.createElement('div')
    d.setAttribute('aria-hidden', 'true'); d.dataset.testid = 'double-like'
    d.style.cssText = `position:absolute;z-index:15;left:${x - r.left - s / 2}px;top:${y - r.top - s / 2}px;width:${s}px;height:${s}px;pointer-events:none;will-change:transform,opacity`
    d.innerHTML = '<svg viewBox="0 0 24 24" width="100%" height="100%" fill="#D2A93A"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>'
    box.appendChild(d)
    const tilt = (Math.random() * 24 - 12).toFixed(1)
    if (reduced()) { d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 }).onfinish = () => d.remove(); return }
    d.animate([
      { transform: `rotate(${tilt}deg) scale(.2)`, opacity: 0 },
      { transform: `rotate(${tilt}deg) scale(1.15)`, opacity: 1, offset: .22 },
      { transform: `rotate(${tilt}deg) scale(.95)`, opacity: 1, offset: .38 },
      { transform: `rotate(${tilt}deg) scale(1)`, opacity: 1, offset: .62 },
      { transform: `rotate(${tilt}deg) translateY(-70px) scale(1.25)`, opacity: 0 },
    ], { duration: 720, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => d.remove()
  } catch { /* no-op */ }
}
// 3-5 copies of an emoji float up from el (reaction picked). Fixed-position nodes, removed when done.
export function floatUp(emoji, el, n = 4) {
  try {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); d.textContent = emoji; d.setAttribute('aria-hidden', 'true'); d.dataset.float = '1'
      const size = 26 + Math.round(Math.random() * 14)
      d.style.cssText = `position:fixed;z-index:80;left:${cx - size / 2}px;top:${cy - size / 2}px;font-size:${size}px;line-height:1;pointer-events:none;will-change:transform,opacity`
      document.body.appendChild(d)
      const dx = (Math.random() - .5) * 90, rise = 260 + Math.random() * 220, rot = (Math.random() - .5) * 40
      if (reduced()) { d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600 }).onfinish = () => d.remove(); continue }
      d.animate([
        { transform: 'translate(0,0) scale(.4)', opacity: 0 },
        { transform: `translate(${dx * .3}px,-40px) scale(1.1)`, opacity: 1, offset: .15 },
        { transform: `translate(${dx}px,${-rise}px) scale(.9) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: 1100 + Math.random() * 400, delay: i * 90, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' }).onfinish = () => d.remove()
    }
  } catch { /* no-op */ }
}
