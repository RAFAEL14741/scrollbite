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
