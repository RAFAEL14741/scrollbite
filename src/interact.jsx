import { useEffect, useLayoutEffect, useRef } from 'react'
import { Plus, Minus, ShoppingBag, Trash2, ArrowUpRight, Star } from 'lucide-react'
import { useApp, useAct } from './store'
import DishArt from './DishArt'
import { byId, item } from './api'
import { money } from './options'
import { flyToBag, tick, impact, success, springTo, rubber, velocity, reduced } from './fx'
import { popIn } from './motion'

const SPRING = () => document.documentElement.style.getPropertyValue('--spring-pop') || 'cubic-bezier(.3,1.6,.5,1)'

// ---------------- Quick-add: round + that turns into a [− n +] stepper ----------------
// tone: 'accent' = red pill (inside the white bite tag on the feed), 'light' = white pill on a photo (menu rows).
// label = aria-label of the first + (kept as "Add to cart, $x" on the feed so old tests still find it).
export function QuickAdd(props) {
  const { qtyOf } = useApp()
  return <QuickAddView {...props} n={qtyOf(props.placeId, props.it.id)} />
}
// Context-free version for memoized feed cards: the count comes in as a prop (part of the card's memo key).
export function QuickAddView({ placeId, it, n, tone = 'light', label, cls = '' }) {
  const { addToCart, less } = useAct()
  const pill = useRef(null), plusBtn = useRef(null), last = useRef(n), dir = useRef(1)
  if (n !== last.current) { dir.current = n > last.current ? 1 : -1 }
  // Opening: the pill grows out of the + (scaleX from the right edge) on a spring, then the controls fade in.
  useLayoutEffect(() => {
    const was = last.current; last.current = n
    if (was > 0 && n === 0) { popIn(plusBtn.current, { from: 0.4 }); return } // stepper folds back into the round +
    if (!(was === 0 && n > 0) || reduced() || !pill.current) return
    const w = pill.current.offsetWidth || 104
    pill.current.querySelector('[data-bg]')?.animate([{ transform: `scaleX(${44 / w})` }, { transform: 'none' }], { duration: 460, easing: SPRING() })
    pill.current.querySelectorAll('[data-in]').forEach((el, i) => el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 60 + i * 30, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }))
  }, [n])
  const add = (e, quiet) => { flyToBag(e.currentTarget); addToCart(placeId, it, undefined, quiet) }
  const red = tone === 'accent'
  if (n === 0) return (
    <button ref={plusBtn} onClick={e => add(e)} data-testid="qa-add" aria-label={label || `Add ${it.name} to bag, $${it.price}`}
      className={`w-11 h-11 rounded-full grid place-items-center shrink-0 bg-accent text-white ${cls}`}><Plus size={21} strokeWidth={2.8} /></button>)
  return (
    <div ref={pill} data-testid="qa-stepper" className={`relative h-11 w-[108px] shrink-0 flex items-center justify-between px-0.5 ${cls}`} role="group" aria-label={`${it.name} in bag`}>
      <span data-bg className={`absolute inset-0 rounded-full origin-right ${red ? 'bg-accent' : 'bg-white ring-1 ring-ink/10'}`} />
      <button data-in data-fx={n === 1 ? 'trash' : 'minus'} onClick={() => { less(placeId, it); tick() }} data-testid="qa-minus" aria-label={`One less ${it.name}`} className={`relative w-10 h-10 rounded-full grid place-items-center ${red ? 'text-white' : 'text-ink'}`}>{n === 1 ? <Trash2 size={16} /> : <Minus size={17} strokeWidth={2.6} />}</button>
      <span data-in className="relative w-6 h-6 overflow-hidden grid place-items-center" aria-live="polite">
        <b key={n} data-testid="qa-count" className={`qa-n ${dir.current > 0 ? 'qa-up' : 'qa-down'} display text-[17px] tabular-nums leading-none ${red ? 'text-white' : 'text-ink'}`}>{n}</b>
      </span>
      <button data-in data-fx="plus" onClick={e => add(e, true)} data-testid="qa-plus" aria-label={label ? `${label.split(',')[0]}, one more` : `One more ${it.name}`} className={`relative w-10 h-10 rounded-full grid place-items-center ${red ? 'text-white' : 'text-ink'}`}><Plus size={18} strokeWidth={2.6} /></button>
    </div>)
}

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

// ---------------- Peek (long-press preview) ----------------
// Hold a dish: a big card pops up over a dim backdrop. Slide the finger onto Add or Open and let go to pick it;
// let go anywhere else (or tap outside) and it closes. If the browser takes the touch (pointercancel), it stays
// open and works with plain taps.
export function Peek() {
  const { peek, setPeek, addToCart, openRestaurant, rating } = useApp()
  const card = useRef(null), dim = useRef(null), hot = useRef(null), armed = useRef(true), closing = useRef(false)
  const it = peek && item(peek.placeId, peek.itemId), r = peek && byId[peek.placeId]
  const close = () => {
    if (closing.current) return; closing.current = true
    const a = card.current?.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' })
    dim.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' })
    if (a && !reduced()) a.onfinish = () => setPeek(null); else setPeek(null)
  }
  const act = k => {
    if (k === 'add') { addToCart(peek.placeId, it); success() }
    if (k === 'open') { setPeek(null); openRestaurant(peek.placeId, { dish: it.id }); return }
    close()
  }
  useLayoutEffect(() => {
    if (!peek) return
    closing.current = false; armed.current = true; hot.current = null
    impact()
    if (!reduced()) {
      card.current?.animate([{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'none' }], { duration: 460, easing: SPRING() })
      dim.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
    }
    const under = e => document.elementFromPoint(e.clientX, e.clientY)
    const mark = el => { if (hot.current === el) return; hot.current?.removeAttribute('data-hot'); hot.current = el; if (el) { el.setAttribute('data-hot', ''); tick() } }
    const move = e => { if (!armed.current) return; mark(under(e)?.closest('[data-peek-act]') || null) }
    const up = e => {
      if (!armed.current) return; armed.current = false
      const a = under(e)?.closest('[data-peek-act]'); mark(null)
      if (a) act(a.dataset.peekAct); else close()
    }
    const cancel = () => { armed.current = false; mark(null) }
    const noScroll = e => { if (armed.current) e.preventDefault() }
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', cancel)
    document.addEventListener('touchmove', noScroll, { passive: false })
    const key = e => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', cancel); document.removeEventListener('touchmove', noScroll); window.removeEventListener('keydown', key) }
  }, [peek]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!peek || !it) return null
  return (
    <div className="absolute inset-0 z-[70] grid place-items-center px-6" data-testid="peek-layer" onClick={e => { if (!armed.current && !card.current?.contains(e.target)) close() }}>
      <div ref={dim} className="absolute inset-0" style={{ background: 'rgb(0 0 0 / .4)' }} />
      <div ref={card} role="dialog" aria-modal="true" aria-label={`${it.name} preview`} data-testid="peek" className="relative w-full max-w-[320px] rounded-lg bg-bg overflow-hidden">
        <div className="relative aspect-[5/4]"><DishArt mini iid={it.id} /><span className="absolute inset-0 scrim-soft" />
          <span className="absolute left-4 right-4 bottom-3 text-white"><span className="block display text-t2 leading-tight line-clamp-2">{it.name}</span>
            <span className="mt-1 flex items-center gap-1.5 text-cap font-semibold text-white"><span className="truncate">{r.name}</span><Star size={12} className="text-gold shrink-0" fill="currentColor" aria-hidden />{rating(r.id).toFixed(1)}</span></span>
        </div>
        <div className="p-3">
          {it.desc && <p className="px-1 text-cap text-muted line-clamp-2">{it.desc}</p>}
          <div className="mt-3 flex gap-2">
            <button data-peek-act="add" data-testid="peek-add" onClick={() => act('add')} aria-label={`Add ${it.name} to bag`} className="peek-act btn btn-primary flex-1 !h-12 !px-4 !justify-between"><span className="inline-flex items-center gap-1.5"><Plus size={18} strokeWidth={2.6} />Add</span><span className="tabular-nums">{money(it.price)}</span></button>
            <button data-peek-act="open" data-testid="peek-open" onClick={() => act('open')} aria-label={`Open ${r.name}`} className="peek-act btn btn-secondary !h-12 !px-4"><ArrowUpRight size={18} />Open</button>
          </div>
        </div>
      </div>
    </div>)
}
// Hook for anything that should peek a dish on long-press.
// Uses the stable act handle (not the context) so memoized feed cards do not re-render on every app change.
export function usePeek(placeId, itemId) {
  const A = useAct()
  return useLongPress(() => A.setPeek({ placeId, itemId, k: Date.now() }))
}

// ---------------- Swipe row ----------------
// Drag right = green "Add to bag", drag left = red "Remove". The row follows the finger by direct transform (no React
// state while dragging), locks to an axis after 8px so vertical scrolling still works, commits at 35% of the width or
// a 0.5 px/ms flick, rubber-bands past 60%, and gives one impact tick when it crosses the commit line.
export function SwipeRow({ children, onRight, onLeft, rightLabel = 'Add to bag', leftLabel = 'Remove', cls = '' }) {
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
      {onRight && <div ref={gR} aria-hidden className="absolute inset-0 flex items-center gap-2 pl-5 bg-leaf text-white text-ui font-bold" style={{ opacity: 0 }}><span className="inline-flex items-center gap-2 transition-transform duration-200"><ShoppingBag size={19} />{rightLabel}</span></div>}
      {onLeft && <div ref={gL} aria-hidden className="absolute inset-0 flex items-center justify-end pr-5 bg-accent text-white text-ui font-bold" style={{ opacity: 0 }}><span className="inline-flex items-center gap-2 transition-transform duration-200">{leftLabel}<Trash2 size={18} /></span></div>}
      <div ref={fg} className="relative" style={{ touchAction: 'pan-y' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; springBack() }}>{children}</div>
    </div>)
}
