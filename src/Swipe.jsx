import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X, Heart, ArrowLeft, Check, ShoppingBasket } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { TOP } from './api'
import { buzz, reduced, springTo, velocity, impact } from './fx'
import { person } from './api'
import { Avatar } from './ui'
import { friendPicks } from './Friends'

const MAXCHIPS = 5

// Counts a number up/down to its new value (~300ms, ease-out). Writes the text node directly each frame
// (no React re-render of the whole deck per frame); React renders the final value, so the two always agree.
function useCount(v, ref, fmt) {
  const from = useRef(v)
  useEffect(() => {
    const node = ref.current?.firstChild
    if (reduced() || from.current === v || !node) { from.current = v; return }
    const a = from.current, t0 = performance.now(); let raf
    const tick = t => { const k = Math.min(1, (t - t0) / 300), val = Math.round(a + (v - a) * (1 - (1 - k) ** 3)); from.current = val; node.nodeValue = fmt(val); if (k < 1) raf = requestAnimationFrame(tick) }
    node.nodeValue = fmt(a); raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); from.current = v; node.nodeValue = fmt(v) }
  }, [v]) // eslint-disable-line react-hooks/exhaustive-deps
}

const Chip = ({ m, size = 36, z, overlap, setRef }) => (
  <div ref={setRef} data-chip={m.id} className="dish-chip rounded-full overflow-hidden shrink-0" style={{ width: size, height: size, zIndex: z, marginLeft: overlap || 0 }}>
    <DishArt thumb iid={m.id} />
  </div>
)

function BigPlate({ mine, total }) {
  const n = mine.length, ring = n > 8 ? 7 : n, big = n <= 4, size = n === 1 ? 112 : big ? 76 : 60, R = big ? 80 : 86
  return (
    <div className="bigplate relative mx-auto mt-4 w-[272px] h-[272px] rounded-full">
      <div className="absolute inset-[18px] rounded-full bigplate-well" />
      {n === 0 && <div className="absolute inset-0 grid place-items-center text-center text-muted text-cap px-16">Nothing on your plate yet. Try another category.</div>}
      {n === 1 && <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rise-in"><Chip m={mine[0]} size={size} /></div>}
      {n > 1 && mine.slice(0, ring).map((m, k) => {
        const a = -Math.PI / 2 + (k / (ring + (n > 8 ? 1 : 0))) * Math.PI * 2
        return <div key={m.id} className="absolute rise-in" style={{ left: 136 + Math.cos(a) * R - size / 2, top: 136 + Math.sin(a) * R - size / 2, animationDelay: `${k * 45}ms` }}><Chip m={m} size={size} /></div>
      })}
      {n > 8 && (() => { const a = -Math.PI / 2 + (7 / 8) * Math.PI * 2; return <div className="absolute dish-chip rounded-full grid place-items-center bg-raised text-cap font-extrabold" style={{ width: size, height: size, left: 136 + Math.cos(a) * R - size / 2, top: 136 + Math.sin(a) * R - size / 2 }}>+{n - 7}</div> })()}
      {n > 1 && <div className="absolute inset-0 grid place-items-center pointer-events-none"><div className="text-center"><div className="display text-[28px] leading-none tabular-nums">${total}</div><div className="eyebrow mt-1">{n} dishes</div></div></div>}
    </div>
  )
}

// Group plate result: you both swiped, friend's side reveals, matches go to the bag together.
function Together({ r, fr, mine, fpick, reveal, setReveal, addedSig, setAddedSig, addMany, setSheet, onAgain }) {
  const fid = new Set(fpick.map(m => m.id)), mid = new Set(mine.map(m => m.id))
  const both = mine.filter(m => fid.has(m.id)), onlyMe = mine.filter(m => !fid.has(m.id)), onlyFr = fpick.filter(m => !mid.has(m.id))
  const sum = a => a.reduce((x, m) => x + m.price, 0)
  const sig = both.map(m => m.id).join(',')
  const added = both.length > 0 && addedSig === 'g' + sig
  useEffect(() => { if (reveal && both.length) buzz([10, 40, 16]) }, [reveal]) // eslint-disable-line react-hooks/exhaustive-deps
  const Row = ({ m, tag }) => (
    <div className="flex items-center gap-3 rounded-md p-2 bg-raised border border-line">
      <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 dish-chip"><DishArt thumb iid={m.id} /></div>
      <div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{m.name}</div><div className="text-cap text-muted">{tag || m.cat}</div></div>
      <div className="font-bold tabular-nums">${m.price}</div>
    </div>)
  return (
    <div className="flex-1 overflow-y-auto hide-scroll px-5 pt-5 pb-8" data-testid="together">
      {!reveal ? (
        <div className="text-center pt-6">
          <div className="flex justify-center -space-x-3"><Avatar name="You" color="#3A2418" cls="w-20 h-20 text-[30px] ring-4 ring-bg" /><Avatar name={fr.name} color={fr.color} cls="w-20 h-20 text-[30px] ring-4 ring-bg" /></div>
          <h3 className="display text-t2 mt-5">{fr.name} swiped too</h3>
          <p className="text-cap text-muted mt-1">You picked {mine.length}. See what you both want.</p>
          <button onClick={() => setReveal(true)} className="btn btn-primary w-full mt-6" data-testid="reveal">Show matches</button>
        </div>
      ) : (<>
        <div className="text-center">
          <div className="eyebrow">You both want</div>
          <div className="display text-[44px] leading-none mt-1 tabular-nums rise-in">{both.length}</div>
          <p className="text-cap text-muted mt-1">{both.length ? `$${sum(both)} for the matches` : `No overlap yet. Try another category together.`}</p>
        </div>
        {both.length > 0 && <div className="mt-4 space-y-2">{both.map(m => <Row key={m.id} m={m} tag="You both picked this" />)}</div>}
        {both.length > 0 && (added
          ? <button onClick={() => setSheet({ type: 'cart' })} className="mt-4 w-full btn btn-secondary"><Check size={18} /> Matches in your bag · View bag</button>
          : <button onClick={() => { addMany(r.id, both); setAddedSig('g' + sig) }} className="mt-4 w-full btn btn-primary" data-testid="add-matches"><ShoppingBasket size={20} /> Add {both.length} match{both.length > 1 ? 'es' : ''} · ${sum(both)}</button>)}
        {onlyMe.length > 0 && <><div className="eyebrow mt-6">Only you</div><div className="mt-2 space-y-2">{onlyMe.map(m => <Row key={m.id} m={m} />)}</div></>}
        {onlyFr.length > 0 && <><div className="eyebrow mt-5">Only {fr.name}</div><div className="mt-2 space-y-2">{onlyFr.map(m => <Row key={m.id} m={m} />)}</div></>}
        <button onClick={onAgain} className="mt-4 w-full btn btn-tertiary !no-underline text-muted">Swipe again</button>
      </>)}
    </div>)
}

export default function Swipe({ r }) {
  const { s, set, back, setSheet, addMany, plateWith } = useApp()
  const fr = plateWith ? person(plateWith) : null
  const fpick = fr ? friendPicks(fr, r) : []
  const [reveal, setReveal] = useState(false)
  const picks = s.picks, setPicks = v => set('picks', v), onClose = back
  const cats = ['All', ...new Set(r.menu.map(m => m.cat))]
  const [cat, setCat] = useState('All')
  const items = r.menu.filter(m => cat === 'All' || m.cat === cat)
  const [i, setI] = useState(0)
  const dxRef = useRef(0), yumRef = useRef(null), nopeRef = useRef(null), nextRef = useRef(null)
  const [fly, setFly] = useState(0)
  const [ghosting, setGhosting] = useState(false)
  const [addedSig, setAddedSig] = useState(null)
  const start = useRef(null)
  const rootRef = useRef(null), cardRef = useRef(null), slotRef = useRef(null), glowRef = useRef(null), chipRefs = useRef({})
  const busy = useRef(false), timer = useRef(), ghost = useRef(null), land = useRef(null), lastDir = useRef(0)
  useEffect(() => { setI(0); dxRef.current = 0 }, [cat])
  useEffect(() => () => { clearTimeout(timer.current); ghost.current?.anim.cancel(); ghost.current?.el.remove(); ghost.current = null }, [])

  const mine = (picks[r.id] || []).map(id => r.menu.find(m => m.id === id)).filter(Boolean)
  const n = mine.length
  const total = mine.reduce((a, m) => a + m.price, 0)
  const totalRef = useRef(null)
  useCount(total, totalRef, x => '$' + x)
  const shown = mine.slice(0, MAXCHIPS)
  const done = i >= items.length
  // Plate finished: one firmer double pulse.
  useEffect(() => { if (done && items.length) buzz([12, 50, 18]) }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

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
      { width: `${w}px`, height: `${h}px`, borderRadius: '24px', transform: `translate(${cx - w / 2}px,${cy - h / 2}px) rotate(${rot}deg)` },
      { width: `${mw}px`, height: `${mh}px`, borderRadius: '40%', transform: `translate(${mx - mw / 2}px,${my - mh / 2}px) rotate(-8deg)`, offset: 0.5 },
      { width: `${ts}px`, height: `${ts}px`, borderRadius: '50%', transform: `translate(${tx - ts / 2}px,${ty - ts / 2}px) rotate(0deg)` },
    ], { duration: 230, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' })
    ghost.current = { el, anim }
    return true
  }

  const decide = dir => {
    if (busy.current || done) return
    busy.current = true
    if (dir > 0) buzz(8)
    const it = items[i], already = mine.some(m => m.id === it.id)
    lastDir.current = dir
    setGhosting(dir > 0 && !reduced() && launch(it, dxRef.current / 18))
    setFly(dir)
    timer.current = setTimeout(() => {
      if (dir > 0) { land.current = { id: it.id, already }; if (!already) setPicks(p => ({ ...p, [r.id]: [...new Set([...(p[r.id] || []), it.id])] })) }
      setI(k => k + 1); setFly(0); dxRef.current = 0; setGhosting(false); busy.current = false
    }, 230)
  }

  // 230ms+: chip lands (squash) or pulses on a re-yum, rim glows; skip -> next card enters dimmed.
  useLayoutEffect(() => {
    const nx = nextRef.current; if (nx) { nx.style.transform = 'translateY(8px) scale(.94)'; nx.style.opacity = '0.5' }
    const L = land.current, d = lastDir.current
    land.current = null; lastDir.current = 0
    if (ghost.current) { ghost.current.anim.cancel(); ghost.current.el.remove(); ghost.current = null }
    if (reduced()) return
    if (d < 0) cardRef.current?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' })
    if (!L) return
    cardRef.current?.animate([{ transform: 'scale(.94)', opacity: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' })
    const el = chipRefs.current[L.id] || slotRef.current
    el?.animate(L.already
      ? [{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }]
      : [{ transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: L.already ? 260 : 180, easing: 'ease-out' })
    glowRef.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 480, easing: 'ease-out' })
  }, [i])

  // The deck obeys the hand: commit at 35% of the card width OR a quick flick, fly out at the release speed,
  // spring back (a little bounce) when you let go early, and tick once when you cross the commit line.
  const vs = useRef([]), crossed = useRef(false), snapAnim = useRef(null)
  const applyDx = d => {
    dxRef.current = d
    const c = cardRef.current; if (c) c.style.transform = `translate3d(${d}px,0,0) rotate(${d / 18}deg)`
    if (yumRef.current) yumRef.current.style.opacity = String(Math.max(0, Math.min(1, d / 90)))
    if (nopeRef.current) nopeRef.current.style.opacity = String(Math.max(0, Math.min(1, -d / 90)))
    const p = Math.min(1, Math.abs(d) / thr()), n = nextRef.current
    if (n) { n.style.transform = `translateY(${8 - 8 * p}px) scale(${0.94 + 0.06 * p})`; n.style.opacity = String(0.5 + 0.5 * p) }
  }
  const [snapping, setSnapping] = useState(false)
  useEffect(() => () => snapAnim.current?.cancel(), [])
  const thr = () => (cardRef.current?.offsetWidth || 300) * 0.35
  const down = e => {
    if (busy.current) return
    snapAnim.current?.cancel(); setSnapping(false)
    start.current = e.clientX - dxRef.current; vs.current = [[performance.now(), e.clientX]]; crossed.current = false
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = e => {
    if (start.current == null) return
    const d = e.clientX - start.current
    vs.current.push([performance.now(), e.clientX]); if (vs.current.length > 12) vs.current.shift()
    const over = Math.abs(d) > thr()
    if (over !== crossed.current) { crossed.current = over; impact() }
    applyDx(d)
  }
  const up = () => {
    if (start.current == null) return
    const d = dxRef.current, v = velocity(vs.current); start.current = null
    const flick = Math.abs(v) > 0.5 && Math.sign(v) === Math.sign(d) && Math.abs(d) > 20
    if (Math.abs(d) > thr() || flick) { decide(d > 0 ? 1 : -1); return }
    setSnapping(true)
    snapAnim.current = springTo(d, 0, { v0: v, duration: 0.4, bounce: 0.2 }, (x, end) => { applyDx(x); if (end) setSnapping(false) })
  }

  const sig = mine.map(m => m.id).join(',')
  const added = n > 0 && addedSig === sig
  const off = fly ? fly * Math.max(520, (typeof innerWidth === 'number' ? innerWidth : 400) * 1.2) : 0

  return (
    <div ref={rootRef} data-page={`/r/${r.id}/swipe`} className="absolute inset-0 z-40 bg-bg flex flex-col overflow-hidden">
      <div className="px-4 pt-[max(12px,env(safe-area-inset-top))] flex items-center justify-between">
        <button onClick={onClose} className="icon-btn-flat" aria-label="Back to menu"><ArrowLeft size={21} /></button>
        <div className="text-center"><div className="display text-[17px]">{r.name}</div><div className="text-mini text-muted">{done ? (fr ? `You and ${fr.name}` : 'Your plate') : `${Math.min(i + 1, items.length)} of ${items.length}${fr ? ' · with ' + fr.name : ''}`}</div></div>
        <div className="w-11" />
      </div>
      <div className="flex gap-2 px-4 mt-3 py-1 overflow-x-auto hide-scroll">
        {cats.map(c => <button key={c} onClick={() => setCat(c)} aria-pressed={cat === c} className="chip">{c}</button>)}
      </div>

      {!done ? (
        <>
          <div className="relative flex-1 mx-5 mt-4 mb-3">
            {items[i + 1] && <div ref={nextRef} className="absolute inset-0 rounded-lg overflow-hidden" style={{ transform: 'translateY(8px) scale(.94)', opacity: 0.5 }}><DishArt mini iid={items[i + 1].id} /></div>}
            <div ref={cardRef} key={items[i].id} className="absolute inset-0 rounded-lg overflow-hidden bg-raised select-none"
              style={{ touchAction: 'none', cursor: 'grab', opacity: ghosting ? 0 : 1, transform: ghosting ? 'none' : `translateX(${off}px) rotate(${off / 18}deg)`, transition: start.current != null || ghosting || snapping ? 'none' : 'transform .25s var(--ease-app)' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <DishArt mini iid={items[i].id} />
              <div className="absolute inset-0 scrim" />
              <div className="absolute top-5 left-5 text-[28px] display text-white bg-accent rounded-sm px-3 -rotate-12" ref={yumRef} style={{ opacity: 0 }}>YUM</div>
              <div className="absolute top-5 right-5 text-[28px] display text-bg bg-ink rounded-sm px-3 rotate-12" ref={nopeRef} style={{ opacity: 0 }}>NOPE</div>
              <div className="absolute bottom-0 inset-x-0 p-5">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="display text-t1 text-white">{items[i].name}</h3>
                  <div className="display text-t2 tabular-nums text-white">${items[i].price}</div>
                </div>
                <p className="text-ui text-white/80 mt-1">{items[i].desc}</p>
                <p className="text-cap text-white/60 mt-1">{items[i].cat}{TOP[r.id] === items[i].id ? ' · Most ordered' : ''}</p>
              </div>
            </div>
          </div>

          <div className="plate relative mx-4 mb-3 h-[68px] shrink-0 rounded-full flex items-center pl-10 pr-11" aria-label="your plate">
            <div ref={glowRef} className="plate-glow" />
            <div className="flex items-center">
              {shown.map((m, k) => <Chip key={m.id} m={m} z={k + 1} overlap={k ? -11 : 0} setRef={el => { if (el) chipRefs.current[m.id] = el; else delete chipRefs.current[m.id] }} />)}
              <div ref={slotRef} className={`shrink-0 w-9 h-9 rounded-full grid place-items-center text-mini font-extrabold ${n > MAXCHIPS ? 'dish-chip bg-raised text-ink' : n === 0 ? 'bg-accent/10 text-accent' : 'opacity-0'}`} style={{ marginLeft: n ? -11 : 0, zIndex: 9 }}>{n > MAXCHIPS ? `+${n - MAXCHIPS}` : ''}</div>
            </div>
            {n === 0
              ? <span className="ml-3 text-cap text-muted font-semibold">Swipe right to plate it</span>
              : <div className="ml-auto text-right leading-none"><div ref={totalRef} className="display text-[22px] tabular-nums">{'$' + total}</div><div className="eyebrow mt-1" data-testid="plate-count">{n} dish{n > 1 ? 'es' : ''}</div></div>}
          </div>

          <div className="flex items-center justify-center gap-8 pb-[max(16px,env(safe-area-inset-bottom))]">
            <button onClick={() => decide(-1)} className="w-16 h-16 rounded-full bg-surface grid place-items-center text-ink" aria-label="skip"><X size={28} /></button>
            <button onClick={() => decide(1)} className={`w-20 h-20 rounded-full bg-accent text-white grid place-items-center ${i === 0 && !fly ? 'pulse' : ''}`} aria-label="yum"><Heart size={34} fill="currentColor" /></button>
            <div className="w-16" />
          </div>
        </>
      ) : (
        fr ? <Together r={r} fr={fr} mine={mine} fpick={fpick} reveal={reveal} setReveal={setReveal} addedSig={addedSig} setAddedSig={setAddedSig} addMany={addMany} setSheet={setSheet} onAgain={() => { setI(0); setCat('All'); setReveal(false) }} /> :
        <div className="flex-1 overflow-y-auto hide-scroll px-5 pt-5 pb-8">
          <h3 className="display text-t2 text-center">Finish your plate</h3>
          <p className="text-cap text-muted text-center mt-1">{n ? 'Remove anything you are not feeling.' : 'Your plate is empty.'}</p>
          <BigPlate mine={mine} total={total} />
          <div className="mt-5 space-y-2">
            {mine.map(m => (
              <div key={m.id} className="flex items-center gap-3 rounded-md p-2 bg-raised">
                <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 dish-chip"><DishArt thumb iid={m.id} /></div>
                <div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{m.name}</div><div className="text-cap text-muted">{m.cat}</div></div>
                <div className="font-bold tabular-nums">${m.price}</div>
                <button onClick={() => setPicks(p => ({ ...p, [r.id]: p[r.id].filter(x => x !== m.id) }))} className="text-muted w-10 h-10 grid place-items-center rounded-full" aria-label="remove from plate"><X size={18} /></button>
              </div>
            ))}
          </div>
          {n > 0 && (added
            ? <button onClick={() => setSheet({ type: 'cart' })} className="mt-5 w-full btn btn-secondary"><Check size={18} /> On your plate · View cart</button>
            : <button onClick={() => { addMany(r.id, mine); setAddedSig(sig) }} className="mt-5 w-full btn btn-primary"><ShoppingBasket size={20} /> Add all to cart · ${total}</button>)}
          <button onClick={() => { setI(0); setCat('All') }} className="mt-1 w-full btn btn-tertiary !no-underline text-muted">Swipe again</button>
        </div>
      )}
    </div>
  )
}
