import { useEffect, useMemo, useRef, useState } from 'react'
import { RotateCw, Star } from 'lucide-react'
import { useApp } from './store'
import DishArt from './DishArt'
import { THUMB } from './photos'
import { ALL_DISHES, byId, dietOk } from './api'
import { money, missingGroup, defaultSel } from './options'
import { flyToBag, tick, success, reduced } from './fx'
import { Swap, useDone, EASE } from './motion'
import { Check } from 'lucide-react'

// "Can't decide? Spin": a wheel of 6-8 nearby dishes. The wheel is ONE element rotated by ONE WAAPI animation
// (compositor only, no React state per frame). Ticks are timers worked out from the same easing curve.
const DUR = 3600
const ease = t => 1 - Math.pow(1 - t, 4) // a wheel losing speed to friction
const inv = p => 1 - Math.pow(1 - p, 1 / 4)
const EASING = `linear(${Array.from({ length: 41 }, (_, i) => ease(i / 40).toFixed(4)).join(', ')})`

// One dish per place first (best sellers), then fill up to 8. pool = what Explore is showing right now.
export function wheelDishes(pool, s) {
  let list = pool.filter(d => byId[d.placeId].category === 'food' && dietOk(d.id, s.diet))
  if (list.length < 4) list = ALL_DISHES.filter(d => byId[d.placeId].category === 'food' && dietOk(d.id, s.diet))
  list = [...list].sort((a, b) => b.orders - a.orders)
  const out = [], seen = new Set()
  list.forEach(d => { if (!seen.has(d.placeId) && out.length < 8) { seen.add(d.placeId); out.push(d) } })
  list.forEach(d => { if (!out.includes(d) && out.length < 8) out.push(d) })
  return out.length >= 6 || out.length === list.length ? out : out
}

function Wheel({ dishes, wheelRef }) {
  const N = dishes.length, seg = 360 / N, R = 150
  const pt = (a, r) => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)]
  return (
    <svg ref={wheelRef} viewBox="-150 -150 300 300" className="w-full h-full block" style={{ willChange: 'transform' }} aria-hidden>
      <defs>{dishes.map((d, i) => { const [x, y] = pt(i * seg, 98); return <clipPath key={d.id} id={`wc-${i}`}><circle cx={x} cy={y} r="27" /></clipPath> })}</defs>
      {dishes.map((d, i) => {
        const a0 = i * seg - seg / 2, a1 = a0 + seg, [x0, y0] = pt(a0, R), [x1, y1] = pt(a1, R), [x, y] = pt(i * seg, 98)
        return (<g key={d.id}>
          <path d={`M0 0 L${x0} ${y0} A${R} ${R} 0 0 1 ${x1} ${y1} Z`} fill={i % 2 ? '#FBF4EA' : '#3A2418'} />
          <image href={THUMB[d.id]} x={x - 27} y={y - 27} width="54" height="54" preserveAspectRatio="xMidYMid slice" clipPath={`url(#wc-${i})`} />
          <circle cx={x} cy={y} r="27" fill="none" stroke={i % 2 ? '#3A2418' : '#FBF4EA'} strokeWidth="3" />
        </g>)
      })}
      <circle r="148.5" fill="none" stroke="#3A2418" strokeWidth="3" />
    </svg>)
}

export default function SpinSheet({ onClose, Sheet, pool }) {
  const { s, addToCart, openRestaurant, setSheet, sheet, rating } = useApp()
  const dishes = useMemo(() => wheelDishes(pool || (sheet?.pool || []).map(([p, i]) => ALL_DISHES.find(d => d.placeId === p && d.id === i)).filter(Boolean), s), []) // eslint-disable-line react-hooks/exhaustive-deps
  const N = dishes.length, seg = 360 / N
  const wheel = useRef(null), ptr = useRef(null), card = useRef(null), angle = useRef(0), timers = useRef([]), anim = useRef(null), last = useRef(-1)
  const [phase, setPhase] = useState('idle'), [k, setK] = useState(-1), [added, fire] = useDone(1200)
  useEffect(() => () => { timers.current.forEach(clearTimeout); anim.current?.cancel() }, [])
  useEffect(() => { if (phase === 'done' && card.current && !reduced()) card.current.animate([{ opacity: 0, transform: 'translateY(16px) scale(.86)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: document.documentElement.style.getPropertyValue('--spring-pop') || 'ease-out' }) }, [phase, k])
  const spin = () => {
    if (phase === 'spinning' || N < 2) return
    let pick = Math.floor(Math.random() * N); if (pick === last.current) pick = (pick + 1 + Math.floor(Math.random() * (N - 1))) % N
    last.current = pick
    const from = angle.current, jitter = (Math.random() - 0.5) * seg * 0.5
    // Slice `pick` sits at pick*seg (clockwise from 12 o'clock); the pointer is at 12, so the wheel must end at -pick*seg.
    const rest = (((-pick * seg + jitter - from) % 360) + 360) % 360
    const to = from + 360 * 5 + rest
    angle.current = to
    tick()
    if (reduced()) { wheel.current.style.transform = `rotate(${to}deg)`; setK(pick); setPhase('done'); success(); return }
    setPhase('spinning'); setK(-1)
    anim.current = wheel.current.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: DUR, easing: EASING, fill: 'forwards' })
    anim.current.onfinish = () => { wheel.current.style.transform = `rotate(${to}deg)`; anim.current?.cancel(); setK(pick); setPhase('done'); success() }
    // A tick + pointer flick each time a slice edge passes the pointer (only once they are >= 70ms apart).
    timers.current.forEach(clearTimeout); timers.current = []
    const D = to - from, edge0 = seg - ((((from + seg / 2) % seg) + seg) % seg)
    let prev = -1e9
    for (let a = edge0; a < D; a += seg) {
      const t = inv(a / D) * DUR
      if (t - prev < 70) continue
      prev = t
      timers.current.push(setTimeout(() => { tick(); ptr.current?.animate([{ rotate: '-20deg' }, { rotate: '0deg' }], { duration: 220, easing: EASE.snap(), id: 'flapper' }) }, t))
    }
  }
  const d = k >= 0 ? dishes[k] : null, r = d && byId[d.placeId]
  return (
    <Sheet title="Can't decide?" onClose={onClose}>
      <p className="text-ui text-muted -mt-1">{N} dishes near {s.hood === 'All' ? 'you' : s.hood}. Spin and let the wheel pick.</p>
      <div className="relative mx-auto mt-5 w-full max-w-[300px] aspect-square" data-testid="spin-wheel">
        <div className="absolute inset-0 rounded-full overflow-hidden"><Wheel dishes={dishes} wheelRef={wheel} /></div>
        <span ref={ptr} className="absolute left-1/2 -top-2.5 -ml-[13px] w-[26px] h-[32px] origin-[50%_30%] z-[1]" aria-hidden>
          <svg viewBox="0 0 26 32" width="26" height="32"><path d="M13 31 L2 9 A12 12 0 1 1 24 9 Z" fill="#D92B17" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" /></svg>
        </span>
        <button onClick={spin} disabled={phase === 'spinning'} data-testid="spin-go" aria-label={phase === 'done' ? 'Spin again' : 'Spin the wheel'}
          className={`absolute left-1/2 top-1/2 -ml-[42px] -mt-[42px] w-[84px] h-[84px] rounded-full bg-accent text-white display text-[19px] tracking-wide grid place-items-center ring-[5px] ring-white disabled:opacity-100`}>
          {phase === 'idle' && <span aria-hidden data-testid="spin-halo" className="breathe absolute -inset-[11px] rounded-full border-[3px] border-accent pointer-events-none" />}
          {phase === 'spinning' ? <RotateCw size={24} className="opacity-90" /> : 'SPIN'}
        </button>
      </div>
      <div className="mt-5 min-h-[148px]" aria-live="polite">
        {d ? (
          <div ref={card} data-testid="spin-result" className="rounded-lg bg-surface p-3">
            <div className="flex items-center gap-3">
              <span className="w-16 h-16 rounded-md overflow-hidden shrink-0"><DishArt thumb iid={d.id} /></span>
              <span className="flex-1 min-w-0"><span className="eyebrow">The wheel says</span><span className="block display text-t3 leading-tight truncate" data-testid="spin-name">{d.name}</span>
                <span className="flex items-center gap-1.5 text-cap text-muted"><span className="truncate">{r.name}</span><Star size={11} className="text-gold shrink-0" fill="currentColor" aria-hidden />{rating(r.id).toFixed(1)}<span className="ml-auto font-bold text-ink tabular-nums">{money(d.price)}</span></span></span>
            </div>
            <div className="mt-3 flex gap-2">
              <button onClick={e => { if (added) return; if (missingGroup(d.id, defaultSel(d.id))) { setSheet({ type: 'options', placeId: d.placeId, itemId: d.id }); return } flyToBag(e.currentTarget); addToCart(d.placeId, d); fire(); timers.current.push(setTimeout(onClose, 520)) }} data-testid="spin-order" className={`btn btn-primary flex-1 !h-12 ${added ? '!bg-leaf' : ''}`}><Swap k={added ? 'd' : 'i'}>{added ? <><Check size={19} strokeWidth={3} className="check-pop" />In your bag</> : 'Order it'}</Swap></button>
              <button onClick={spin} data-testid="spin-again" data-fx="wheel" className="btn btn-secondary !h-12 !px-4"><RotateCw size={17} /> Spin again</button>
            </div>
            <button onClick={() => { setSheet(null); openRestaurant(d.placeId, { dish: d.id }) }} className="mt-1 w-full min-h-10 text-cap font-semibold text-muted">See {r.name}'s menu</button>
          </div>
        ) : <p className="text-center text-cap text-muted pt-10">{phase === 'spinning' ? 'Spinning…' : 'Tap SPIN'}</p>}
      </div>
    </Sheet>)
}
