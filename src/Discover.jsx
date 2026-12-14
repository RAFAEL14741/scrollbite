import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, ShoppingCart, Flame, Star, Clock, Tag, Check, History, TrendingUp, Store, ChevronRight } from 'lucide-react'
import { useApp } from './store'
import { Avatar, DemoNote, useTaps } from './ui'
import { CUISINES, ALL_DISHES, ETA, HEALTHY, ACTIVITY, DIETS, GIFT, dietOk, dealFor } from './meta'
import { RESTAURANTS, byId, TOP } from './data'
import { HOURS, openState, priceTag } from './hours'
import { THUMB } from './photos'
import { buzz } from './fx'
import { usePull, PullIndicator } from './pull'
import DishArt from './DishArt'

const Pill = ({ on, onClick, children, ...p }) => <button onClick={onClick} aria-pressed={!!on} {...p} className={`shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[14px] font-semibold transition ${on ? 'bg-[#3a3330] !text-white' : 'bg-white/10'}`}>{children}</button>

// Hand-picked lists. Each one is a plain filter over the dishes, so counts are always real.
const COLLECTIONS = [
  { id: 'under10', title: 'Under $10', sub: 'Snacks, sides, coffee', iid: 'a5', test: d => d.price < 10 && byId[d.placeId].category !== 'salons' },
  { id: 'late', title: 'Late night', sub: 'Open past 10pm', iid: 'r4', test: d => HOURS[d.placeId][1] > 22 },
  { id: 'healthy', title: 'Healthy picks', sub: 'Bowls, fish, lighter plates', iid: 't3', test: d => HEALTHY.has(d.id) },
  { id: 'date', title: 'Date night', sub: 'Sit-down spots, $$ and up', iid: 'v1', test: d => ['grill', 'sushilane', 'rowhome'].includes(d.placeId) },
]
const TRENDING = ['Smash burger', 'Acai', 'Salmon roll', 'Old fashioned', 'Croissant', 'Wings']
const words = t => t.toLowerCase().split(/\s+/).filter(Boolean)
const hay = d => { const r = byId[d.placeId]; return (d.name + ' ' + r.name + ' ' + r.cuisine + ' ' + d.desc + ' ' + r.tags.join(' ')).toLowerCase() }
// Every typed word must start a word in the text ("sal" finds salmon and salt, not "pretzels al").
const matches = (text, q) => { const ws = text.split(/[^a-z0-9$]+/); return words(q).every(w => ws.some(x => x.startsWith(w))) }
// Bold the typed part of a suggestion.
function Hi({ text, q }) {
  const i = text.toLowerCase().indexOf(q.trim().toLowerCase())
  if (!q.trim() || i < 0) return text
  return <>{text.slice(0, i)}<b className="font-extrabold">{text.slice(i, i + q.trim().length)}</b>{text.slice(i + q.trim().length)}</>
}
const seeded = (list, n) => { if (!n) return list; const a = [...list]; for (let i = 0; i < n % a.length; i++) a.push(a.shift()); return a }

// Dish card: tap opens the place; double-tap the photo saves the dish (heart burst).
function DishCard({ d, wide }) {
  const { set, say, openRestaurant, rating } = useApp()
  const r = byId[d.placeId]
  const save = () => { set('picks', p => ({ ...p, [d.placeId]: [...new Set([...(p[d.placeId] || []), d.id])] })); buzz(8); say(`${d.name} saved to your dishes`) }
  const { onClick, heart } = useTaps(() => openRestaurant(d.placeId), save)
  if (wide) return (
    <button onClick={onClick} className="text-left rounded-3xl bg-white/10 overflow-hidden active:scale-[.98] transition">
      <div data-photo className="h-36 relative"><DishArt mini iid={d.id} />{TOP[d.placeId] === d.id && <span className="absolute left-2 top-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-black/65 text-white keep-white"><Flame size={11} className="inline -mt-0.5" /> Most ordered</span>}{heart}</div>
      <div className="p-3"><div className="font-bold leading-tight line-clamp-2">{d.name}</div><div className="text-xs text-white/60 mt-0.5 truncate">{r.name} · {priceTag(r.id)}</div><div className="flex justify-between mt-1.5 text-sm"><b>${d.price}</b><span className="text-[#8a5f00] font-bold"><Star size={12} className="inline -mt-0.5" fill="currentColor" /> {rating(r.id).toFixed(1)}</span></div></div>
    </button>)
  return (
    <button onClick={onClick} className="shrink-0 w-40 text-left rounded-3xl bg-white/10 overflow-hidden"><div data-photo className="h-28 relative"><DishArt mini iid={d.id} />{heart}</div><div className="p-3"><div className="font-bold text-[14px] leading-tight line-clamp-2">{d.name}</div><div className="text-xs text-white/60 mt-0.5 truncate">{r.name}</div><div className="text-sm font-bold mt-1">${d.price}</div></div></button>)
}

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
  const popular = seeded([...ALL_DISHES].filter(d => byId[d.placeId].category !== 'salons' && dietOk(d.id, s.diet)).sort((a, b) => b.orders - a.orders).slice(0, 8), spin * 3)
  const rated = seeded(ACTIVITY.filter(a => a.kind === 'rated'), spin)

  // Suggestions while typing: dishes, places, cuisines.
  const t = q.trim()
  const sug = !t ? [] : [
    ...ALL_DISHES.filter(d => matches(d.name.toLowerCase(), t) && dietOk(d.id, s.diet)).slice(0, 4).map(d => ({ key: 'd' + d.id, kind: 'Dish', title: d.name, sub: `${byId[d.placeId].name} · $${d.price}`, iid: d.id, go: () => openRestaurant(d.placeId) })),
    ...RESTAURANTS.filter(r => matches((r.name + ' ' + r.cuisine + ' ' + r.tags.join(' ')).toLowerCase(), t)).slice(0, 3).map(r => ({ key: 'p' + r.id, kind: 'Place', title: r.name, sub: `${r.cuisine} · ${r.hood} · ${openState(r.id, now).label}`, icon: Store, go: () => openRestaurant(r.id) })),
    ...CUISINES.filter(c => c.iid && matches(c.label.toLowerCase(), t)).slice(0, 2).map(c => ({ key: 'c' + c.id, kind: 'Cuisine', title: c.label, sub: 'See every dish', iid: c.iid, go: () => { setCu(c.id); setQ('') } })),
  ]
  const recents = s.recent
  const showPanel = open && (t ? sug.length > 0 : true)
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
  const clearAll = () => { setQ(''); setCu('all'); setCol(null); setF({ deals: false, healthy: false, fast: false, top: false, price: 0 }); set('diet', []) }

  return (
    <div ref={rootRef} className="screen pb-6 relative">
      <PullIndicator pull={pull} busy={busy} drag={drag} top={8} />
      <div style={{ transform: pull ? `translateY(${pull * 0.6}px)` : undefined, transition: drag ? 'none' : 'transform .35s cubic-bezier(.2,.9,.25,1)' }}>
      <div className="px-4 pt-[max(16px,env(safe-area-inset-top))] flex items-center justify-between">
        <button onClick={() => setSheet({ type: 'hood' })} className="text-left"><span className="block text-[12px] text-white/60 leading-none">Delivering to</span><span className="block font-bold text-[18px]">{s.hood === 'All' ? 'All Philly' : s.hood}</span></button>
        <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" className="relative w-10 h-10 grid place-items-center"><ShoppingCart size={25} />{cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--hot)] text-[11px] font-extrabold grid place-items-center keep-white">{cartCount}</span>}</button>
      </div>
      <div ref={boxRef} className="px-4 mt-3 relative z-30">
        <div className={`flex items-center gap-2 bg-white/10 rounded-full pl-4 pr-1 h-[52px] ${open ? 'ring-2 ring-[#3a3330]/15' : ''}`}>
          <Search size={20} className="text-white/50" />
          <input ref={inputRef} value={q} onChange={e => { setQ(e.target.value); setOpen(true); setHi(-1) }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey} enterKeyHint="search"
            role="combobox" aria-expanded={showPanel} aria-controls="search-panel" aria-autocomplete="list" aria-activedescendant={hi >= 0 && sug[hi] ? `sug-${sug[hi].key}` : undefined}
            placeholder="Search dishes, restaurants…" aria-label="search dishes" className="flex-1 bg-transparent outline-none text-[15px]" />
          {q && <button aria-label="clear search" onClick={() => { setQ(''); close() }} className="w-10 h-10 grid place-items-center"><X size={18} className="text-white/60" /></button>}
        </div>
        {showPanel && <div aria-hidden data-testid="search-scrim" onPointerDown={close} className="fixed inset-0 -z-10 bg-[#2a221d]/25 fadein" />}
        {showPanel && (
          <div id="search-panel" className="dropin absolute left-4 right-4 top-[58px] rounded-[20px] bg-white/10 !bg-white shadow-[0_18px_50px_rgba(40,25,10,.22)] overflow-hidden max-h-[60vh] overflow-y-auto" onMouseDown={e => e.preventDefault()}>
            {t ? (
              <ul role="listbox" aria-label="Suggestions" className="py-1.5">
                {sug.map((it, i) => { const Ic = it.icon; return (
                  <li key={it.key} id={`sug-${it.key}`} role="option" aria-selected={i === hi}>
                    <button onClick={() => choose(it)} className={`w-full flex items-center gap-3 px-3.5 py-2 text-left ${i === hi ? 'bg-[#f3ede4]' : ''}`}>
                      <span className="w-10 h-10 rounded-[10px] overflow-hidden shrink-0 grid place-items-center bg-[#f3ede4]">{it.iid ? <img src={THUMB[it.iid]} alt="" className="w-full h-full object-cover" /> : <Ic size={19} className="text-[#6b6158]" />}</span>
                      <span className="flex-1 min-w-0"><span className="block font-semibold truncate"><Hi text={it.title} q={t} /></span><span className="block text-[12px] text-white/60 truncate">{it.sub}</span></span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-white/45">{it.kind}</span>
                    </button>
                  </li>) })}
                <li role="presentation"><button onClick={() => searchFor(q)} className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left border-t border-black/5 text-sm font-semibold"><Search size={16} className="text-white/60" /> See all results for “{t}”</button></li>
              </ul>
            ) : (
              <div className="py-3">
                {recents.length > 0 && <>
                  <div className="flex items-center justify-between px-4"><span className="text-[12px] font-bold uppercase tracking-wide text-white/60">Recent</span><button onClick={() => { set('recent', []); buzz(5) }} className="text-[13px] font-bold text-[#b5401b] min-h-10 px-1">Clear</button></div>
                  <ul aria-label="Recent searches">{recents.map(x => <li key={x}><button onClick={() => searchFor(x)} className="w-full flex items-center gap-3 px-4 min-h-10 py-1.5 text-left"><History size={17} className="text-white/50" /><span className="flex-1 truncate">{x}</span><ChevronRight size={16} className="text-white/40" /></button></li>)}</ul>
                </>}
                <div className={`px-4 ${recents.length ? 'mt-2 pt-3 border-t border-black/5' : ''}`}><span className="text-[12px] font-bold uppercase tracking-wide text-white/60 inline-flex items-center gap-1.5"><TrendingUp size={14} /> Trending in Philly</span>
                  <div className="flex flex-wrap gap-2 mt-2">{TRENDING.map(x => <button key={x} onClick={() => searchFor(x)} className="rounded-full bg-[#f3ede4] px-3.5 min-h-10 text-[14px] font-semibold">{x}</button>)}</div>
                  <DemoNote cls="block mt-2">Demo data</DemoNote>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex gap-2 overflow-x-auto px-4 mt-3 hide-scroll">
        <Pill on={f.deals} onClick={() => flip('deals')}><Tag size={16} /> Deals only</Pill>
        <Pill on={dietOpen || s.diet.length > 0} onClick={() => setDietOpen(o => !o)}>Dietary{s.diet.length ? ` · ${s.diet.length}` : ''}</Pill>
        <Pill on={f.healthy} onClick={() => flip('healthy')}>Healthy</Pill>
        <Pill on={f.price > 0} onClick={() => setF(o => ({ ...o, price: (o.price + 1) % 3 }))}>{priceLbl}</Pill>
        <Pill on={f.fast} onClick={() => flip('fast')}><Clock size={16} /> Under 30 min</Pill>
        <Pill on={f.top} onClick={() => flip('top')}><Star size={16} /> Top rated</Pill>
      </div>
      {dietOpen && <div className="flex flex-wrap gap-2 px-4 mt-3">{DIETS.map(d => <button key={d.id} onClick={() => set('diet', a => a.includes(d.id) ? a.filter(x => x !== d.id) : [...a, d.id])} className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${s.diet.includes(d.id) ? 'bg-[var(--hot)]' : 'bg-white/10'}`}>{s.diet.includes(d.id) && <Check size={13} className="inline -mt-0.5 mr-1" />}{d.label}</button>)}</div>}

      <div className="flex gap-4 overflow-x-auto px-4 mt-4 hide-scroll">
        {CUISINES.map(c => (
          <button key={c.id} onClick={() => setCu(c.id)} className="shrink-0 w-[72px] text-center" aria-label={c.label} aria-pressed={cu === c.id}>
            <span className={`block w-[68px] h-[68px] mx-auto rounded-full overflow-hidden ring-[3px] transition ${cu === c.id ? 'ring-[var(--hot)]' : 'ring-transparent'} ${c.iid ? '' : 'bg-[#3a3330] grid place-items-center keep-white'}`}>{c.iid ? <img src={THUMB[c.iid]} alt="" className="w-full h-full object-cover" /> : <span className="display font-extrabold text-lg">All</span>}</span>
            <span className={`block mt-1.5 text-[13px] font-bold ${cu === c.id ? 'text-[var(--hot)]' : ''}`}>{c.label}</span>
          </button>))}
      </div>

      <div className="mt-5">
        <div className="px-4 flex items-baseline justify-between"><h2 className="display text-2xl font-extrabold">Collections</h2>{col && <button onClick={() => setCol(null)} className="text-[13px] font-bold text-[#b5401b] min-h-10">Clear</button>}</div>
        <div className="flex gap-3 overflow-x-auto px-4 mt-2 hide-scroll" role="group" aria-label="Collections">
          {COLLECTIONS.map(c => { const on = col === c.id, n = ALL_DISHES.filter(d => c.test(d) && dietOk(d.id, s.diet)).length; return (
            <button key={c.id} onClick={() => { setCol(on ? null : c.id); buzz(4) }} aria-pressed={on} aria-label={`${c.title} collection`} className={`shrink-0 w-[150px] h-[96px] relative rounded-[20px] overflow-hidden text-left ring-[3px] transition ${on ? 'ring-[var(--hot)]' : 'ring-transparent'}`}>
              <DishArt mini iid={c.iid} /><span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <span className="absolute left-3 right-3 bottom-2.5 keep-white"><span className="block display font-extrabold text-[17px] leading-tight">{c.title}</span><span className="block text-[12px] font-semibold opacity-85">{n} dishes</span></span>
              {on && <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[var(--hot)] grid place-items-center keep-white"><Check size={14} /></span>}
            </button>) })}
        </div>
      </div>

      {active ? (
        <div className="px-4 mt-5">
          <div className="text-sm text-white/60 mb-3 flex justify-between gap-3" data-testid="result-count"><span>{C ? <b className="text-white">{C.title} · </b> : null}{results.length} {results.length === 1 ? 'dish' : 'dishes'}</span><DemoNote cls="shrink-0">Demo data</DemoNote></div>
          {results.length === 0 ? <div className="text-center py-12"><div className="display text-xl font-extrabold">Nothing matches</div><p className="text-sm text-white/60 mt-1">Try fewer filters.</p><button onClick={clearAll} className="mt-4 px-5 py-2.5 rounded-full bg-[var(--hot)] font-bold keep-white">Clear filters</button></div> : (
            <div className="rise-list grid grid-cols-2 gap-3">{results.map(d => <DishCard key={d.id} d={d} wide />)}</div>)}
        </div>
      ) : (<>
        <div className="px-4 mt-5">
          <div className="rounded-3xl bg-white/10 p-4">
            <div className="flex gap-4 items-center">
              <div className="w-[72px] h-[72px] rounded-2xl overflow-hidden shrink-0"><DishArt thumb iid="t1" /></div>
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-bold uppercase tracking-wide text-[#b5401b]">First-order offer</div>
                <div className="font-extrabold text-[17px] leading-tight mt-0.5">$5 off your first order at {byId[GIFT.placeId].name}.</div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-black/5">
              <span className="text-[13px] text-white/60">{s.ordered[GIFT.placeId] ? 'Used on your first order.' : s.gift ? 'Claimed. Comes off at checkout.' : 'Ends Sunday.'}</span>
              <button disabled={s.gift} onClick={() => { set('gift', true); buzz(8); say(`Offer claimed. $5 comes off at ${byId[GIFT.placeId].name}`) }} className={`shrink-0 whitespace-nowrap rounded-full px-5 min-h-10 text-sm font-bold ${s.gift ? 'bg-[#e9e1d6] text-[#5f564e]' : 'bg-[var(--hot)]'}`}>{s.gift ? 'Claimed' : 'Claim offer'}</button>
            </div>
          </div>
          <DemoNote cls="block mt-1.5 px-1">Demo data: offers, places and ratings are made up.</DemoNote>
        </div>
        <div className="mt-5"><div className="px-4"><h2 className="display text-2xl font-extrabold">Popular near you</h2><p className="text-[13px] text-white/60 mt-0.5">Double-tap a photo to save the dish</p></div>
          <div className="flex gap-3 overflow-x-auto px-4 mt-3 hide-scroll">{popular.map(d => <DishCard key={d.id} d={d} />)}</div></div>
        <div className="mt-6"><div className="flex justify-between items-baseline px-4"><h2 className="display text-2xl font-extrabold">Friends are rating</h2></div>
          <div className="flex gap-3 overflow-x-auto px-4 mt-3 hide-scroll">{rated.map((a, i) => (
            <button key={i} onClick={() => openRestaurant(a.placeId)} className="shrink-0 w-72 text-left rounded-3xl bg-white/10 p-4">
              <div className="flex items-center gap-2.5"><Avatar name={a.who} color={a.color} cls="w-9 h-9 text-base" /><div className="text-[13px] text-white/60 leading-tight">{a.who} rated<div className="font-extrabold text-[17px] text-white">{byId[a.placeId].name}</div></div><span className="ml-auto rounded-full bg-[#3a3330] keep-white font-extrabold px-2.5 py-1 text-sm whitespace-nowrap"><Star size={12} fill="var(--gold)" color="var(--gold)" className="inline -mt-0.5" /> {a.score.toFixed(1)}</span></div>
              <p className="text-[14px] italic text-white/70 mt-2.5 line-clamp-2">“{a.quote}”</p></button>))}</div></div>
      </>)}
      </div>
    </div>
  )
}
