import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X, Heart, ArrowLeft, Flame, ShoppingBasket } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const MAXCHIPS = 5

// Counts a number up/down to its new value (~300ms, ease-out).
function useCount(v) {
  const [d, setD] = useState(v), from = useRef(v)
  useEffect(() => {
    if (reduced() || from.current === v) { from.current = v; setD(v); return }
    const a = from.current, t0 = performance.now(); let raf
    const tick = t => { const k = Math.min(1, (t - t0) / 300), val = Math.round(a + (v - a) * (1 - (1 - k) ** 3)); from.current = val; setD(val); if (k < 1) raf = requestAnimationFrame(tick) }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [v])
  return d
}

const Chip = ({ m, r, size = 36, z, overlap, setRef }) => (
  <div ref={setRef} data-chip={m.id} className="chip rounded-full overflow-hidden shrink-0" style={{ width: size, height: size, zIndex: z, marginLeft: overlap || 0 }}>
    <DishArt mini kind={m.kind} iid={m.id} colors={r.bg} />
  </div>
)

function BigPlate({ mine, r, total }) {
  const n = mine.length, ring = n > 8 ? 7 : n, big = n <= 4, size = n === 1 ? 112 : big ? 76 : 60, R = big ? 80 : 86
  return (
    <div className="bigplate relative mx-auto mt-4 w-[272px] h-[272px] rounded-full">
      <div className="absolute inset-[18px] rounded-full bigplate-well" />
      {n === 0 && <div className="absolute inset-0 grid place-items-center text-center text-white/45 text-sm px-16">Nothing yum yet. Try another category.</div>}
      {n === 1 && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rise-in"><Chip m={mine[0]} r={r} size={size} /></div>}
      {n > 1 && mine.slice(0, ring).map((m, k) => {
        const a = -Math.PI / 2 + (k / (ring + (n > 8 ? 1 : 0))) * Math.PI * 2
        return <div key={m.id} className="absolute rise-in" style={{ left: 136 + Math.cos(a) * R - size / 2, top: 136 + Math.sin(a) * R - size / 2, animationDelay: `${k * 45}ms` }}><Chip m={m} r={r} size={size} /></div>
      })}
      {n > 8 && (() => { const a = -Math.PI / 2 + (7 / 8) * Math.PI * 2; return <div className="absolute chip rounded-full grid place-items-center bg-[#2a231d] text-sm font-extrabold" style={{ width: size, height: size, left: 136 + Math.cos(a) * R - size / 2, top: 136 + Math.sin(a) * R - size / 2 }}>+{n - 7}</div> })()}
      {n > 1 && <div className="absolute inset-0 grid place-items-center pointer-events-none"><div className="text-center"><div className="display text-[28px] font-extrabold text-[var(--gold)] leading-none tabular-nums">${total}</div><div className="text-[10px] uppercase tracking-[.18em] text-white/50 mt-1">{n} dishes</div></div></div>}
    </div>
  )
}

export default function Swipe({ r }) {
  const { s, set, setSwipe, setSheet, addMany } = useApp()
  const picks = s.picks, setPicks = v => set('picks', v), onClose = () => setSwipe(false)
  const cats = ['All', ...new Set(r.menu.map(m => m.cat))]
  const [cat, setCat] = useState('All')
  const items = r.menu.filter(m => cat === 'All' || m.cat === cat)
  const [i, setI] = useState(0)
  const [dx, setDx] = useState(0)
  const [fly, setFly] = useState(0)
  const [ghosting, setGhosting] = useState(false)
  const [addedSig, setAddedSig] = useState(null)
  const start = useRef(null)
  const rootRef = useRef(null), cardRef = useRef(null), slotRef = useRef(null), glowRef = useRef(null), chipRefs = useRef({})
  const busy = useRef(false), timer = useRef(), ghost = useRef(null), land = useRef(null), lastDir = useRef(0)
  useEffect(() => { setI(0); setDx(0) }, [cat])
  useEffect(() => () => { clearTimeout(timer.current); ghost.current?.anim.cancel(); ghost.current?.el.remove(); ghost.current = null }, [])

  const mine = (picks[r.id] || []).map(id => r.menu.find(m => m.id === id)).filter(Boolean)
  const n = mine.length
  const total = mine.reduce((a, m) => a + m.price, 0)
  const shownTotal = useCount(total)
  const shown = mine.slice(0, MAXCHIPS)
  const done = i >= items.length

  // Ghost copy of the card photo flies into the next chip slot (or the existing chip on a re-yum).
  const launch = (it, rot) => {
    const root = rootRef.current, card = cardRef.current, target = chipRefs.current[it.id] || slotRef.current
    if (!root || !card || !target) return false
    const R = root.getBoundingClientRect(), c = card.getBoundingClientRect(), t = target.getBoundingClientRect()
    const w = card.offsetWidth, h = card.offsetHeight
    const cx = c.left + c.width / 2 - R.left, cy = c.top + c.height / 2 - R.top
    const tx = t.left + t.width / 2 - R.left, ty = t.top + t.height / 2 - R.top, ts = t.width
    const mw = w * 0.4, mh = mw * 1.12, mx = cx + (tx - cx) * 0.42 + 26, my = cy + (ty - cy) * 0.3 - 18
    const el = document.createElement('div')
    el.className = 'plate-ghost'
    el.appendChild(card.firstElementChild.cloneNode(true))
    root.appendChild(el)
    const anim = el.animate([
      { width: `${w}px`, height: `${h}px`, borderRadius: '24px', transform: `translate(${cx - w / 2}px,${cy - h / 2}px) rotate(${rot}deg)`, boxShadow: '0 24px 60px rgba(0,0,0,.65)' },
      { width: `${mw}px`, height: `${mh}px`, borderRadius: '40%', transform: `translate(${mx - mw / 2}px,${my - mh / 2}px) rotate(-8deg)`, boxShadow: '0 16px 34px rgba(0,0,0,.6)', offset: 0.5 },
      { width: `${ts}px`, height: `${ts}px`, borderRadius: '50%', transform: `translate(${tx - ts / 2}px,${ty - ts / 2}px) rotate(0deg)`, boxShadow: '0 3px 8px rgba(0,0,0,.6)' },
    ], { duration: 230, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' })
    ghost.current = { el, anim }
    return true
  }

  const decide = dir => {
    if (busy.current || done) return
    busy.current = true
    const it = items[i], already = mine.some(m => m.id === it.id)
    lastDir.current = dir
    setGhosting(dir > 0 && !reduced() && launch(it, start.current != null || dx ? dx / 18 : 0))
    setFly(dir)
    timer.current = setTimeout(() => {
      if (dir > 0) { land.current = { id: it.id, already }; if (!already) setPicks(p => ({ ...p, [r.id]: [...new Set([...(p[r.id] || []), it.id])] })) }
      setI(k => k + 1); setFly(0); setDx(0); setGhosting(false); busy.current = false
    }, 230)
  }

  // 230ms+: chip lands (squash) or pulses on a re-yum, rim glows; skip -> next card enters dimmed.
  useLayoutEffect(() => {
    const L = land.current, d = lastDir.current
    land.current = null; lastDir.current = 0
    if (ghost.current) { ghost.current.anim.cancel(); ghost.current.el.remove(); ghost.current = null }
    if (reduced()) return
    if (d < 0) cardRef.current?.animate([{ filter: 'brightness(.6)' }, { filter: 'brightness(1)' }], { duration: 180, easing: 'ease-out' })
    if (!L) return
    cardRef.current?.animate([{ transform: 'scale(.94)', opacity: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' })
    const el = chipRefs.current[L.id] || slotRef.current
    el?.animate(L.already
      ? [{ transform: 'scale(1)' }, { transform: 'scale(1.3)', boxShadow: '0 0 0 2px #17130f, 0 0 0 5px rgba(255,106,31,.85)' }, { transform: 'scale(1)' }]
      : [{ transform: 'scale(1.25)' }, { transform: 'scale(.95)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: L.already ? 260 : 150, easing: 'ease-out' })
    glowRef.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 480, easing: 'ease-out' })
  }, [i])

  const down = e => { if (busy.current) return; start.current = e.clientX; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = e => { if (start.current != null) setDx(e.clientX - start.current) }
  const up = () => { if (start.current == null) return; const d = dx; Math.abs(d) > 90 ? decide(d > 0 ? 1 : -1) : setDx(0); start.current = null }

  const sig = mine.map(m => m.id).join(',')
  const added = n > 0 && addedSig === sig
  const off = fly ? fly * 520 : dx

  return (
    <div ref={rootRef} className="absolute inset-0 z-40 bg-[#0d0b09] slideup flex flex-col overflow-hidden">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between">
        <button onClick={onClose} className="w-10 h-10 grid place-items-center rounded-full bg-white/10" aria-label="back"><ArrowLeft size={22} /></button>
        <div className="text-center"><div className="display font-extrabold">{r.name}</div><div className="text-[11px] text-white/60">{done ? 'your plate' : 'swipe the menu'}</div></div>
        <div className="w-10" />
      </div>
      <div className="flex gap-2 px-4 mt-3 overflow-x-auto hide-scroll">
        {cats.map(c => <button key={c} onClick={() => setCat(c)} className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${cat === c ? 'bg-[var(--cream)] text-black' : 'bg-white/10 text-white/80'}`}>{c}</button>)}
      </div>

      {!done ? (
        <>
          <div className="relative flex-1 mx-5 mt-4 mb-3">
            {items[i + 1] && <div className="absolute inset-0 rounded-3xl overflow-hidden scale-[.94] opacity-70"><DishArt mini kind={items[i + 1].kind} iid={items[i + 1].id} colors={r.bg} /></div>}
            <div ref={cardRef} key={items[i].id} className="absolute inset-0 rounded-3xl overflow-hidden shadow-2xl bg-black select-none"
              style={{ touchAction: 'none', cursor: 'grab', opacity: ghosting ? 0 : 1, transform: ghosting ? 'none' : `translateX(${off}px) rotate(${off / 18}deg)`, transition: start.current != null || ghosting ? 'none' : 'transform .23s ease-out' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <DishArt mini kind={items[i].kind} iid={items[i].id} colors={r.bg} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
              <div className="absolute top-5 left-5 text-3xl display font-extrabold text-emerald-400 border-4 border-emerald-400 rounded-xl px-3 -rotate-12" style={{ opacity: Math.max(0, Math.min(1, dx / 90)) }}>YUM</div>
              <div className="absolute top-5 right-5 text-3xl display font-extrabold text-red-400 border-4 border-red-400 rounded-xl px-3 rotate-12" style={{ opacity: Math.max(0, Math.min(1, -dx / 90)) }}>NOPE</div>
              <div className="absolute bottom-0 inset-x-0 p-5">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="display text-3xl font-extrabold leading-tight">{items[i].name}</h3>
                  <div className="display text-2xl font-extrabold text-[var(--gold)]">${items[i].price}</div>
                </div>
                <p className="text-sm text-white/75 mt-1">{items[i].desc}</p>
                <p className="text-xs text-white/60 mt-1"><Flame size={12} className="inline -mt-0.5 text-orange-400" /> {items[i].orders} {r.unit} · {items[i].cat}</p>
              </div>
            </div>
          </div>

          <div className="plate relative mx-4 mb-3 h-[74px] shrink-0 rounded-[50%] flex items-center pl-10 pr-11" aria-label="your plate">
            <div ref={glowRef} className="plate-glow" />
            <div className="flex items-center">
              {shown.map((m, k) => <Chip key={m.id} m={m} r={r} z={k + 1} overlap={k ? -11 : 0} setRef={el => { if (el) chipRefs.current[m.id] = el; else delete chipRefs.current[m.id] }} />)}
              <div ref={slotRef} className={`shrink-0 w-9 h-9 rounded-full grid place-items-center text-[11px] font-extrabold ${n > MAXCHIPS ? 'chip bg-[#2c241d] text-white/85' : n === 0 ? 'border border-dashed border-white/25' : 'opacity-0'}`} style={{ marginLeft: n ? -11 : 0, zIndex: 9 }}>{n > MAXCHIPS ? `+${n - MAXCHIPS}` : ''}</div>
            </div>
            {n === 0
              ? <span className="ml-3 text-[13px] text-white/55">Swipe right to plate it</span>
              : <div className="ml-auto text-right leading-none"><div className="display text-[22px] font-extrabold text-[var(--gold)] tabular-nums">${shownTotal}</div><div className="text-[10px] uppercase tracking-[.16em] text-white/50 mt-1" data-testid="plate-count">{n} dish{n > 1 ? 'es' : ''}</div></div>}
          </div>

          <div className="flex items-center justify-center gap-8 pb-[max(16px,env(safe-area-inset-bottom))]">
            <button onClick={() => decide(-1)} className="w-16 h-16 rounded-full bg-white/10 grid place-items-center text-red-400 active:scale-90 transition" aria-label="skip"><X size={30} /></button>
            <button onClick={() => decide(1)} className="w-20 h-20 rounded-full bg-[var(--hot)] grid place-items-center active:scale-90 transition shadow-lg" aria-label="yum"><Heart size={36} fill="currentColor" /></button>
            <div className="w-16 text-center text-xs text-white/50 tabular-nums">{i + 1}/{items.length}</div>
          </div>
        </>
      ) : (
        <div className="flex-1 overflow-y-auto hide-scroll px-5 pt-5 pb-8">
          <h3 className="display text-2xl font-extrabold text-center">Finish your plate</h3>
          <p className="text-sm text-white/55 text-center mt-0.5">{n ? 'Remove anything you are not feeling.' : 'Your plate is empty.'}</p>
          <BigPlate mine={mine} r={r} total={total} />
          <div className="mt-5 space-y-2">
            {mine.map(m => (
              <div key={m.id} className="flex items-center gap-3 rounded-2xl p-2 bg-white/[.07] border border-white/[.06]">
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 chip"><DishArt mini kind={m.kind} iid={m.id} colors={r.bg} /></div>
                <div className="flex-1 min-w-0"><div className="font-semibold truncate">{m.name}</div><div className="text-xs text-white/50">{m.cat}</div></div>
                <div className="font-bold tabular-nums">${m.price}</div>
                <button onClick={() => setPicks(p => ({ ...p, [r.id]: p[r.id].filter(x => x !== m.id) }))} className="text-white/45 w-9 h-9 grid place-items-center rounded-full" aria-label="remove from plate"><X size={18} /></button>
              </div>
            ))}
          </div>
          {n > 0 && (added
            ? <button onClick={() => setSheet({ type: 'cart' })} className="mt-5 w-full rounded-2xl py-4 font-extrabold display text-lg flex items-center justify-center gap-2 bg-white/10 border border-emerald-400/40 text-emerald-300">On your plate ✓ · View cart</button>
            : <button onClick={() => { addMany(r.id, mine); setAddedSig(sig) }} className="mt-5 w-full rounded-2xl py-4 font-extrabold display text-lg flex items-center justify-center gap-2 shadow-[0_12px_30px_-8px_rgba(255,90,44,.6)]" style={{ background: 'linear-gradient(90deg, var(--hot), #ff8a2c)' }}><ShoppingBasket size={20} /> Add all to cart · ${total}</button>)}
          <button onClick={() => { setI(0); setCat('All') }} className="mt-3 w-full rounded-2xl py-3.5 bg-white/[.06] font-semibold text-white/80">Swipe again</button>
        </div>
      )}
    </div>
  )
}
