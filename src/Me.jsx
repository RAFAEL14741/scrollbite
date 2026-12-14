import { useState } from 'react'
import { Trash2, X, Bookmark, MapPin } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { byId, item } from './data'

export default function Me() {
  const { s, set, openRestaurant, feedAll, reset, say } = useApp()
  const [sure, setSure] = useState(false)
  const picks = Object.keys(s.picks).filter(k => s.picks[k].length)
  const vids = feedAll.filter(f => s.saved[f.id])
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k])
  const Stat = ({ n, l }) => <div className="flex-1 bg-white/10 rounded-2xl py-3 text-center"><div className="display text-2xl font-extrabold">{n}</div><div className="text-[11px] text-white/60">{l}</div></div>
  const H = ({ children }) => <h3 className="display text-lg font-extrabold mt-5 mb-2">{children}</h3>
  const Row = ({ onClick, kind, iid, bg, title, sub, right }) => (
    <div className="flex items-center gap-3 bg-white/10 rounded-2xl p-2 mb-2">
      <button onClick={onClick} className="flex items-center gap-3 flex-1 min-w-0 text-left"><div className="w-14 h-14 rounded-xl overflow-hidden shrink-0"><DishArt mini kind={kind} iid={iid} colors={bg} /></div><div className="min-w-0"><div className="font-semibold truncate">{title}</div><div className="text-xs text-white/60 truncate">{sub}</div></div></button>{right}
    </div>)
  return (
    <div className="screen px-4 pt-[max(16px,env(safe-area-inset-top))] pb-10">
      <div className="flex items-center gap-3"><span className="w-14 h-14 rounded-full bg-[var(--hot)] grid place-items-center display text-2xl font-extrabold">Y</span><div><h1 className="display text-2xl font-extrabold">You</h1><div className="text-xs text-white/60"><MapPin size={12} className="inline -mt-0.5" /> {s.hood === 'All' ? 'Philly' : s.hood}</div></div></div>
      <div className="flex gap-2 mt-4"><Stat n={s.posts.length} l="Videos" /><Stat n={picks.reduce((a, k) => a + s.picks[k].length, 0)} l="Menu picks" /><Stat n={vids.length + places.length} l="Saved" /></div>

      <H>Your videos</H>
      {s.posts.length === 0 && <p className="text-sm text-white/50">Tap + to post your first one.</p>}
      {s.posts.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} onClick={() => openRestaurant(f.placeId)} kind={it.kind} iid={it.id} bg={r.bg} title={it.name} sub={`${r.name}${f.caption ? ' · ' + f.caption : ''}`} right={<button onClick={() => { set('posts', p => p.filter(x => x.id !== f.id)); say('Video deleted') }} className="px-3 text-white/50"><Trash2 size={18} /></button>} /> })}

      <H>Menu picks</H>
      {picks.length === 0 && <p className="text-sm text-white/50">Swipe a menu and your ♥ picks land here.</p>}
      {picks.map(id => { const r = byId[id]; return <Row key={id} onClick={() => openRestaurant(id)} kind={r.menu[0].kind} iid={r.menu[0].id} bg={r.bg} title={r.name} sub={s.picks[id].map(x => r.menu.find(m => m.id === x).name).join(' · ')} right={<button onClick={() => set('picks', p => ({ ...p, [id]: [] }))} className="px-3 text-white/50"><X size={18} /></button>} /> })}

      <H>Saved videos</H>
      {vids.length === 0 && <p className="text-sm text-white/50">Tap the bookmark on a video to save it.</p>}
      {vids.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} onClick={() => openRestaurant(f.placeId)} kind={it.kind} iid={it.id} bg={r.bg} title={it.name} sub={`${r.name} · $${it.price}`} right={<button onClick={() => set('saved', o => ({ ...o, [f.id]: false }))} className="px-3 text-[var(--gold)]"><Bookmark size={20} fill="currentColor" /></button>} /> })}

      <H>Saved places</H>
      {places.length === 0 && <p className="text-sm text-white/50">Tap the bookmark on a restaurant page.</p>}
      {places.map(id => { const r = byId[id]; return <Row key={id} onClick={() => openRestaurant(id)} kind={r.menu[0].kind} iid={r.menu[0].id} bg={r.bg} title={r.name} sub={`${r.cuisine} · ${r.hood}`} right={<button onClick={() => set('savedPlaces', o => ({ ...o, [id]: false }))} className="px-3 text-[var(--gold)]"><Bookmark size={20} fill="currentColor" /></button>} /> })}

      <p className="mt-8 text-[11px] text-white/35 leading-relaxed">Food, drink and barber photos are from <a className="underline" href="https://unsplash.com" target="_blank" rel="noreferrer">Unsplash</a> and are free to use under the Unsplash license. Real restaurant photos replace them once places join.</p>
      <button onClick={() => { if (sure) { reset(); setSure(false); say('Demo data reset') } else { setSure(true); setTimeout(() => setSure(false), 3000) } }} className={`mt-4 w-full rounded-2xl py-3 text-sm font-semibold ${sure ? 'bg-red-600' : 'bg-white/10 text-white/60'}`}>{sure ? 'Tap again to wipe everything' : 'Reset demo data'}</button>
    </div>
  )
}
