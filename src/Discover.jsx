import { useMemo, useState } from 'react'
import { Search, X, ShoppingCart, Gift, Flame, Star, Clock, Tag, Check } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Avatar, Title } from './ui'
import { CUISINES, ALL_DISHES, DEALS, ETA, HEALTHY, ACTIVITY, DIETS, dietOk, score } from './meta'
import { byId } from './data'
import { PHOTO } from './photos'
import DishArt from './DishArt'

export default function Discover() {
  const { s, set, say, setSheet, openRestaurant, cartCount } = useApp()
  const [q, setQ] = useState('')
  const [cu, setCu] = useState('all')
  const [f, setF] = useState({ deals: false, healthy: false, fast: false, top: false, price: 0 })
  const [dietOpen, setDietOpen] = useState(false)
  const flip = k => setF(o => ({ ...o, [k]: !o[k] }))
  const priceLbl = ['Dish price', 'Under $10', 'Under $15'][f.price], priceMax = [Infinity, 10, 15][f.price]
  const active = q.trim() || cu !== 'all' || f.deals || f.healthy || f.fast || f.top || f.price || s.diet.length
  const results = useMemo(() => ALL_DISHES.filter(d => {
    const r = byId[d.placeId], t = q.trim().toLowerCase()
    return (!t || (d.name + ' ' + r.name + ' ' + r.cuisine + ' ' + d.desc + ' ' + r.tags.join(' ')).toLowerCase().includes(t))
      && (cu === 'all' || r.cuisine === cu) && (!f.deals || DEALS[r.id]) && (!f.healthy || HEALTHY.has(d.id))
      && (!f.fast || (ETA[r.id] && ETA[r.id] <= 30)) && (!f.top || r.rating >= 4.8) && d.price <= priceMax && dietOk(d.id, s.diet)
      && (s.hood === 'All' || r.hood === s.hood)
  }), [q, cu, f, s.diet, s.hood])
  const popular = [...ALL_DISHES].filter(d => d.cat !== 'Cuts' && dietOk(d.id, s.diet)).sort((a, b) => b.orders - a.orders).slice(0, 8)
  const rated = ACTIVITY.filter(a => a.kind === 'rated')
  const Pill = ({ on, onClick, children, ...p }) => <button onClick={onClick} {...p} className={`shrink-0 flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[14px] font-semibold transition ${on ? 'bg-[#3a3330] !text-white' : 'bg-white/10'}`}>{children}</button>

  return (
    <div className="screen pb-6">
      <div className="px-4 pt-[max(16px,env(safe-area-inset-top))] flex items-center justify-between">
        <button onClick={() => setSheet({ type: 'hood' })} className="text-left"><span className="block text-[12px] text-white/60 leading-none">Delivering to</span><span className="block font-bold text-[18px]">{s.hood === 'All' ? 'All Philly' : s.hood}</span></button>
        <button onClick={() => setSheet({ type: 'cart' })} aria-label="cart" className="relative w-10 h-10 grid place-items-center"><ShoppingCart size={25} />{cartCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--hot)] text-[11px] font-extrabold grid place-items-center keep-white">{cartCount}</span>}</button>
      </div>
      <div className="px-4 mt-3"><div className="flex items-center gap-2 bg-white/10 rounded-full px-4 py-3.5"><Search size={20} className="text-white/50" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search dishes, restaurants…" aria-label="search dishes" className="flex-1 bg-transparent outline-none text-[15px]" />{q && <button aria-label="clear search" onClick={() => setQ('')}><X size={18} className="text-white/50" /></button>}</div></div>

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
          <button key={c.id} onClick={() => setCu(c.id)} className="shrink-0 w-[72px] text-center" aria-label={c.label}>
            <span className={`block w-[68px] h-[68px] mx-auto rounded-full overflow-hidden ring-[3px] transition ${cu === c.id ? 'ring-[var(--hot)]' : 'ring-transparent'} ${c.iid ? '' : 'bg-[#3a3330] grid place-items-center keep-white'}`}>{c.iid ? <img src={PHOTO[c.iid]} alt="" className="w-full h-full object-cover" /> : <span className="display font-extrabold text-lg">All</span>}</span>
            <span className={`block mt-1.5 text-[13px] font-bold ${cu === c.id ? 'text-[var(--hot)]' : ''}`}>{c.label}</span>
          </button>))}
      </div>

      {active ? (
        <div className="px-4 mt-5">
          <div className="text-sm text-white/60 mb-3">{results.length} {results.length === 1 ? 'dish' : 'dishes'}</div>
          {results.length === 0 ? <div className="text-center py-12"><div className="display text-xl font-extrabold">Nothing matches</div><p className="text-sm text-white/60 mt-1">Try fewer filters.</p><button onClick={() => { setQ(''); setCu('all'); setF({ deals: false, healthy: false, fast: false, top: false, price: 0 }); set('diet', []) }} className="mt-4 px-5 py-2.5 rounded-full bg-[var(--hot)] font-bold keep-white">Clear filters</button></div> : (
            <div className="rise-list grid grid-cols-2 gap-3">{results.map(d => { const r = byId[d.placeId]; return (
              <button key={d.id} onClick={() => openRestaurant(d.placeId)} className="text-left rounded-3xl bg-white/10 overflow-hidden active:scale-[.98] transition">
                <div className="h-36 relative"><DishArt mini kind={d.kind} iid={d.id} colors={r.bg} />{d.orders >= 100 && <span className="absolute left-2 top-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--hot)] keep-white"><Flame size={11} className="inline -mt-0.5" /> Popular</span>}</div>
                <div className="p-3"><div className="font-bold leading-tight line-clamp-2">{d.name}</div><div className="text-xs text-white/60 mt-0.5">{r.name}</div><div className="flex justify-between mt-1.5 text-sm"><b>${d.price}</b><span className="text-[#c98a00] font-bold"><Star size={12} className="inline -mt-0.5" fill="currentColor" /> {score(r)}</span></div></div>
              </button>) })}</div>)}
        </div>
      ) : (<>
        <div className="px-4 mt-5">
          <div className="rounded-3xl p-5 text-white keep-white relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#e8742e,#ff5a2c)' }}>
            <div className="display text-[26px] font-extrabold leading-tight w-3/4">{s.gift ? 'Welcome gift claimed' : 'Welcome gift for your first week'}</div>
            <p className="text-[14px] mt-1 w-3/4 opacity-90">{s.gift ? 'Deals show on dishes and come off at checkout.' : 'Unlock this week\'s deals on dishes around Philly.'}</p>
            <button onClick={() => { if (!s.gift) { set('gift', true); say('Gift claimed. Look for the green deal tags') } else set('gift', true) }} className="mt-4 rounded-full bg-white px-5 py-2.5 font-bold" style={{ color: '#2a221d' }}>{s.gift ? 'Claimed ✓' : 'Claim now'}</button>
            <Gift size={96} className="absolute -right-2 bottom-1 opacity-40" strokeWidth={1.4} />
          </div>
          <p className="text-[11px] text-white/40 mt-1.5">Demo deals. Real ones come from restaurants.</p>
        </div>
        <div className="mt-5"><div className="flex justify-between items-baseline px-4"><h2 className="display text-2xl font-extrabold">Popular near you</h2></div>
          <div className="flex gap-3 overflow-x-auto px-4 mt-3 hide-scroll">{popular.map(d => { const r = byId[d.placeId]; return (
            <button key={d.id} onClick={() => openRestaurant(d.placeId)} className="shrink-0 w-40 text-left rounded-3xl bg-white/10 overflow-hidden"><div className="h-28"><DishArt mini kind={d.kind} iid={d.id} colors={r.bg} /></div><div className="p-3"><div className="font-bold text-[14px] leading-tight line-clamp-2">{d.name}</div><div className="text-xs text-white/60 mt-0.5 truncate">{r.name}</div><div className="text-sm font-bold mt-1">${d.price}</div></div></button>) })}</div></div>
        <div className="mt-6"><div className="flex justify-between items-baseline px-4"><h2 className="display text-2xl font-extrabold">Friends are rating</h2><button onClick={() => set('__go', 1)} className="hidden" /></div>
          <div className="flex gap-3 overflow-x-auto px-4 mt-3 hide-scroll">{rated.map((a, i) => (
            <button key={i} onClick={() => openRestaurant(a.placeId)} className="shrink-0 w-72 text-left rounded-3xl bg-white/10 p-4">
              <div className="flex items-center gap-2.5"><Avatar name={a.who} color={a.color} cls="w-9 h-9 text-base" /><div className="text-[13px] text-white/60 leading-tight">{a.who} rated<div className="font-extrabold text-[17px] text-white">{byId[a.placeId].name}</div></div><span className="ml-auto rounded-full bg-emerald-500 text-white keep-white font-extrabold px-2.5 py-1 text-sm">{a.score.toFixed(1)}</span></div>
              <p className="text-[14px] italic text-white/70 mt-2.5 line-clamp-2">“{a.quote}”</p></button>))}</div></div>
      </>)}
    </div>
  )
}
