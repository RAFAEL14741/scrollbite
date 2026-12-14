import { useState } from 'react'
import { X, MapPin } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { RESTAURANTS } from './data'

export default function Explore() {
  const { s, set, openRestaurant, setSheet } = useApp()
  const places = RESTAURANTS.filter(r => r.category === s.cat && (s.hood === 'All' || r.hood === s.hood))
  const cuisines = ['All', ...new Set(places.map(r => r.cuisine))]
  const [c, setC] = useState('All'), [q, setQ] = useState('')
  const cc = cuisines.includes(c) ? c : 'All'
  const tiles = places.filter(r => cc === 'All' || r.cuisine === cc).flatMap(r => r.menu.map(m => ({ r, m }))).filter(({ r, m }) => (m.name + r.name).toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="screen px-3 pt-[max(16px,env(safe-area-inset-top))] pb-6">
      <div className="flex gap-2">
        <div className="relative flex-1"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search dishes or places" className="w-full rounded-full bg-white/10 px-4 py-2.5 text-sm outline-none placeholder:text-white/40" />{q && <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50"><X size={16} /></button>}</div>
        <button onClick={() => setSheet({ type: 'hood' })} className="shrink-0 px-3 rounded-full bg-white/10 text-xs font-semibold"><MapPin size={13} className="inline -mt-0.5" /> {s.hood === 'All' ? 'Philly' : s.hood}</button>
      </div>
      <div className="flex gap-2 mt-3 overflow-x-auto">{cuisines.map(x => <button key={x} onClick={() => setC(x)} className={`text-xs font-semibold px-3 py-1.5 rounded-full whitespace-nowrap ${cc === x ? 'bg-[var(--cream)] text-black' : 'bg-white/10 text-white/80'}`}>{x}</button>)}</div>
      {tiles.length === 0 && <div className="text-center text-white/50 mt-16 text-sm">Nothing here yet.<br />{s.hood !== 'All' && <button onClick={() => set('hood', 'All')} className="mt-3 px-4 py-2 rounded-full bg-white/10 text-white">Show all of Philly</button>}</div>}
      <div className="mt-3 columns-2 gap-2">
        {tiles.map(({ r, m }, i) => (
          <button key={m.id} onClick={() => openRestaurant(r.id)} className="mb-2 block w-full text-left break-inside-avoid">
            <div className="rounded-2xl overflow-hidden" style={{ aspectRatio: i % 3 === 0 ? '3/4' : '1/1' }}><DishArt mini kind={m.kind} iid={m.id} colors={r.bg} /></div>
            <div className="px-1 pt-1"><div className="text-sm font-semibold leading-tight">{m.name}</div><div className="text-[11px] text-white/60">{r.name} · ${m.price}</div></div>
          </button>))}
      </div>
    </div>
  )
}
