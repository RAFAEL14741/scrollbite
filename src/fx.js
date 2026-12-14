import { flushSync } from 'react-dom'

// Small feel helpers: reduced-motion check, haptics and page transitions.
export const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Tiny vibration pulse. No-op where unsupported (iOS Safari, desktop) or when the user prefers reduced motion.
export const buzz = (ms = 8) => { try { if (!reduced() && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms) } catch { /* blocked */ } }

const setName = (el, name, cls) => { if (!el) return; el.style.viewTransitionName = name || ''; el.style.viewTransitionClass = name ? cls || '' : '' }
let seq = 0

// Run a React state change as a view transition (no animation library).
// type: tab | push | pop. dir: +1/-1 for tabs. hero: { name, from: el, to: el | () => el } shared-element morph.
// leaving: element of the page that goes away on pop (painted on top while it slides out).
// Where startViewTransition is missing the change just happens (instant swap).
export function vt(update, { type = 'tab', dir = 0, hero = null, leaving = null } = {}) {
  const html = document.documentElement
  html.dataset.dir = dir > 0 ? '1' : dir < 0 ? '-1' : '0'
  if (!document.startViewTransition || document.visibilityState === 'hidden') { flushSync(update); return }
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
export function springCSS(duration, bounce) {
  const w = (2 * Math.PI) / duration, z = Math.min(0.999, Math.max(0.05, 1 - bounce)), wd = w * Math.sqrt(1 - z * z)
  const pts = []
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * duration * 1.15
    const v = 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
    pts.push(+(i === 28 ? 1 : v).toFixed(4))
  }
  return `linear(${pts.join(', ')})`
}
export function installSprings() {
  try {
    const r = document.documentElement.style
    r.setProperty('--spring-snap', springCSS(0.3, 0.15)); r.setProperty('--spring-sheet', springCSS(0.5, 0.08)); r.setProperty('--spring-pop', springCSS(0.35, 0.4))
  } catch { /* old browser keeps the cubic-bezier fallbacks from the stylesheet */ }
}
// The cart icon squashes and settles when something lands in it (the "Gulp").
export function gulp() {
  try { if (reduced()) return; const c = document.querySelector('[aria-label=cart]'); if (!c) return; c.classList.remove('gulp'); void c.offsetWidth; c.classList.add('gulp') } catch { /* no-op */ }
}
