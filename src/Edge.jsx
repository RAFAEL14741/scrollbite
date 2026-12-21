import { useRef } from 'react'
import { useApp } from './store'
import { springTo, velocity, impact, skipVT } from './fx'

// Swipe from the left edge to go back, like every iPhone app: the page follows the finger, the page underneath
// slides in from -30%, and letting go past halfway (or with a flick) finishes the pop. Otherwise it springs back.
// Safari has its own edge swipe that shows an old picture of the page. Ours moves the real one, so Safari's is held back.
const stop = el => el?.addEventListener('touchstart', e => e.cancelable && e.preventDefault(), { passive: false })

export default function EdgeBack() {
  const { back } = useApp()
  const g = useRef(null)
  const pages = () => {
    const all = [...document.querySelectorAll('[data-page]:not([data-tab])')], top = all[all.length - 1]
    if (!top) return {}
    const under = all.length > 1 ? all[all.length - 2] : document.querySelector('[data-tab]')
    return { top, under }
  }
  const draw = (x, W) => {
    const { top, under } = g.current
    top.style.transform = `translate3d(${x}px,0,0)`
    if (under) under.style.transform = `translate3d(${-0.3 * W * (1 - x / W)}px,0,0)`
  }
  const reset = () => { const { top, under } = g.current || {}; if (top) top.style.transform = ''; if (under) under.style.transform = '' }
  const down = e => {
    const { top, under } = pages(); if (!top) return
    g.current = { top, under, x0: e.clientX, W: top.offsetWidth || 390, s: [[performance.now(), e.clientX]], x: 0, past: false, anim: null }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = e => {
    const s = g.current; if (!s) return
    s.s.push([performance.now(), e.clientX]); if (s.s.length > 12) s.s.shift()
    s.x = Math.max(0, Math.min(s.W, e.clientX - s.x0)); draw(s.x, s.W)
    const past = s.x > s.W / 2; if (past !== s.past) { s.past = past; impact() }
  }
  const up = () => {
    const s = g.current; if (!s) return
    const v = velocity(s.s), commit = s.x > s.W / 2 || (v > 0.5 && s.x > 12)
    s.anim = springTo(s.x, commit ? s.W : 0, { v0: v, duration: 0.35, bounce: 0 }, (x, end) => {
      s.x = x; draw(x, s.W)
      if (!end) return
      if (commit) { skipVT(); back() }
      reset(); g.current = null
    })
  }
  return <div data-testid="edge-back" className="absolute left-0 inset-y-0 w-5 z-[70]" style={{ touchAction: 'none' }} ref={stop} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
}
