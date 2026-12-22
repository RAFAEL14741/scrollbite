// Burger.jsx — the two moments that belong to ScrollBite: a burger that closes on a name (Join, and Checked in at a burger
// place), and a dish that lands (Checked in everywhere else). One-shot WAAPI on transform and opacity, nothing with reduced motion.
import { useLayoutEffect, useRef } from 'react'
import { cut } from './cuts'
import { ems, hang } from './fit'
import { run } from './motion'

const FALL = 'cubic-bezier(.55,.05,.9,.55)', OUT = 'cubic-bezier(.23,1,.32,1)', SOFT = 'cubic-bezier(.4,0,.5,1)'
/** Something heavy falls in from above the screen, squashes on contact and settles. hit = ms from the start to the contact. */
export function drop(el, { tilt = -10, delay = 0, hit = 300, squash = 0.9 } = {}) {
  if (!el) return null
  const all = hit + 420, at = ms => (hit + ms) / all, from = -Math.round(el.getBoundingClientRect().bottom + 40)
  return run(el, [
    { transform: `translateY(${from}px) rotate(${tilt}deg)`, easing: FALL },
    { transform: 'translateY(0) rotate(0deg) scale(1,1)', offset: at(0), easing: OUT },
    { transform: `translateY(0) scale(${1 + (1 - squash) * 0.5},${squash})`, offset: at(70), easing: SOFT },
    { transform: 'translateY(-9px) scale(.99,1.02)', offset: at(210), easing: SOFT },
    { transform: 'translateY(0) scale(1.01,.98)', offset: at(320), easing: SOFT },
    { transform: 'none' },
  ], { duration: all, delay, fill: 'backwards', id: 'drop' })
}
/** What is under it gives way and comes back. */
export const give = (el, { delay = 0, k = 0.93, y = 0 } = {}) => run(el, [{ transform: 'none', easing: OUT }, { transform: `translateY(${y}px) scale(${1 + (1 - k) * 0.35},${k})`, offset: 0.24, easing: SOFT }, { transform: 'scale(.995,1.015)', offset: 0.62, easing: SOFT }, { transform: 'none' }], { duration: 380, delay, id: 'give' })
/** A name comes down flat, like a stamp. It is on the page at delay + 200. */
export const stampIn = (el, { delay = 0 } = {}) => run(el, [{ transform: 'scale(1.42)', opacity: 0, easing: FALL }, { transform: 'scale(1)', opacity: 1, offset: 0.55, easing: OUT }, { transform: 'scale(.965)', offset: 0.72, easing: SOFT }, { transform: 'none', opacity: 1 }], { duration: 360, delay, fill: 'backwards', id: 'stamp' })
export const rise = (el, { delay = 0, y = 20, ms = 320 } = {}) => run(el, [{ transform: `translateY(${y}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: ms, delay, easing: OUT, fill: 'backwards', id: 'rise' })

/** How high the closed burger is, for a width. */
export const burgerH = (name, width, max = 200) => { const s = Math.min(max, width / ems(name)); return Math.round(width * 0.95 * (590 / 720) + s * 0.78) }
/**
 * A name between two halves of a burger. width = the room for the name; the burger is a little narrower. play = ms until it
 * starts to close (null = it is simply closed). onShut runs when the bun lands.
 */
export function Burger({ name, width, max = 200, play = null, onShut, as: T = 'h1', className = '' }) {
  const top = useRef(null), word = useRef(null), low = useRef(null)
  const size = Math.min(max, width / ems(name)), w = Math.round(Math.max(width * 0.95, Math.min(width, 220))), th = Math.round((w * 304) / 720), bh = Math.round((w * 286) / 720)
  const wy = th - size * 0.1, by = wy + size * 0.88
  useLayoutEffect(() => {
    if (play === null) return undefined
    const D = play
    run(low.current, [{ transform: 'translateY(110px)', opacity: 0 }, { opacity: 1, offset: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 440, delay: D, easing: OUT, fill: 'backwards', id: 'low' })
    run(word.current, [{ transform: 'translateY(-46px)', opacity: 0, easing: FALL }, { transform: 'none', opacity: 1, offset: 0.72, easing: OUT }, { transform: 'translateY(3px) scale(1.01,.97)', offset: 0.84, easing: SOFT }, { transform: 'none', opacity: 1 }], { duration: 330, delay: D + 200, fill: 'backwards', id: 'word' })
    const shut = D + 420 + 300
    const a = drop(top.current, { tilt: -9, delay: D + 400, hit: 320, squash: 0.86 })
    give(word.current, { delay: shut, k: 0.88, y: 2 }); give(low.current, { delay: shut, k: 0.93 })
    const t = setTimeout(() => onShut?.(), a ? shut : 0); return () => clearTimeout(t)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const img = { alt: '', 'aria-hidden': true, draggable: false, decoding: 'sync', className: 'food-shadow absolute left-1/2 pointer-events-none max-w-none' }
  return (
    <div className={`relative ${className}`} style={{ width, height: Math.round(by + bh) }} data-testid="burger">
      <img ref={low} {...img} src={cut('half_bot', 'l')} width={w} height={bh} style={{ width: w, height: bh, top: by, marginLeft: -w / 2, transformOrigin: '50% 100%' }} />
      <T ref={word} className="display absolute inset-x-0 text-center whitespace-nowrap" style={{ top: wy, fontSize: size, lineHeight: 1, transformOrigin: '50% 100%', textIndent: `${hang(name) / 2}em` }}>{name}</T>
      <img ref={top} {...img} src={cut('half_top', 'l')} width={w} height={th} style={{ width: w, height: th, top: 0, marginLeft: -w / 2, transformOrigin: '50% 100%' }} />
    </div>)
}
