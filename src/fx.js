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
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms)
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

const setName = (el, name, cls) => { if (!el) return; el.style.viewTransitionName = name || ''; el.style.viewTransitionClass = name ? cls || '' : '' }
let seq = 0

// Run a React state change as a view transition (no animation library).
// type: tab | push | pop. dir: +1/-1 for tabs. hero: { name, from: el, to: el | () => el } shared-element morph.
// leaving: element of the page that goes away on pop (painted on top while it slides out).
// Where startViewTransition is missing the change just happens (instant swap).
export function vt(update, { type = 'tab', dir = 0, hero = null, leaving = null } = {}) {
  const html = document.documentElement
  html.dataset.dir = dir > 0 ? '1' : dir < 0 ? '-1' : '0'
  if (skip || !document.startViewTransition || document.visibilityState === 'hidden') { skip = false; flushSync(update); return }
  const id = ++seq
  html.dataset.nav = type
  html.dataset.vt = '1'
  if (hero?.from) setName(hero.from, hero.name, 'hero')
  if (leaving) leaving.style.viewTransitionClass = 'layer leaving'
  let to = null
  try {
    const t = document.startViewTransition(() => {
      setName(hero?.from, null)
      if (leaving?.isConnected) leaving.style.viewTransitionClass = 'layer'
      flushSync(update)
      if (hero) { to = typeof hero.to === 'function' ? hero.to() : hero.to; if (to && to.isConnected) setName(to, hero.name, 'hero') }
    })
    t.finished.catch(() => {}).finally(() => {
      setName(to, null); setName(hero?.from, null)
      if (id === seq) { delete html.dataset.nav; delete html.dataset.vt }
    })
  } catch { setName(hero?.from, null); delete html.dataset.nav; delete html.dataset.vt; flushSync(update) }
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
// Presets: snappy = press release, chips, small settles. smooth = sheets, pages. bouncy = rewards only.
const PRESETS = { snap: [0.35, 0.15], sheet: [0.5, 0], pop: [0.5, 0.3] }
export function installSprings() {
  try {
    const r = document.documentElement.style
    for (const [k, [d, b]] of Object.entries(PRESETS)) { r.setProperty('--spring-' + k, springCSS(d, b)); r.setProperty('--dur-' + k, (d * 1.15).toFixed(3) + 's') }
    r.setProperty('--spring-smooth', springCSS(0.4, 0)); r.setProperty('--dur-smooth', '0.46s')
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
// The cart icon squashes and settles when something lands in it (the "Gulp").
export function gulp() {
  try { if (reduced()) return; const c = document.querySelector('[aria-label=cart]'); if (!c) return; c.classList.remove('gulp'); void c.offsetWidth; c.classList.add('gulp') } catch { /* no-op */ }
}
