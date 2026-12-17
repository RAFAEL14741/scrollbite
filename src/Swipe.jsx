import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { X, Minus, Plus } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { TOP } from './api'
import { buzz, reduced, springTo, velocity, impact } from './fx'
import { person } from './api'
import { Avatar, Icon, IconButton, Button, Chip, PlaceName } from './ui'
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

const DishChip = ({ m, size = 36, z, overlap, setRef }) => (
  <div ref={setRef} data-chip={m.id} className="dish-chip rounded-full overflow-hidden shrink-0" style={{ width: size, height: size, zIndex: z, marginLeft: overlap || 0 }}>
    <DishArt thumb iid={m.id} />
  </div>
)

// What this would cost: total, and a per-person split. Information only (you pay at the counter).
function CostCard({ total, n, r }) {
  const [who, setWho] = useState(1)
  const each = Math.ceil((total / who) * 100) / 100
  const fmt = v => '$' + (Number.isInteger(v) ? v : v.toFixed(2))
  return (
    <div className="mt-5 relative rounded-lg bg-surface px-5 py-4">
      <div aria-hidden className="absolute inset-[5px] rounded-[10px] border-[1.5px] pointer-events-none" style={{ borderColor: r.accent }} />
      <div className="relative">
        <div className="eyebrow">What this would cost</div>
        <div className="mt-1 flex items-baseline justify-between gap-3"><div className="display text-[44px] leading-[48px] tabular" data-testid="plate-total">{fmt(total)}</div><div className="text-cap text-muted">{n} dish{n === 1 ? '' : 'es'}, before tax</div></div>
        <div className="mt-3 pt-3 border-t-[1.5px] border-dashed border-line flex items-center gap-2">
          <span className="flex-1 min-w-0 text-[14px] font-semibold">{who === 1 ? 'Just me' : <>Split {who} ways: <b className="tabular">{fmt(each)}</b> each</>}</span>
          <button type="button" onClick={() => setWho(w => Math.max(1, w - 1))} disabled={who <= 1} aria-label="One fewer person" className="w-11 h-11 rounded-md border-[1.5px] border-line grid place-items-center disabled:opacity-40"><Minus size={18} /></button>
          <span className="w-5 text-center font-bold tabular" aria-live="polite">{who}</span>
          <button type="button" onClick={() => setWho(w => Math.min(8, w + 1))} disabled={who >= 8} aria-label="One more person" className="w-11 h-11 rounded-md border-[1.5px] border-line grid place-items-center disabled:opacity-40"><Plus size={18} /></button>
        </div>
      </div>
    </div>)
}

// Group plate result: you both swiped, friend's side reveals. Matches are what you both want to try.
function Together({ fr, mine, fpick, reveal, setReveal, onAgain }) {
  const fid = new Set(fpick.map(m => m.id)), mid = new Set(mine.map(m => m.id))
  const both = mine.filter(m => fid.has(m.id)), onlyMe = mine.filter(m => !fid.has(m.id)), onlyFr = fpick.filter(m => !mid.has(m.id))
  const sum = a => a.reduce((x, m) => x + m.price, 0)
  useEffect(() => { if (reveal && both.length) buzz([10, 40, 16]) }, [reveal]) // eslint-disable-line react-hooks/exhaustive-deps
  const Row = ({ m, tag }) => (
    <div className="flex items-center gap-3 rounded-lg p-2 bg-surface">
      <div className="w-12 h-12 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
      <div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{m.name}</div><div className="text-cap text-muted">{tag || m.cat}</div></div>
      <div className="font-bold tabular-nums">${m.price}</div>
    </div>)
  return (
    <div className="flex-1 overflow-y-auto hide-scroll px-5 pt-5 pb-8" data-testid="together">
      {!reveal ? (
        <div className="text-center pt-6">
          <div className="flex justify-center -space-x-3"><Avatar name="You" color="#3A3631" size={80} ring /><Avatar name={fr.name} color={fr.color} size={80} ring /></div>
          <h3 className="display text-t2 mt-5">{fr.name} swiped too</h3>
          <p className="text-cap text-muted mt-1">You picked {mine.length}. See what you both want.</p>
          <Button full className="mt-6" onClick={() => setReveal(true)} data-testid="reveal">Show matches</Button>
        </div>
      ) : (<>
        <div className="text-center">
          <div className="eyebrow">You both want</div>
          <div className="display text-[44px] leading-none mt-1 tabular-nums rise-in">{both.length}</div>
          <p className="text-cap text-muted mt-1">{both.length ? `About $${sum(both)} for all of them` : `No overlap yet. Try another category together.`}</p>
        </div>
        {both.length > 0 && <div className="mt-4 space-y-2">{both.map(m => <Row key={m.id} m={m} tag="You both picked this" />)}</div>}
        {onlyMe.length > 0 && <><div className="eyebrow mt-6">Only you</div><div className="mt-2 space-y-2">{onlyMe.map(m => <Row key={m.id} m={m} />)}</div></>}
        {onlyFr.length > 0 && <><div className="eyebrow mt-5">Only {fr.name}</div><div className="mt-2 space-y-2">{onlyFr.map(m => <Row key={m.id} m={m} />)}</div></>}
        <Button full variant="outline" className="mt-5" onClick={onAgain}>Swipe again</Button>
      </>)}
    </div>)
}

export default function Swipe({ r }) {
  const { s, set, back, plateWith } = useApp()
  const fr = plateWith ? person(plateWith) : null
  const fpick = fr ? friendPicks(fr, r) : []
  const [reveal, setReveal] = useState(false)
  const picks = s.wantToTry, setPicks = v => set('wantToTry', v), onClose = back
  const cats = ['All', ...new Set(r.menu.map(m => m.cat))]
  const [cat, setCat] = useState('All')
  const items = r.menu.filter(m => cat === 'All' || m.cat === cat)
  const [i, setI] = useState(0)
  const dxRef = useRef(0), yumRef = useRef(null), nopeRef = useRef(null), nextRef = useRef(null)
  const [fly, setFly] = useState(0)
  const [ghosting, setGhosting] = useState(false)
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

  const off = fly ? fly * Math.max(520, (typeof innerWidth === 'number' ? innerWidth : 400) * 1.2) : 0

  return (
    <div ref={rootRef} className="absolute inset-0 wide:inset-x-[max(0px,calc((100%-560px)/2))] wide:border-x wide:border-hair bg-bg flex flex-col overflow-hidden land:grid land:grid-cols-[minmax(0,1fr)_minmax(0,340px)] land:grid-rows-[auto_minmax(0,1fr)_auto_auto]">
      <div aria-hidden className="absolute inset-x-1.5 top-1.5 bottom-1.5 rounded-[16px] border-[1.5px] pointer-events-none z-10" style={{ borderColor: r.accent }} />
      <div className="px-5 pt-[max(20px,env(safe-area-inset-top))] flex items-center gap-3 land:col-start-1 land:row-start-1 land:pt-3">
        <IconButton label="Back to menu" onClick={onClose} data-fx="back"><Icon.Back size={22} /></IconButton>
        <div className="min-w-0 flex-1"><PlaceName place={r} as="div" size="sm" tone="accent" className="truncate" /><div className="text-cap text-muted truncate">{fr ? `With ${fr.name}` : done ? 'What this would cost' : 'Swipe right to want to try'}</div></div>
      </div>
      <div className="flex gap-2 px-5 mt-3 py-1 overflow-x-auto hide-scroll shrink-0 land:col-start-2 land:row-start-1 land:mt-3 land:pr-6">
        {cats.map(c => <Chip key={c} on={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}
      </div>

      {!done ? (
        <>
          <div className="relative flex-1 mx-5 mt-4 mb-3 min-h-0 land:col-start-1 land:row-start-2 land:row-span-3 land:mt-2 land:mb-5">
            {items[i + 1] && <div ref={nextRef} className="absolute inset-0 rounded-lg overflow-hidden border border-hair" style={{ transform: 'translateY(8px) scale(.94)', opacity: 0.5 }}><DishArt mini iid={items[i + 1].id} /></div>}
            <div ref={cardRef} key={items[i].id} className="absolute inset-0 rounded-lg overflow-hidden bg-raised select-none"
              style={{ touchAction: 'none', cursor: 'grab', opacity: ghosting ? 0 : 1, transform: ghosting ? 'none' : `translateX(${off}px) rotate(${off / 18}deg)`, transition: start.current != null || ghosting || snapping ? 'none' : 'transform .25s var(--ease-app)' }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              <DishArt mini iid={items[i].id} />
              <div className="absolute inset-0 scrim" />
              <div className="absolute top-5 left-5 text-[17px] display text-on-gold bg-gold rounded-sm px-3 py-1 -rotate-6 border-2 border-cream" ref={yumRef} style={{ opacity: 0 }}>WANT TO TRY</div>
              <div className="absolute top-5 right-5 text-[17px] display text-bg bg-cream rounded-sm px-3 py-1 rotate-6" ref={nopeRef} style={{ opacity: 0 }}>SKIP</div>
              <div className="absolute bottom-0 inset-x-0 p-5">
                <div className="flex items-end justify-between gap-3">
                  <h3 className="display text-t2 text-ink min-w-0 break-words">{items[i].name}</h3>
                  <div className="display text-t3 tabular-nums text-ink shrink-0">${items[i].price}</div>
                </div>
                <p className="text-ui text-soft mt-1">{items[i].desc}</p>
                <p className="text-cap text-soft mt-1">{items[i].cat}{TOP[r.id] === items[i].id ? ' · Popular here' : ''}</p>
              </div>
            </div>
          </div>

          <button type="button" disabled={n === 0} onClick={() => setI(items.length)} className="plate relative mx-5 mb-3 h-[68px] shrink-0 rounded-lg flex items-center pl-5 pr-4 text-left w-[calc(100%-40px)] land:col-start-2 land:row-start-3 land:mx-0 land:w-[calc(100%-24px)]" aria-label={n ? `Your plate, ${n} dish${n > 1 ? 'es' : ''}, about $${total}. See what it would cost` : 'Your plate is empty'}>
            <div ref={glowRef} className="hidden" />
            <div className="flex items-center">
              {shown.map((m, k) => <DishChip key={m.id} m={m} z={k + 1} overlap={k ? -11 : 0} setRef={el => { if (el) chipRefs.current[m.id] = el; else delete chipRefs.current[m.id] }} />)}
              <div ref={slotRef} className={`shrink-0 w-9 h-9 rounded-full grid place-items-center text-mini font-extrabold ${n > MAXCHIPS ? 'dish-chip bg-raised text-ink' : n === 0 ? 'bg-gold/10 text-gold' : 'opacity-0'}`} style={{ marginLeft: n ? -11 : 0, zIndex: 9 }}>{n > MAXCHIPS ? `+${n - MAXCHIPS}` : ''}</div>
            </div>
            {n === 0
              ? <span className="ml-3 text-cap text-muted font-semibold">Dishes you want to try collect here</span>
              : <div className="ml-auto text-right leading-none"><div ref={totalRef} className="display text-[22px] tabular-nums">{'$' + total}</div><div className="eyebrow mt-1" data-testid="plate-count">{n} dish{n > 1 ? 'es' : ''} · see cost</div></div>}
          </button>

          <div className="flex items-center justify-center gap-3 px-5 pb-[max(22px,env(safe-area-inset-bottom))] shrink-0 land:col-start-2 land:row-start-4 land:pl-0 land:pr-6 land:pb-5">
            <Button variant="outline" className="w-[38%]" onClick={() => decide(-1)} aria-label="skip" icon={<X size={22} />}>Skip</Button>
            <Button className="flex-1" onClick={() => decide(1)} aria-label="want to try" icon={<Icon.Save size={22} />}>Want to try</Button>
          </div>
        </>
      ) : (
        fr ? <Together fr={fr} mine={mine} fpick={fpick} reveal={reveal} setReveal={setReveal} onAgain={() => { setI(0); setCat('All'); setReveal(false) }} /> :
        <div className="flex-1 overflow-y-auto hide-scroll px-5 pt-4 pb-8 land:col-span-2 land:row-start-2 land:row-span-3">
          <h3 className="display text-t3">Your plate</h3>
          <p className="text-cap text-muted mt-1">{n ? 'Dishes you want to try here. Remove anything you are not feeling.' : 'Nothing here yet. Swipe right on a dish you want to try.'}</p>
          {n > 0 && <CostCard total={total} n={n} r={r} />}
          <div className="mt-4 space-y-2">
            {mine.map(m => (
              <div key={m.id} className="flex items-center gap-3 rounded-lg p-2 bg-surface">
                <div className="w-12 h-12 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
                <div className="flex-1 min-w-0"><div className="text-ui font-semibold truncate">{m.name}</div><div className="text-cap text-muted">{m.cat}</div></div>
                <div className="font-bold tabular-nums">${m.price}</div>
                <button onClick={() => setPicks(p => ({ ...p, [r.id]: p[r.id].filter(x => x !== m.id) }))} className="text-muted w-11 h-11 grid place-items-center" aria-label={`Remove ${m.name} from your plate`}><X size={18} /></button>
              </div>
            ))}
          </div>
          {n > 0 && <p className="mt-4 text-cap text-muted">A preview from the menu prices. You pay at the counter.</p>}
          <Button full variant="outline" className="mt-4" onClick={() => { setI(0); setCat('All') }}>Swipe again</Button>
        </div>
      )}
    </div>
  )
}
