import { flushSync } from 'react-dom'

// Small feel helpers: reduced-motion check, haptics and page transitions.
export const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Haptics: Android only (navigator.vibrate). iPhones have none for web pages: the hidden-switch trick stopped working in iOS 26.5, and a call
// that does nothing is a lie in the code. What still ticks there is a finger on a real switch (Switch in pages.jsx).
let lastBuzz = 0
export const buzz = (ms = 8) => {
  try {
    const n = performance.now(); if (!navigator.vibrate || n - lastBuzz < 25) return; lastBuzz = n
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return // browsers refuse to buzz before the first tap
    navigator.vibrate(ms)
  } catch { /* blocked */ }
}
// Names for the three kinds of feedback (one per meaningful state change, never per tap).
export const tick = () => buzz(4)          // selection: tabs, segments, chips
export const impact = () => buzz(10)       // a threshold crossed, a sheet snapping
export const success = () => buzz([10, 40, 16]) // something finished

// Next navigation runs instantly (the gesture already moved the page where it was going).
// after: runs in the same moment as the change, so nothing is seen in between (Edge.jsx puts the pages back there).
let skip = false, after = null
export const skipVT = then => { skip = true; after = then || null }

// ---- Page transitions without the View Transitions API ----
// VT snapshots the whole screen (several full-screen textures at 3x on iPhone), re-styles the document every frame,
// and eats taps until it ends. Here the real layers move instead: WAAPI transform/opacity only (compositor), the
// page that leaves is the page itself, taken out by React and put back for its last 460 ms (a copy would load its pictures again and
// flash), and the shared photo is a small ghost. Taps keep working mid-transition: the next move starts from where things are.
// type: tab | push | pop | replace (crossfade of the new top page). dir: +1/-1 for tabs. hero: { name, from: el, to: el | () => el }. leaving: page that goes away on pop.
let live = [], seq = 0
const DUR = 460
const smooth = () => document.documentElement.style.getPropertyValue('--spring-smooth') || 'cubic-bezier(.2,1,.3,1)'
const log = e => { try { const l = (window.__nav = window.__nav || []); l.push(e); if (l.length > 30) l.shift() } catch { /* */ } }
// A new move while the last one runs. Each page's place is read first (from), so it goes on from there instead of jumping. A page on its way out finishes by itself.
const settle = () => { const l = live, from = new Map(); live = []
  for (const a of l) { const el = a.effect?.target; if (a.playState !== 'running' || !el?.isConnected || el.hasAttribute('data-ghost') || !/^page-|^tab-/.test(a.id)) continue; const s = getComputedStyle(el); from.set(el, { transform: s.transform, opacity: s.opacity }) }
  l.forEach(a => { if (!a.effect?.target?.hasAttribute('data-ghost')) try { a.finish() } catch { /* */ } }); return from }
/** When the page that is coming in stands still (at once if nothing moves). For heavy things: a map, a long list. */
export const settled = () => new Promise(r => { const go = () => Promise.all(live.map(a => a.finished.catch(() => {}))).then(r); setTimeout(r, 900); requestAnimationFrame(go) })
const pagesNow = () => [...document.querySelectorAll('[data-page]:not([data-tab])')]
const baseLayers = () => [document.querySelector('[data-tab]'), document.querySelector('[data-navbar]')].filter(Boolean)

// Parts of the page that are off screen keep their size but skip layout/paint (content-visibility), so putting a
// long page back costs about one screen of layout instead of the whole menu.
function pruneOffscreen(el, depth, cut = []) {
  const H = innerHeight
  for (const k of [...el.children]) {
    const r = k.getBoundingClientRect()
    if (r.bottom < 0 || r.top > H) cut.push([k, r.height]); else if (depth > 0 && k.children.length) pruneOffscreen(k, depth - 1, cut)
  }
  return cut
}
// The page that leaves. hold() before the change: what is scrolled where. Then React takes it out and out() puts the same page back on top.
function hold(el) {
  const at = []; for (const n of [el, ...el.querySelectorAll('*')]) if (n.scrollTop || n.scrollLeft) at.push([n, n.scrollTop, n.scrollLeft])
  const parent = el.parentNode, cut = pruneOffscreen(el, 3)
  return { el, out() {
    if (el.isConnected) return null // still in use
    cut.forEach(([k, h]) => Object.assign(k.style, { contentVisibility: 'hidden', height: h + 'px', overflow: 'hidden' }))
    el.removeAttribute('data-page'); el.removeAttribute('data-testid'); el.querySelectorAll('[data-testid]').forEach(n => n.removeAttribute('data-testid'))
    el.querySelectorAll('[data-hero]').forEach(n => { n.dataset.heroGhost = n.dataset.hero; n.removeAttribute('data-hero') })
    el.setAttribute('data-ghost', ''); el.setAttribute('aria-hidden', 'true'); el.inert = true; el.style.pointerEvents = 'none'; el.style.zIndex = '45'
    parent.appendChild(el); at.forEach(([n, y, x]) => { n.scrollTop = y; n.scrollLeft = x }); return el
  } }
}
// A copy of an element's look sitting at (0,0) in the ghost, natural size w x h.
function ghostLayer(el, w, h) {
  const c = el.cloneNode(true)
  c.querySelectorAll('[data-testid],[id]').forEach(n => { n.removeAttribute('data-testid'); n.removeAttribute('id') })
  c.querySelectorAll('img').forEach(n => { n.loading = 'eager'; n.decoding = 'sync' }) // in the first frame, not a moment later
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
  // The page it grows into may still be a grey stand-in, or its photo is not here yet: then the photo you tapped goes all the way by itself.
  const pics = [...toEl.querySelectorAll('img')], whole = !toEl.matches('.sk') && pics.every(n => n.complete && n.naturalWidth && n.style.visibility !== 'hidden')
  if (!whole) lb.style.visibility = 'hidden'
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
  const from = settle()
  if (skip || document.visibilityState === 'hidden' || typeof Element === 'undefined' || !Element.prototype.animate) { skip = false; const then = after; after = null; flushSync(update); then?.(); return }
  const id = ++seq, red = reduced(), W = document.querySelector('[data-tab]')?.offsetWidth || innerWidth
  // Before the change: remember the page that leaves (pop) and measure the shared photo's start.
  const seen = el => { const r = el.getBoundingClientRect(); return r.bottom > 20 && r.top < innerHeight - 20 }
  const heroFrom = !red && hero?.from?.isConnected && seen(hero.from) ? hero.from : null, A = heroFrom?.getBoundingClientRect()
  const held = (type === 'pop' || type === 'replace') && leaving?.isConnected ? hold(leaving) : null
  flushSync(update)
  const ghost = held?.out() || null
  if (heroFrom && ghost) { const h = ghost.querySelector('[data-hero-ghost]'); if (h) h.style.visibility = 'hidden' }
  html.dataset.nav = type; html.dataset.vt = '1'
  // Measure the shared photo's end BEFORE any page animation starts (getBoundingClientRect includes transforms).
  const heroTo = heroFrom && A ? (typeof hero.to === 'function' ? hero.to() : hero.to) : null, B = heroTo?.isConnected ? heroTo.getBoundingClientRect() : null
  // replace (scanner -> Checked in): fade through dark, so the page underneath never flashes.
  let cover = null
  if (type === 'replace' && ghost) {
    const tp = pagesNow().pop()
    if (tp) { cover = document.createElement('div'); cover.setAttribute('aria-hidden', 'true'); Object.assign(cover.style, { position: 'absolute', inset: '0', zIndex: '29', background: '#15100C', pointerEvents: 'none' }); tp.parentNode.insertBefore(cover, tp) }
  }
  const anims = [], ease = smooth()
  const run = (el, kf, opt, name) => { if (!el) return; const p = from.get(el); if (p) kf = [{ ...kf[0], ...p }, ...kf.slice(1)]; const a = el.animate(kf, { duration: DUR, easing: ease, ...opt, id: name }); anims.push(a) }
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
// Double tap: a heart in the food's colour lands under your finger and is eaten: three bites, a few crumbs, gone. 640 ms, transform and opacity only
// (a bite is a hard cut, like in a cartoon, so nothing has to be drawn in between).
const HEART = 'M50 88L16 55A23 23 0 0 1 50 24A23 23 0 0 1 84 55Z'
const BITES = [[[81, 27, 15], [90, 44, 9]], [[20, 30, 15], [12, 47, 10], [33, 20, 9]], [[70, 62, 17], [55, 80, 14], [84, 60, 9]]]
let hearts = 0
export function heartAt(box, x, y) {
  try {
    const r = box.getBoundingClientRect(), s = 132, d = document.createElement('div'), n = ++hearts, tilt = (n % 2 ? -1 : 1) * (6 + (n * 5) % 9)
    d.setAttribute('aria-hidden', 'true'); d.dataset.testid = 'double-like'
    d.style.cssText = `position:absolute;z-index:15;left:${x - r.left - s / 2}px;top:${y - r.top - s / 2}px;width:${s}px;height:${s}px;pointer-events:none;color:var(--color-gold)`
    const holes = BITES.map(b => `<g class="hb" style="opacity:0">${b.map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/>`).join('')}</g>`).join('')
    d.innerHTML = `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><defs><mask id="hb${n}"><rect width="100" height="100" fill="#fff"/>${holes}</mask></defs><g><path mask="url(#hb${n})" d="${HEART}" fill="currentColor" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/></g></svg>`
    box.appendChild(d)
    const g = d.querySelector('svg > g'); g.style.transformOrigin = '50px 54px'
    if (reduced()) { d.querySelector('.hb').style.opacity = 1; d.animate([{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 600 }).onfinish = () => d.remove(); return }
    const at = [200, 330, 450], T = 640
    d.querySelectorAll('.hb').forEach((h, i) => h.animate([{ opacity: 1 }, { opacity: 1 }], { duration: T - at[i] + 200, delay: at[i] }))
    const k = (ms, sc, rot = tilt, o = 1) => ({ offset: ms / T, transform: `rotate(${rot}deg) scale(${sc})`, opacity: o })
    g.animate([k(0, .3, tilt * 2.4, 0), k(60, .9, tilt * 1.6), k(130, 1.14), k(195, 1), k(215, .9, tilt - 5), k(325, 1), k(345, .88, tilt + 7), k(445, .98), k(465, .8, tilt - 4), k(540, .84), { ...k(T, .2, tilt, 0) }], { duration: T, easing: 'linear', fill: 'forwards' }).onfinish = () => d.remove()
    // Crumbs: where the bite was, thrown out and down.
    at.forEach((ms, i) => { for (let j = 0; j < 3; j++) { const [bx, by] = BITES[i][0], c = document.createElement('i'), z = 5 + (j * 3 + i) % 5, dx = (bx - 50) * (.9 + j * .5) + (j - 1) * 12, dy = 24 + j * 20 + i * 6
      c.style.cssText = `position:absolute;left:${bx}%;top:${by}%;width:${z}px;height:${z}px;border-radius:50% 40% 55% 45%;background:currentColor;opacity:0`; d.appendChild(c)
      c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * .6}px,${-14 + j * 4}px)`, opacity: 1, offset: .35, easing: 'ease-in' }, { transform: `translate(${dx}px,${dy}px) scale(.6)`, opacity: 0 }], { duration: 360, delay: ms, easing: 'cubic-bezier(.2,.7,.4,1)' }) } })
  } catch { /* no-op */ }
}

// The phone's own text size, as --ts (1 to 1.35, for text) and --td (1 to 1.15, for the big letters): every text token in index.css is multiplied by it.
// iPhone: -apple-system-body follows Settings, Text Size. Elsewhere: the font size set in the browser. (?text=1.35 in the address tries it.)
export function installText() {
  try {
    const p = document.createElement('span'), apple = CSS.supports('font', '-apple-system-body'), root = document.documentElement.style
    p.setAttribute('aria-hidden', 'true'); p.textContent = 'x'
    p.style.cssText = `position:absolute;left:-99px;top:0;visibility:hidden;line-height:1;${apple ? 'font:-apple-system-body' : 'font-size:medium'}`
    document.body.appendChild(p)
    const read = () => { const forced = /[?&]text=([\d.]+)/.exec(location.search)?.[1], k = Math.max(1, Math.min(1.35, +forced || parseFloat(getComputedStyle(p).fontSize) / (apple ? 17 : 16))); if (k > 1.02) { root.setProperty('--ts', k.toFixed(3)); root.setProperty('--td', Math.min(1.15, 1 + (k - 1) / 2).toFixed(3)) } else { root.removeProperty('--ts'); root.removeProperty('--td') } }
    read(); new ResizeObserver(read).observe(p)
  } catch { /* the sizes in the stylesheet stay */ }
}
