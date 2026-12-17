// MapScreen.jsx — the Map tab (owner: map builder). STUB: works end to end, not styled to C-Map yet.
// Area picker, search, filter chips (New to you, Friends went, Open now), ShopMap with pins, "Near you" cards, See all.
import { useState } from 'react'
import { useApp } from './store'
import { nearby, MILES } from './api'
import { placePhoto } from './photos'
import ShopMap from './ShopMap'
import { PlaceList } from './Discover'
import { Icon, Chip, StatusTag, OpenStatus } from './ui'

export default function MapScreen() {
  const { s, setSheet, openPlace, now } = useApp()
  const [q, setQ] = useState(''), [filter, setFilter] = useState([]), [all, setAll] = useState(false), [sel, setSel] = useState(null)
  const rows = nearby({ filter, query: q, checkins: s.checkins, friends: s.friends, now })
  const flip = f => setFilter(x => x.includes(f) ? x.filter(y => y !== f) : [...x, f])
  return (
    <div className="screen relative flex flex-col" data-testid="map-screen">
      <div className="px-3 pt-3 border-b border-hair pb-3 bg-bg">
        <div className="flex items-center justify-between h-11">
          <button onClick={() => setSheet({ type: 'area' })} className="h-11 flex items-center gap-1.5 px-2 text-ui font-bold">{s.hood} · within a mile<Icon.ChevronDown size={16} /></button>
          <button aria-label="Show my location" onClick={() => setSel(null)} className="w-11 h-11 grid place-items-center"><Icon.Locate size={22} /></button>
        </div>
        <label className="mx-2 mt-1.5 h-12 rounded-md bg-raised border border-line flex items-center gap-2.5 px-3.5">
          <Icon.Search size={20} className="text-soft" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search places or food" aria-label="Search places or food" className="flex-1 min-w-0 bg-transparent outline-none text-ui" />
        </label>
      </div>
      <div className="flex gap-2 px-5 py-3 overflow-x-auto hide-scroll">
        <Chip on={filter.includes('new')} icon={<Chip.Box />} onClick={() => flip('new')}>New to you</Chip>
        <Chip on={filter.includes('friends')} icon={<Icon.Friends size={16} />} onClick={() => flip('friends')}>Friends went</Chip>
        <Chip on={filter.includes('open')} icon={<Chip.Dot />} onClick={() => flip('open')}>Open now</Chip>
      </div>
      {q.trim() || all ? (
        <div className="flex-1">
          <div className="px-5 flex items-center justify-between h-11"><span className="text-t4 font-bold">{q.trim() ? 'Results' : 'All places'}</span>{all && !q.trim() && <button className="btn-tertiary" onClick={() => setAll(false)}>Map</button>}</div>
          <PlaceList rows={rows} />
        </div>
      ) : (<>
        <ShopMap pins={rows} selected={sel} onPin={id => (sel === id ? openPlace(id) : setSel(id))} className="h-[300px] shrink-0" />
        <div className="flex items-center justify-between pl-5 pr-3 h-11 mt-2"><span className="text-t4 font-bold" style={{ fontStretch: '112%' }}>Near you</span><button onClick={() => setAll(true)} className="h-11 px-2 text-[14px] font-semibold text-soft">See all</button></div>
        <div className="flex gap-3 px-5 pb-4 overflow-x-auto hide-scroll">
          {rows.map(({ place: p, visited }) => (
            <button key={p.id} onClick={() => openPlace(p.id)} className="shrink-0 w-[156px] rounded-lg bg-surface p-1.5 text-left">
              <span className="relative block w-full h-[100px] rounded-[10px] overflow-hidden"><img src={placePhoto(p.id, true)} alt="" className="w-full h-full object-cover" /><StatusTag visited={visited} size="sm" className="absolute left-2 top-2" /></span>
              <span className="block px-1 pt-2.5 pb-2"><span className="block text-[14px] leading-[18px] font-extrabold truncate" style={{ fontStretch: '112%' }}>{p.name}</span><span className="block text-mini text-faint truncate">{p.cuisine} · {MILES[p.id]} mi · <OpenStatus placeId={p.id} short /></span></span>
            </button>))}
        </div>
      </>)}
    </div>)
}
