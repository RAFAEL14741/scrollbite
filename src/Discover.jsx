import { useEffect, useMemo, useRef, useState } from 'react'
import { Heart, Star, Plus, ArrowRight, Search, X, ShoppingCart, Clock, Tag, Check, History, TrendingUp, Store, ChevronRight, ChevronDown, RotateCw } from 'lucide-react'
import { useApp } from './store'
import { Rating, Stars, Section, useTaps } from './ui'
import { CUISINES, ALL_DISHES, ETA, HEALTHY, DIETS, GIFT, dietOk, dealFor, RESTAURANTS, byId, TOP, reviewsSync } from './api'
import { HOURS, openState } from './hours'
import { THUMB } from './photos'
import { buzz, flyToBag } from './fx'
import { usePull, PullIndicator } from './pull'
import DishArt from './DishArt'
import { FriendsRow } from './Friends'
import { usePeek } from './interact'
import { PollCard, livePolls } from './Polls'
import { Badge, Swap, useDone, useOnChange, pop, burst } from './motion'
import { missingGroup, defaultSel } from './options'
import { success } from './fx'

const Pill = ({ on, onClick, children, ...p }) => <button onClick={onClick} aria-pressed={!!on} {...p} className="chip">{children}</button>

// Hand-picked lists. Each one is a plain filter over the dishes, so counts are always real.
const COLLECTIONS = [
  { id: 'under10', title: 'Under $10', sub: 'Snacks, sides, coffee', iid: 'a5', test: d => d.price < 10 && byId[d.placeId].category !== 'salons' },
  { id: 'late', title: 'Late night', sub: 'Open past 10pm', iid: 'r4', test: d => HOURS[d.placeId][1] > 22 },
  { id: 'healthy', title: 'Healthy picks', sub: 'Bowls, fish, lighter plates', iid: 't3', test: d => HEALTHY.has(d.id) },
  { id: 'date', title: 'Date night', sub: 'Sit-down spots, $$ and up', iid: 'v1', test: d => ['grill', 'sushilane', 'rowhome'].includes(d.placeId) },
]
const TRENDING = [['Smash burger', 'g1'], ['Acai', 't1'], ['Salmon roll', 'a1'], ['Old fashioned', 'r1'], ['Croissant', 'b4'], ['Wings', 'v2']]
const words = t => t.toLowerCase().split(/\s+/).filter(Boolean)
const hay = d => { const r = byId[d.placeId]; return (d.name + ' ' + r.name + ' ' + r.cuisine + ' ' + d.desc + ' ' + r.tags.join(' ')).toLowerCase() }
// Every typed word must start a word in the text ("sal" finds salmon and salt, not "pretzels al").
const matches = (text, q) => { const ws = text.split(/[^a-z0-9$]+/); return words(q).every(w => ws.some(x => x.startsWith(w))) }
// Bold the typed part of a suggestion.
function Hi({ text, q }) {
  const i = text.toLowerCase().indexOf(q.trim().toLowerCase())
  if (!q.trim() || i < 0) return text
  return <>{text.slice(0, i)}<b className="font-bold text-ink">{text.slice(i, i + q.trim().length)}</b>{text.slice(i + q.trim().length)}</>
}
const seeded = (list, n) => { if (!n) return list; const a = [...list]; for (let i = 0; i < n % a.length; i++) a.push(a.shift()); return a }

// Tap opens the place (its photo morphs into the place hero); double-tap the photo saves the dish.
function useDishTap(d) {
  const { set, say, openRestaurant } = useApp()
  const photo = useRef(null)
  const save = () => { set('picks', p => ({ ...p, [d.placeId]: [...new Set([...(p[d.placeId] || []), d.id])] })); buzz(8); say(`${d.name} saved to your dishes`) }
  const { onClick, heart } = useTaps(() => openRestaurant(d.placeId, { dish: d.id, from: photo.current }), save)
  return { photo, onClick, heart }
}

// The one hero rail: tall dish photos, numbered.
function HeroCard({ d, n }) {
  const { rating } = useApp()
  const { photo, onClick, heart } = useDishTap(d)
  const peek = usePeek(d.placeId, d.id)
  const r = byId[d.placeId]
  return (
    <button {...peek} onClick={onClick} className="snap-start shrink-0 w-[272px] h-[340px] relative rounded-lg overflow-hidden text-left" data-testid="hero-card">
      <span ref={photo} data-photo className="absolute inset-0"><DishArt mini iid={d.id} /></span>
      <span className="absolute inset-0 scrim" />
      <span className="absolute left-3 top-3 h-8 min-w-8 px-2 rounded-full bg-white/92 grid place-items-center display text-[15px] text-ink tabular-nums" style={{ background: 'rgb(255 255 255 / .92)' }}>{String(n).padStart(2, '0')}</span>
      <span className="absolute inset-x-4 bottom-4">
        <span className="block display text-t2 text-white">{d.name}</span>
        <span className="mt-1.5 flex items-center gap-2 text-cap text-white/85"><span className="truncate">{r.name}</span><Rating v={rating(r.id)} /><span className="ml-auto font-semibold tabular-nums">${d.price}</span></span>
      </span>
      {heart}
    </button>)
}

// Chart row: rank, photo, name. Used for "Popular" and search results.
function DishRow({ d, rank }) {
  const { rating } = useApp()
  const { photo, onClick, heart } = useDishTap(d)
  const peek = usePeek(d.placeId, d.id)
  const r = byId[d.placeId]
  return (
    <button {...peek} onClick={onClick} className="w-full flex items-center gap-3 px-4 py-2.5 text-left">
      {rank != null && <span className="w-7 display text-t3 text-muted tabular-nums text-right shrink-0">{rank}</span>}
      <span ref={photo} data-photo className="relative w-16 h-16 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={d.id} />{heart}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-ui font-semibold leading-tight truncate">{d.name}</span>
        <span className="mt-0.5 flex items-center gap-1.5 text-cap text-muted"><span className="truncate">{r.name}</span><span aria-hidden>·</span><Rating v={rating(r.id)} cls="text-ink" /></span>
        {TOP[d.placeId] === d.id && <span className="block text-mini font-bold uppercase tracking-wide text-accent mt-0.5">Most ordered</span>}
      </span>
      <span className="text-ui font-semibold tabular-nums">${d.price}</span>
    </button>)
}

// Product card (2-up grid): photo, badge, heart, name, place, rating + time, price, round +.
function ProductCard({ d }) {
  const { s, set, say, rating, addToCart, openRestaurant } = useApp()
  const r = byId[d.placeId]
  const on = (s.picks[d.placeId] || []).includes(d.id)
  const peek = usePeek(d.placeId, d.id)
  const hi = useRef(null), [added, fire] = useDone(1200)
  useOnChange(on, (p, v) => { if (v) { pop(hi.current, 1.3); burst(hi.current, { r: 20 }) } else pop(hi.current, 0.82) })
  const heart = () => { set('picks', p => { const cur = p[d.placeId] || []; return { ...p, [d.placeId]: cur.includes(d.id) ? cur.filter(x => x !== d.id) : [...cur, d.id] } }); buzz(6); say(on ? 'Removed from your dishes' : `${d.name} saved to your dishes`) }
  return (
    <article className="relative bg-raised rounded-md card-shadow p-2.5 text-left" data-testid="product-card">
      <button {...peek} onClick={() => openRestaurant(d.placeId, { dish: d.id })} aria-label={`${d.name} from ${r.name}`} className="block w-full text-left">
        <span className="relative block aspect-[5/4] rounded-sm overflow-hidden"><DishArt thumb iid={d.id} />
          {TOP[d.placeId] === d.id && <span className="absolute left-2 top-2 h-6 px-2.5 rounded-full bg-brown text-white text-mini font-bold tracking-wide grid place-items-center">BESTSELLER</span>}
        </span>
        <span className="block mt-2.5 text-ui font-bold leading-tight line-clamp-1">{d.name}</span>
        <span className="block text-cap text-muted line-clamp-1 mt-0.5">{r.name}</span>
        <span className="mt-1 flex items-center gap-1 text-cap"><Star size={12} className="text-gold" fill="currentColor" aria-hidden /><b className="font-bold">{rating(r.id).toFixed(1)}</b>{ETA[r.id] && <span className="text-muted">· {ETA[r.id]} min</span>}</span>
      </button>
      <button onClick={heart} aria-pressed={on} aria-label={on ? `remove ${d.name} from your dishes` : `save ${d.name}`} className="absolute right-4 top-4 w-9 h-9 rounded-full grid place-items-center card-shadow" style={{ background: 'rgb(255 255 255 / .95)' }}><Heart ref={hi} size={18} fill={on ? '#D63E1E' : 'none'} color={on ? '#D63E1E' : '#2B1D14'} /></button>
      <div className="mt-1.5 flex items-center justify-between"><span className="display text-[20px] tabular-nums">${d.price}</span>
        <button onClick={e => { const ok = !missingGroup(d.id, defaultSel(d.id)); if (ok) flyToBag(e.currentTarget); addToCart(d.placeId, d); if (ok) fire() }} aria-label={`add ${d.name} to cart`} data-added={added || undefined} className={`w-10 h-10 rounded-full text-white grid place-items-center ${added ? 'bg-leaf' : 'bg-accent'}`}><Swap k={added ? 'd' : 'p'} cls="grid place-items-center">{added ? <Check size={19} strokeWidth={3} className="check-pop" /> : <Plus size={20} strokeWidth={2.8} />}</Swap></button></div>
    </article>)
}

// Collection block: a big dish photo with the list name on it.
function CollectionBlock({ c, n, on, toggle, shape }) {
  const thumbs = ALL_DISHES.filter(d => c.test(d) && d.id !== c.iid).slice(0, 3)
  return (
    <button onClick={toggle} aria-pressed={on} aria-label={`${c.title} collection`} className={`relative rounded-lg overflow-hidden text-left ${shape}`}>
      <DishArt mini iid={c.iid} /><span className="absolute inset-0 scrim" />
      {on && <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-accent text-white grid place-items-center"><Check size={15} strokeWidth={3} /></span>}
      <span className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3">
        <span className="min-w-0"><span className="block display text-t2 text-white">{c.title}</span><span className="block text-cap text-white/80 mt-0.5">{c.sub} · {n} dishes</span></span>
        {shape.includes('aspect-[16') && <span className="flex shrink-0">{thumbs.map((d, k) => <span key={d.id} className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-bg" style={{ marginLeft: k ? -10 : 0 }}><DishArt thumb iid={d.id} /></span>)}</span>}
      </span>
    </button>)
}

// Static little wheel for the Spin entry (same colours as the real one).
const MiniWheel = () => (
  <svg viewBox="-24 -24 48 48" width="48" height="48" aria-hidden className="shrink-0">
    {Array.from({ length: 8 }, (_, i) => { const a0 = (i * 45 - 22.5) * Math.PI / 180, a1 = (i * 45 + 22.5) * Math.PI / 180; return <path key={i} d={`M0 0 L${23 * Math.sin(a0)} ${-23 * Math.cos(a0)} A23 23 0 0 1 ${23 * Math.sin(a1)} ${-23 * Math.cos(a1)} Z`} fill={i % 2 ? '#FBF4EA' : '#3A2418'} /> })}
    <circle r="23" fill="none" stroke="#3A2418" strokeWidth="2" /><circle r="8" fill="#D92B17" stroke="#fff" strokeWidth="2" />
  </svg>)

export default function Discover() {
  const { s, set, say, setSheet, openRestaurant, cartCount, rating, now } = useApp()
  const [q, setQ] = useState('')
  const [cu, setCu] = useState('all')
  const [col, setCol] = useState(null)
  const [f, setF] = useState({ deals: false, healthy: false, fast: false, top: false, price: 0 })
  const [dietOpen, setDietOpen] = useState(false)
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(-1)
  const [spin, setSpin] = useState(0)
  const rootRef = useRef(null), boxRef = useRef(null), inputRef = useRef(null)
  const { pull, busy, drag } = usePull(rootRef, () => { setSpin(n => n + 1); say('Updated just now') })
  const flip = k => setF(o => ({ ...o, [k]: !o[k] }))
  const priceLbl = ['Dish price', 'Under $10', 'Under $15'][f.price], priceMax = [Infinity, 10, 15][f.price]
  const C = COLLECTIONS.find(c => c.id === col)
  const active = q.trim() || cu !== 'all' || col || f.deals || f.healthy || f.fast || f.top || f.price || s.diet.length
  const results = useMemo(() => ALL_DISHES.filter(d => {
    const r = byId[d.placeId]
    return (!q.trim() || matches(hay(d), q))
      && (cu === 'all' || r.cuisine === cu) && (!C || C.test(d)) && (!f.deals || dealFor(r.id, s)) && (!f.healthy || HEALTHY.has(d.id))
      && (!f.fast || (ETA[r.id] && ETA[r.id] <= 30)) && (!f.top || rating(r.id) >= 4.8) && d.price <= priceMax && dietOk(d.id, s.diet)
      && (s.hood === 'All' || r.hood === s.hood)
  }).sort((a, b) => q.trim() ? matches(b.name.toLowerCase(), q) - matches(a.name.toLowerCase(), q) : 0), [q, cu, col, f, s]) // eslint-disable-line react-hooks/exhaustive-deps
  // Hero rail = each place's signature dish (best rated first). Chart = the next most ordered dishes, no repeats.
  const heroes = RESTAURANTS.filter(r => r.category !== 'salons').sort((a, b) => rating(b.id) - rating(a.id)).map(r => ALL_DISHES.find(d => d.id === TOP[r.id])).filter(d => dietOk(d.id, s.diet)).slice(0, 6)
  const popular = seeded([...ALL_DISHES].filter(d => byId[d.placeId].category !== 'salons' && dietOk(d.id, s.diet) && !heroes.includes(d)).sort((a, b) => b.orders - a.orders).slice(0, 8), spin * 3)
  // Best 5-star line per place, rotated on refresh.
  const quotes = seeded(RESTAURANTS.map(r => ({ ...[...reviewsSync(r.id)].filter(x => x.stars === 5).sort((a, b) => b.helpful - a.helpful)[0], placeId: r.id })).filter(x => x.text), spin).slice(0, 3)

  // Suggestions while typing: dishes, places, cuisines.
  const t = q.trim()
  const sug = !t ? [] : [
    ...ALL_DISHES.filter(d => matches(d.name.toLowerCase(), t) && dietOk(d.id, s.diet)).slice(0, 4).map(d => ({ key: 'd' + d.id, kind: 'Dish', title: d.name, sub: `${byId[d.placeId].name} · $${d.price}`, iid: d.id, go: () => openRestaurant(d.placeId) })),
    ...RESTAURANTS.filter(r => matches((r.name + ' ' + r.cuisine + ' ' + r.tags.join(' ')).toLowerCase(), t)).slice(0, 3).map(r => ({ key: 'p' + r.id, kind: 'Place', title: r.name, sub: `${r.cuisine} · ${r.hood} · ${openState(r.id, now).label}`, icon: Store, go: () => openRestaurant(r.id) })),
    ...CUISINES.filter(c => c.iid && matches(c.label.toLowerCase(), t)).slice(0, 2).map(c => ({ key: 'c' + c.id, kind: 'Cuisine', title: c.label, sub: 'See every dish', iid: c.iid, go: () => { setCu(c.id); setQ('') } })),
  ]
  const recents = s.recent
  const showPanel = open && (t ? sug.length > 0 : true)
  useEffect(() => { if (showPanel && rootRef.current) rootRef.current.scrollTop = 0 }, [showPanel])
  const remember = text => { const x = text.trim().slice(0, 40); if (!x) return; set('recent', r => [x, ...r.filter(y => y.toLowerCase() !== x.toLowerCase())].slice(0, 6)) }
  const close = () => { setOpen(false); setHi(-1) }
  const choose = it => { remember(it.title); close(); inputRef.current?.blur(); it.go() }
  const searchFor = text => { setQ(text); remember(text); close(); inputRef.current?.blur() }
  useEffect(() => {
    if (!open) return
    const h = e => { if (!boxRef.current?.contains(e.target)) close() }
    document.addEventListener('pointerdown', h); return () => document.removeEventListener('pointerdown', h)
  }, [open])
  const onKey = e => {
    if (e.key === 'Escape') { close(); return }
    if (e.key === 'ArrowDown' && sug.length) { e.preventDefault(); setOpen(true); setHi(h => (h + 1) % sug.length) }
    if (e.key === 'ArrowUp' && sug.length) { e.preventDefault(); setHi(h => (h <= 0 ? sug.length - 1 : h - 1)) }
    if (e.key === 'Enter') { if (hi >= 0 && sug[hi]) choose(sug[hi]); else searchFor(q) }
  }
  // Spin pool = what Explore shows now: the filtered results, or every dish in your area.
  const openSpin = () => { buzz(5); setSheet({ type: 'spin', pool: (active ? results : ALL_DISHES.filter(d => s.hood === 'All' || byId[d.placeId].hood === s.hood)).map(d => [d.placeId, d.id]) }) }
  const poll = livePolls(s)[0]
  const clearAll = () => { setQ(''); setCu('all'); setCol(null); setF({ deals: false, healthy: false, fast: false, top: false, price: 0 }); set('diet', []) }

  return (
    <div ref={rootRef} className="screen pb-10 relative">
      <PullIndicator pull={pull} busy={busy} drag={drag} top={8} />
      <div className="stagger" style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .36s var(--ease-app)' }}>
      {!showPanel && <div className="px-4 pt-[max(20px,env(safe-area-inset-top))] flex items-start justify-between">
        <div>
          <h1 className="display text-t1">Discover</h1>
          <button onClick={() => setSheet({ type: 'hood' })} aria-label="change area" className="mt-1 -ml-1 px-1 min-h-8 inline-flex items-center gap-1 text-cap text-muted">Near {s.hood === 'All' ? 'all of Philly' : s.hood}<ChevronDown size={14} /></button>
        </div>
        <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" data-fly className="icon-btn-flat relative mb-1"><ShoppingCart size={19} />{cartCount > 0 && <Badge n={cartCount} cls="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-bg text-mini font-extrabold grid place-items-center" />}</button>
      </div>}
      <div ref={boxRef} className={`px-4 relative z-30 ${showPanel ? 'pt-[max(12px,env(safe-area-inset-top))]' : 'mt-3'}`}>
        <div className="relative z-10 flex items-center gap-2"><div className="field flex-1 min-w-0 flex items-center gap-2 bg-surface rounded-full pl-4 pr-1 h-12">
          <Search size={19} className="text-muted" />
          <input ref={inputRef} value={q} onChange={e => { setQ(e.target.value); setOpen(true); setHi(-1) }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} enterKeyHint="search"
            role="combobox" aria-expanded={showPanel} aria-controls="search-panel" aria-autocomplete="list" aria-activedescendant={hi >= 0 && sug[hi] ? `sug-${sug[hi].key}` : undefined}
            placeholder="Dishes, places, cravings" aria-label="search dishes" className="flex-1 min-w-0 bg-transparent outline-none text-ui" />
          {q && <button aria-label="clear search" data-fx="x" onClick={() => { setQ(''); close() }} className="w-10 h-10 grid place-items-center"><X size={17} className="text-muted" /></button>}
        </div>{showPanel && <button onClick={() => { setQ(''); close(); inputRef.current?.blur() }} className="btn-tertiary shrink-0 !no-underline font-bold">Cancel</button>}</div>
        {showPanel && (
          <div id="search-panel" data-testid="search-overlay" className="fadein absolute left-0 right-0 top-0 h-[calc(100dvh-var(--navfull))] bg-bg overflow-y-auto pt-[calc(max(12px,env(safe-area-inset-top))+64px)] pb-10" onMouseDown={e => e.preventDefault()}>
            {t ? (
              <ul role="listbox" aria-label="Suggestions" className="py-1.5">
                {sug.map((it, i) => { const Ic = it.icon; return (
                  <li key={it.key} id={`sug-${it.key}`} role="option" aria-selected={i === hi}>
                    <button onClick={() => choose(it)} className={`w-full flex items-center gap-3 px-3.5 py-2 text-left ${i === hi ? 'bg-surface' : ''}`}>
                      <span className="w-10 h-10 rounded-sm overflow-hidden shrink-0 grid place-items-center bg-surface">{it.iid ? <img src={THUMB[it.iid]} alt="" className="w-full h-full object-cover" /> : <Ic size={18} className="text-muted" />}</span>
                      <span className="flex-1 min-w-0"><span className="block text-ui text-ink/85 truncate"><Hi text={it.title} q={t} /></span><span className="block text-cap text-muted truncate">{it.sub}</span></span>
                      <span className="eyebrow">{it.kind}</span>
                    </button>
                  </li>) })}
                <li role="presentation"><button onClick={() => searchFor(q)} className="w-full flex items-center gap-3 px-3.5 py-3 text-left border-t border-line text-cap font-semibold"><Search size={15} className="text-muted" /> See all results for “{t}”</button></li>
              </ul>
            ) : (
              <div className="py-3">
                {recents.length > 0 && <>
                  <div className="flex items-center justify-between px-4"><span className="eyebrow">Recent</span><button onClick={() => { set('recent', []); buzz(5) }} className="btn-tertiary">Clear</button></div>
                  <ul aria-label="Recent searches">{recents.map(x => <li key={x}><button onClick={() => searchFor(x)} className="w-full flex items-center gap-3 px-4 min-h-10 py-1.5 text-left text-ui"><History size={16} className="text-muted" /><span className="flex-1 truncate">{x}</span><ChevronRight size={15} className="text-muted" /></button></li>)}</ul>
                </>}
                <div className={`px-4 ${recents.length ? 'mt-2 pt-3 border-t border-line' : ''}`}><span className="eyebrow inline-flex items-center gap-1.5"><TrendingUp size={13} /> Trending in Philly</span>
                  <div className="grid grid-cols-2 gap-3 mt-3">{TRENDING.map(([x, iid]) => <button key={x} onClick={() => searchFor(x)} className="relative aspect-[4/3] rounded-md overflow-hidden text-left"><DishArt thumb iid={iid} /><span className="absolute inset-0 scrim-soft" /><span className="absolute left-3 bottom-2.5 display text-[18px] text-white">{x}</span></button>)}</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 mt-3 py-1 hide-scroll">
        {active ? <button onClick={openSpin} data-testid="spin-open-chip" aria-label="Spin the wheel" className="chip"><RotateCw size={14} /> Spin</button> : null}
        <Pill on={f.deals} onClick={() => flip('deals')}><Tag size={14} /> Deals</Pill>
        <Pill on={f.fast} onClick={() => flip('fast')}><Clock size={14} /> Under 30 min</Pill>
        <Pill on={f.top} onClick={() => flip('top')}>Top rated</Pill>
        <Pill on={f.price > 0} onClick={() => setF(o => ({ ...o, price: (o.price + 1) % 3 }))}>{priceLbl}</Pill>
        <Pill on={f.healthy} onClick={() => flip('healthy')}>Healthy</Pill>
        <Pill on={dietOpen || s.diet.length > 0} onClick={() => setDietOpen(o => !o)}>Dietary{s.diet.length ? ` · ${s.diet.length}` : ''}</Pill>
      </div>
      {dietOpen && <div className="flex flex-wrap gap-2 px-4 mt-2 fadein">{DIETS.map(d => <button key={d.id} aria-pressed={s.diet.includes(d.id)} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} className="chip">{s.diet.includes(d.id) && <Check size={13} />}{d.label}</button>)}</div>}

      {!active && <FriendsRow />}
      {!active && poll && <PollCard poll={poll} cls="mx-4 mt-4" />}
      {!active && (
        <button onClick={openSpin} data-testid="spin-open" data-fx="wheel" aria-label="Can't decide? Spin the wheel" className="tile mx-4 mt-4 w-[calc(100%-2rem)] !p-3 flex items-center gap-3 text-left">
          <MiniWheel />
          <span className="flex-1 min-w-0"><span className="block display text-t3">Can't decide?</span><span className="block text-cap text-muted truncate">Spin for a dish near you</span></span>
          <span className="shrink-0 h-10 pl-3 pr-3.5 rounded-full bg-ink text-white text-cap font-bold inline-flex items-center gap-1.5"><RotateCw size={15} strokeWidth={2.6} />Spin</span>
        </button>)}

      {!active && (
        <section className="mx-4 mt-5 relative overflow-hidden rounded-lg bg-brown text-white p-5 min-h-[168px]" data-testid="offer">
          <div className="relative z-10 max-w-[56%]">
            <div className="text-mini font-bold tracking-[.1em] opacity-80">FIRST ORDER</div>
            <div className="display text-[24px] leading-[1.06] mt-1.5">$5 off at {byId[GIFT.placeId].name}</div>
            <div className="text-cap opacity-85 mt-1.5">{s.ordered[GIFT.placeId] ? 'Used on your first order.' : s.gift ? 'Claimed. Comes off at checkout.' : 'Ends Sunday.'}</div>
            <button disabled={s.gift} onClick={() => { set('gift', true); success(); say(`Offer claimed. $5 comes off at ${byId[GIFT.placeId].name}`) }} className="mt-3.5 h-11 pl-5 pr-1.5 rounded-full bg-white text-ink text-cap font-bold inline-flex items-center gap-3 disabled:opacity-100"><Swap k={s.gift ? 'c' : 'o'} cls="inline-flex items-center gap-3">{s.gift ? <>Claimed<span className="w-8 h-8 rounded-full bg-leaf text-white grid place-items-center"><Check size={16} strokeWidth={3} className="check-pop" /></span></> : <>Claim offer<span className="w-8 h-8 rounded-full bg-accent text-white grid place-items-center"><ArrowRight size={16} /></span></>}</Swap></button>
          </div>
          <div className="absolute -right-6 top-1/2 -translate-y-1/2 w-[140px] h-[140px] rounded-full overflow-hidden ring-[6px] ring-white/25"><DishArt mini iid="t1" /></div>
        </section>)}

      {/* Cravings: photo tiles, tap to filter */}
      <div className="mt-6" role="group" aria-label="Cravings">
        <Section title="What are you craving?" />
        <div className="mt-3 flex gap-4 overflow-x-auto hide-scroll px-4 scroll-px-4 snap-x py-1">
          {CUISINES.filter(c => c.iid).map(c => { const sel = cu === c.id; return (
            <button key={c.id} onClick={() => setCu(sel ? 'all' : c.id)} aria-label={c.label} aria-pressed={sel} className="snap-start shrink-0 w-[72px] flex flex-col items-center gap-1.5">
              <span className={`relative w-[72px] h-[72px] rounded-full overflow-hidden ring-4 ring-white card-shadow ${sel ? 'ring-[3px] ring-accent ring-offset-2 ring-offset-bg' : ''}`}><DishArt thumb iid={c.iid} /></span>
              <span className={`text-cap font-bold ${sel ? 'text-accent' : 'text-ink'}`}>{c.label}</span>
            </button>) })}
        </div>
      </div>

      {active ? (
        <div className="mt-6" data-testid="results">
          <div className="px-4 mb-1 flex items-baseline justify-between gap-3" data-testid="result-count"><span className="text-cap text-muted">{C ? <b className="text-ink font-semibold">{C.title} · </b> : null}{results.length} {results.length === 1 ? 'dish' : 'dishes'}</span>{active && <button onClick={clearAll} className="btn-tertiary">Clear all</button>}</div>
          {results.length === 0 ? <div className="text-center py-12 px-8 empty-in"><div className="display text-t3">Nothing matches</div><p className="text-cap text-muted mt-1">Try fewer filters, or let the wheel pick.</p><div className="mt-5 flex justify-center gap-2"><button onClick={clearAll} className="btn btn-primary">Clear filters</button><button onClick={openSpin} data-testid="spin-open-empty" className="btn btn-secondary"><RotateCw size={17} /> Spin</button></div></div> : (
            <div className="stagger">{results.map(d => <DishRow key={d.id} d={d} />)}</div>)}
        </div>
      ) : (<>
        <section className="mt-7 bg-brown grain py-6" data-testid="week-band">
          <div className="px-4 flex items-end justify-between"><h2 className="display text-t2 text-cream">This week in Philly</h2><span className="text-cap font-bold text-gold">Top 10 ordered</span></div>
          <div className="mt-4 flex gap-3 overflow-x-auto px-4 hide-scroll snap-x snap-mandatory scroll-px-4" data-testid="hero-rail">{heroes.map((d, i) => <HeroCard key={d.id} d={d} n={i + 1} />)}</div>
        </section>

        <section className="mt-8" data-testid="collections">
          <Section title="Collections" action={col && <button onClick={() => setCol(null)} className="btn-tertiary">Clear</button>} />
          <div className="px-4 mt-3 grid grid-cols-2 gap-3" role="group" aria-label="Collections">
            {COLLECTIONS.map((c, k) => { const n = ALL_DISHES.filter(d => c.test(d) && dietOk(d.id, s.diet)).length; return (
              <CollectionBlock key={c.id} c={c} n={n} on={col === c.id} toggle={() => { setCol(col === c.id ? null : c.id); buzz(4) }}
                shape={k === 0 ? 'col-span-2 aspect-[16/10]' : k === 3 ? 'col-span-2 aspect-[16/7]' : 'aspect-[3/4]'} />) })}
          </div>
        </section>

        <section className="mt-8" data-testid="quotes">
          <Section title="Rated this week" />
          <div className="mt-2 divide-y divide-line">{quotes.map(x => (
            <button key={x.id} onClick={() => openRestaurant(x.placeId)} className="w-full text-left px-4 py-4">
              <p className="display text-t3 text-ink/95">“{x.text}”</p>
              <span className="mt-2 flex items-center gap-2 text-cap text-muted"><Stars n={x.stars} size={11} /> {x.who} on <b className="text-ink font-semibold">{byId[x.placeId].name}</b></span>
            </button>))}</div>
        </section>

        <section className="mt-6" data-testid="popular">
          <Section title="Popular near you" />
          <div className="mt-3 px-4 grid grid-cols-2 gap-3 stagger">{popular.map(d => <ProductCard key={d.id} d={d} />)}</div>
        </section>
      </>)}
      </div>
    </div>
  )
}
