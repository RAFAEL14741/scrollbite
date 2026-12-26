import { useEffect, useRef } from 'react'
import { useApp } from './store'
import { springTo, velocity, impact, skipVT } from './fx'
import { FIRM } from './firm'

// Swipe from the left edge to go back, like every iPhone app: the page follows the finger, the page underneath
// slides in from -30%, and letting go past halfway (or with a flick) finishes the pop. Otherwise it springs back.
// Safari has its own edge swipe that shows an old picture of the page. Ours moves the real one, so Safari's is held back.
// That takes every touch on this strip away from what lies under it, so a tap is handed on, and an up or down swipe scrolls the page.
const stop = el => el?.addEventListener('touchstart', e => e.cancelable && e.preventDefault(), { passive: false })
const parts = () => {
  const all = [...document.querySelectorAll('[data-page]:not([data-tab])')], top = all.pop()
  return top ? { top, under: all.length ? [all.pop()] : [document.querySelector('[data-tab]'), document.querySelector('[data-navbar]')].filter(Boolean) } : null
}
const beneath = (strip, x, y) => { strip.style.pointerEvents = 'none'; const el = document.elementFromPoint(x, y); strip.style.pointerEvents = ''; return el }
const scroller = el => { for (let n = el; n && n !== document.body; n = n.parentElement) if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n; return null }

export default function EdgeBack() {
  const { back } = useApp(), g = useRef(null), roll = useRef(0), strip = useRef(null)
  const draw = s => { const k = s.x / s.W; s.top.style.transform = `translate3d(${s.x}px,0,0)`; s.under.forEach(u => { u.style.transform = `translate3d(${-0.3 * s.W * (1 - k)}px,0,0)`; u.style.opacity = 0.85 + 0.15 * k }) }
  const rest = s => { if (s.rested) return; s.rested = true; [s.top, ...s.under].forEach(e => { e.style.transform = ''; e.style.opacity = '' }) }
  // The page stays out until the page under it is really the one that shows: the address changes a moment later, and it would flash back in.
  const leave = s => { if (s.left) return; s.left = true; g.current = null; skipVT(() => rest(s)); back(); setTimeout(() => rest(s), 600) }
  const end = s => { s.anim?.cancel(); if (s.out) leave(s); else { rest(s); g.current = null } } // a new touch while it still moves: done at once
  useEffect(() => () => { cancelAnimationFrame(roll.current); if (g.current) rest(g.current) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const down = e => {
    cancelAnimationFrame(roll.current); if (g.current) { const out = g.current.out; end(g.current); if (out) return }
    const p = parts(); if (!p) return
    g.current = { ...p, x0: e.clientX, y0: e.clientY, at: performance.now(), W: p.top.offsetWidth || 390, s: [[performance.now(), e.clientX]], ys: [[performance.now(), e.clientY]], x: 0, past: false, axis: null }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = e => {
    const s = g.current; if (!s || s.anim) return
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0
    if (!s.axis) { if (Math.hypot(dx, dy) < 6) return; s.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x'; if (s.axis === 'y') { s.box = scroller(beneath(strip.current, s.x0, s.y0)); s.from = (s.box?.scrollTop || 0) + dy } }
    if (s.axis === 'y') { s.ys.push([performance.now(), e.clientY]); if (s.ys.length > 12) s.ys.shift(); if (s.box) s.box.scrollTop = s.from - dy; return }
    s.s.push([performance.now(), e.clientX]); if (s.s.length > 12) s.s.shift()
    s.x = Math.max(0, Math.min(s.W, dx)); draw(s)
    const past = s.x > s.W / 2; if (past !== s.past) { s.past = past; impact() }
  }
  const up = e => {
    const s = g.current; if (!s || s.anim) return
    // A finger slides a little on a tap. Only Back and Close under it take that as a tap: on a list a short flick would open a row.
    if (s.axis && e.type === 'pointerup' && performance.now() - s.at < 300 && Math.hypot(e.clientX - s.x0, e.clientY - s.y0) < 12) { const el = beneath(strip.current, s.x0, s.y0)?.closest(FIRM); if (el && !el.disabled) { rest(s); g.current = null; el.click(); return } }
    if (s.axis === 'y') { // it rolls on like a normal scroll
      let v = -velocity(s.ys), t = performance.now(), y = s.box?.scrollTop || 0; g.current = null
      const step = n => { const dt = Math.min(40, n - t); t = n; v *= 0.998 ** dt; y += v * dt; s.box.scrollTop = y; if (Math.abs(v) > 0.03) roll.current = requestAnimationFrame(step) }
      if (s.box && Math.abs(v) > 0.1) roll.current = requestAnimationFrame(step)
      return
    }
    if (!s.axis) { g.current = null; if (e.type === 'pointerup') { const el = beneath(strip.current, e.clientX, e.clientY)?.closest('button,a[href],label,input,textarea,[data-press]'); if (el && !el.disabled) { if (el.matches('input,textarea')) el.focus(); el.click() } } return }
    const v = velocity(s.s); s.out = e.type === 'pointerup' && (s.x > s.W / 2 || (v > 0.5 && s.x > 12))
    s.anim = springTo(s.x, s.out ? s.W : 0, { v0: v, duration: 0.35, bounce: 0 }, (x, done) => { s.x = Math.min(s.W, x); draw(s); if (done) end(s) })
  }
  return <div data-testid="edge-back" className="absolute left-0 inset-y-0 w-5 z-[70]" style={{ touchAction: 'none' }} ref={el => { strip.current = el; if (el && !el.dataset.on) { el.dataset.on = '1'; stop(el) } }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
}
