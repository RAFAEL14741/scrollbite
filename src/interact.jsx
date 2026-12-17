// interact.jsx — shared gesture helpers (FOUNDATION-OWNED): useLongPress, SwipeRow.
import { useEffect, useRef } from 'react'
import { Bookmark, Trash2 } from 'lucide-react'
import { impact, success, springTo, rubber, velocity } from './fx'

// ---------------- Long press ----------------
// Fires after `ms` if the finger stays within 8px (so scrolling cancels it). The click that follows the release is
// swallowed, and so is the browser's own long-press menu.
export function useLongPress(onLong, ms = 400) {
  const st = useRef(null), fired = useRef(0), cb = useRef(onLong)
  cb.current = onLong
  const clear = () => { if (st.current) { clearTimeout(st.current.t); st.current = null } }
  useEffect(() => clear, [])
  return {
    onPointerDown: e => {
      if (e.button > 0) return
      clear(); fired.current = 0
      const x = e.clientX, y = e.clientY, el = e.currentTarget
      st.current = { x, y, t: setTimeout(() => { st.current = null; fired.current = performance.now(); cb.current({ x, y, el }) }, ms) }
    },
    onPointerMove: e => { const g = st.current; if (g && Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) clear() },
    onPointerUp: clear, onPointerCancel: clear,
    onContextMenu: e => { if (st.current || fired.current) e.preventDefault() },
    onClickCapture: e => { if (fired.current && performance.now() - fired.current < 2000) { e.preventDefault(); e.stopPropagation() } fired.current = 0 },
  }
}

// ---------------- Swipe row ----------------
// Drag right = gold action (default "Want to try"), drag left = "Remove". The row follows the finger by direct transform (no React
// state while dragging), locks to an axis after 8px so vertical scrolling still works, commits at 35% of the width or
// a 0.5 px/ms flick, rubber-bands past 60%, and gives one impact tick when it crosses the commit line.
export function SwipeRow({ children, onRight, onLeft, rightLabel = 'Want to try', leftLabel = 'Remove', cls = '' }) {
  const box = useRef(null), fg = useRef(null), gR = useRef(null), gL = useRef(null)
  const g = useRef(null), x = useRef(0), anim = useRef(null), dragged = useRef(false)
  const W = () => box.current?.offsetWidth || 340
  const draw = v => {
    x.current = v
    if (fg.current) fg.current.style.transform = v ? `translate3d(${v}px,0,0)` : ''
    if (gR.current) gR.current.style.opacity = v > 0 ? '1' : '0'
    if (gL.current) gL.current.style.opacity = v < 0 ? '1' : '0'
  }
  const icon = (el, on) => { const i = el?.firstElementChild; if (i) i.style.transform = on ? 'scale(1.12)' : '' }
  const springBack = (v0 = 0) => { anim.current?.cancel(); anim.current = springTo(x.current, 0, { v0, duration: 0.45, bounce: 0.18 }, v => draw(Math.abs(v) < 0.3 ? 0 : v)) }
  useEffect(() => () => anim.current?.cancel(), [])
  const down = e => {
    if (e.button > 0) return
    anim.current?.cancel(); dragged.current = false
    g.current = { x0: e.clientX, y0: e.clientY, base: x.current, axis: null, s: [[performance.now(), e.clientX]], over: false, id: e.pointerId }
  }
  const move = e => {
    const st = g.current; if (!st) return
    const dx = e.clientX - st.x0, dy = e.clientY - st.y0
    if (!st.axis) {
      if (Math.hypot(dx, dy) < 8) return
      st.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
      if (st.axis === 'y') { g.current = null; return }
      dragged.current = true; try { fg.current.setPointerCapture(st.id) } catch { /* gone */ }
    }
    st.s.push([performance.now(), e.clientX]); if (st.s.length > 12) st.s.shift()
    const w = W(), lim = w * 0.6
    let v = st.base + dx
    if ((v > 0 && !onRight) || (v < 0 && !onLeft)) v = Math.sign(v) * rubber(Math.abs(v), 60)
    else if (Math.abs(v) > lim) v = Math.sign(v) * (lim + rubber(Math.abs(v) - lim, w * 0.3))
    draw(v)
    const over = Math.abs(v) >= w * 0.35 && !!(v > 0 ? onRight : onLeft)
    if (over !== st.over) { st.over = over; impact(); icon(v > 0 ? gR.current : gL.current, over) }
  }
  const up = () => {
    const st = g.current; g.current = null; if (!st || st.axis !== 'x') return
    const v = velocity(st.s), w = W(), cur = x.current, sign = Math.sign(cur)
    const go = sign !== 0 && (Math.abs(cur) >= w * 0.35 || (Math.abs(v) > 0.5 && Math.sign(v) === sign)) && (sign > 0 ? onRight : onLeft)
    icon(gR.current, false); icon(gL.current, false)
    if (!go) { springBack(v); return }
    if (sign > 0) { success(); onRight(); springBack(Math.min(v, 0)); return }
    anim.current?.cancel()
    anim.current = springTo(cur, -w * 1.05, { v0: Math.min(v, -0.5), duration: 0.3 }, (p, done) => { draw(p); if (done) { onLeft(); requestAnimationFrame(() => draw(0)) } })
  }
  return (
    <div ref={box} data-testid="swipe-row" className={`relative overflow-hidden rounded-md ${cls}`} onClickCapture={e => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false } }}>
      {onRight && <div ref={gR} aria-hidden className="absolute inset-0 flex items-center gap-2 pl-5 bg-gold text-on-gold text-ui font-bold" style={{ opacity: 0 }}><span className="inline-flex items-center gap-2 transition-transform duration-200"><Bookmark size={19} />{rightLabel}</span></div>}
      {onLeft && <div ref={gL} aria-hidden className="absolute inset-0 flex items-center justify-end pr-5 bg-raised text-danger text-ui font-bold" style={{ opacity: 0 }}><span className="inline-flex items-center gap-2 transition-transform duration-200">{leftLabel}<Trash2 size={18} /></span></div>}
      <div ref={fg} className="relative" style={{ touchAction: 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; springBack() }}>{children}</div>
    </div>)
}
