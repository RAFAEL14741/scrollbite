import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { reduced } from './fx'

// ONE motion language: snappy spring with a touch of overshoot. Every helper here is a one-shot WAAPI animation on
// transform/opacity (or the individual scale/translate/rotate properties, so it stacks with CSS press scale and
// layout transforms). No React state per frame, nothing left running. Reduced motion = no movement (returns null).
const tok = (k, fb) => (typeof document !== 'undefined' && document.documentElement.style.getPropertyValue(k)) || fb
export const EASE = { out: 'cubic-bezier(.2,.8,.2,1)', pop: () => tok('--spring-pop', 'cubic-bezier(.3,1.6,.5,1)'), snap: () => tok('--spring-snap', 'cubic-bezier(.2,1.1,.3,1)') }
export const POP_MS = 575, SNAP_MS = 400
export function run(el, kf, o) {
  try { if (!el?.animate || reduced() || !el.isConnected) return null; return el.animate(kf, o) } catch { return null }
}

// Bump: quick out, spring back (lands with a small overshoot).
export const pop = (el, s = 1.28) => run(el, [{ scale: '1', easing: EASE.out }, { scale: String(s), offset: 0.22, easing: EASE.pop() }, { scale: '1' }], { duration: 560, id: 'fx-pop' })
// Appear from small on the pop spring.
export const popIn = (el, { from = 0.5, delay = 0 } = {}) => run(el, [{ scale: String(from), opacity: 0 }, { scale: '1', opacity: 1 }], { duration: POP_MS, delay, easing: EASE.pop(), fill: 'backwards', id: 'fx-pop-in' })
// Bookmark: falls in from above and bounces.
export const drop = el => run(el, [{ translate: '0 -9px', scale: '.8' }, { translate: '0 0', scale: '1' }], { duration: POP_MS, easing: EASE.pop(), id: 'fx-drop' })
// Small push in a direction and back (share = up-right, back arrow = left).
export const nudge = (el, x, y) => run(el, [{ translate: '0 0', easing: EASE.out }, { translate: `${x}px ${y}px`, offset: 0.3, easing: EASE.snap() }, { translate: '0 0' }], { duration: 460, id: 'fx-nudge' })
// Jump up and land (tab icons, bag).
export const hop = el => run(el, [{ translate: '0 0', easing: 'cubic-bezier(.3,0,.2,1)' }, { translate: '0 -6px', offset: 0.3, easing: EASE.pop() }, { translate: '0 0' }], { duration: 560, id: 'fx-hop' })
export const wiggle = el => run(el, [{ rotate: '0deg' }, { rotate: '-16deg' }, { rotate: '13deg' }, { rotate: '-9deg' }, { rotate: '5deg' }, { rotate: '0deg' }], { duration: 650, delay: 350, easing: 'ease-in-out', id: 'fx-wiggle' })
export const shake = el => run(el, [{ translate: '0 0' }, { translate: '-3px 0' }, { translate: '3px 0' }, { translate: '-2px 0' }, { translate: '0 0' }], { duration: 280, id: 'fx-shake' })
export const turn = (el, deg = 90, ms = 320) => run(el, [{ rotate: '0deg' }, { rotate: deg + 'deg' }], { duration: ms, easing: EASE.snap(), id: 'fx-turn' })
const tilt = el => run(el, [{ rotate: '0deg', scale: '1', easing: EASE.out }, { rotate: '-14deg', scale: '1.12', offset: 0.35, easing: EASE.pop() }, { rotate: '0deg', scale: '1' }], { duration: 520, id: 'fx-tilt' })
const squash = el => run(el, [{ scale: '1', easing: EASE.out }, { scale: '1.35 .7', offset: 0.3, easing: EASE.pop() }, { scale: '1' }], { duration: 460, id: 'fx-squash' })
const plus = el => run(el, [{ rotate: '0deg', scale: '1', easing: EASE.out }, { rotate: '90deg', scale: '1.2', offset: 0.4, easing: EASE.pop() }, { rotate: '90deg', scale: '1' }], { duration: 520, id: 'fx-plus' })

// Particle burst around el: 6 short lines + 6 dots fly out and fade (Twitter-heart style). Throwaway fixed nodes.
export function burst(el, { color = '#D92B17', dot = color, r = 26, n = 6 } = {}) {
  try {
    if (!el || reduced()) return
    const b = el.getBoundingClientRect(); if (!b.width) return
    const box = document.createElement('div'); box.dataset.burst = '1'; box.setAttribute('aria-hidden', 'true')
    box.style.cssText = `position:fixed;left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px;width:0;height:0;z-index:90;pointer-events:none`
    const parts = []
    for (let i = 0; i < n * 2; i++) {
      const line = i < n, a = (360 / n) * (i % n) + (line ? 0 : 180 / n), d = document.createElement('span')
      d.style.cssText = line ? `position:absolute;left:-1.5px;top:-4px;width:3px;height:8px;border-radius:2px;background:${color}` : `position:absolute;left:-2.5px;top:-2.5px;width:5px;height:5px;border-radius:50%;background:${dot}`
      box.appendChild(d); parts.push([d, a, line])
    }
    document.body.appendChild(box)
    let left = parts.length
    parts.forEach(([d, a, line]) => {
      const R = line ? r : r * 0.72
      d.animate([
        { transform: `rotate(${a}deg) translateY(${-R * 0.45}px) scale(.3)`, opacity: 1 },
        { transform: `rotate(${a}deg) translateY(${-R}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `rotate(${a}deg) translateY(${-R * 1.15}px) scale(.2)`, opacity: 0 },
      ], { duration: line ? 520 : 600, easing: 'cubic-bezier(.15,.7,.3,1)', id: 'fx-burst' }).onfinish = () => { if (--left === 0) box.remove() }
    })
  } catch { /* decoration only */ }
}

// Icon effects by name, used by data-fx on any button (one delegated listener, zero React cost, works in memo cards).
const FX = { share: el => nudge(el, 3, -3), back: el => nudge(el, -4, 0), search: tilt, plus, minus: squash, trash: shake, x: el => turn(el, 90), pop: el => pop(el, 1.2), hop, wheel: el => turn(el, 200, 520) }
export function installMotion() {
  if (typeof document === 'undefined' || document.__motion) return
  document.__motion = 1
  // Steppers animate the button itself: their icon can be swapped (minus -> trash) by the re-render this click causes.
  const target = b => (b.dataset.fx === 'plus' || b.dataset.fx === 'minus' ? b : b.querySelector('svg') || b)
  document.addEventListener('click', e => { const b = e.target.closest?.('[data-fx]'); if (b && b.dataset.fx !== 'trash') FX[b.dataset.fx]?.(target(b)) }, { capture: true, passive: true })
  document.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-fx=trash]'); if (b) shake(target(b)) }, { capture: true, passive: true })
  // Idle loops pause while the tab is hidden (CSS: html[data-hidden]).
  const vis = () => { if (document.visibilityState === 'hidden') document.documentElement.dataset.hidden = '1'; else delete document.documentElement.dataset.hidden }
  document.addEventListener('visibilitychange', vis); vis()
}

// Run fn(prev, next) after commit when value changes (never on mount). Refs only: no extra renders.
export function useOnChange(value, fn) {
  const prev = useRef(value), cb = useRef(fn); cb.current = fn
  useLayoutEffect(() => { const p = prev.current; prev.current = value; if (p !== value) cb.current(p, value) }, [value])
}
// useBump(value) -> ref; the element pops whenever value changes.
export function useBump(value, fx = pop) { const ref = useRef(null); useOnChange(value, () => fx(ref.current)); return ref }

const num = v => { const n = parseFloat(String(v).replace(/[^0-9.-]/g, '')); return isNaN(n) ? 0 : n }
// A number (or short text) that rolls: old value slides out up, new comes in from below (reverse when it drops). 180ms.
export function Roll({ v, cls = '' }) {
  const box = useRef(null), prev = useRef(v)
  useLayoutEffect(() => {
    const p = prev.current; prev.current = v
    const el = box.current; if (p === v || !el || reduced()) return
    const up = num(v) >= num(p), d = up ? 75 : -75, o = { duration: 180, easing: EASE.out }
    const g = document.createElement('span'); g.textContent = String(p); g.setAttribute('aria-hidden', 'true'); g.dataset.rollGhost = '1'
    el.appendChild(g)
    el.firstElementChild?.animate([{ translate: `0 ${d}%`, opacity: 0 }, { translate: '0 0', opacity: 1 }], { ...o, id: 'fx-roll-in' })
    const a = g.animate([{ translate: '0 0', opacity: 1 }, { translate: `0 ${-d}%`, opacity: 0 }], { ...o, fill: 'forwards', id: 'fx-roll-out' })
    a.onfinish = a.oncancel = () => g.remove()
  }, [v])
  return <span ref={box} className={`roll ${cls}`}><span>{v}</span></span>
}

// Count badge: springs in when it appears, bumps and rolls its number when it changes.
export function Badge({ n, cls = '', label }) {
  const ref = useRef(null)
  useLayoutEffect(() => { popIn(ref.current, { from: 0.3 }) }, [])
  useOnChange(n, (p, x) => { if (x > p) pop(ref.current, 1.3) })
  return <span ref={ref} data-badge className={cls} aria-label={label}><Roll v={n} /></span>
}

// Success state for a primary button: [on, fire]. on stays true for ms, then the label comes back.
export function useDone(ms = 1200) {
  const [on, setOn] = useState(false), t = useRef()
  useEffect(() => () => clearTimeout(t.current), [])
  return [on, () => { setOn(true); clearTimeout(t.current); t.current = setTimeout(() => setOn(false), ms) }]
}
// Swaps a button's content with a spring (used with useDone). The first render never animates.
export function Swap({ k, children, cls = 'inline-flex items-center justify-center gap-2' }) {
  const first = useRef(k), moved = useRef(false)
  if (k !== first.current) moved.current = true
  return <span key={k} className={`${cls} ${moved.current ? 'swap-in' : ''}`} data-swap={k}>{children}</span>
}
