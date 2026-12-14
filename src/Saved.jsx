import { useState } from 'react'
import { Bookmark, X, Plus, Flame } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { Thumb, Seg, Title, Empty } from './ui'
import { byId, item } from './data'
import { ALL_DISHES } from './meta'

export default function Saved() {
  const { s, set, feedAll, openRestaurant, go, addToCart, removeWithUndo, rating } = useApp()
  const [t, setT] = useState('videos')
  const vids = feedAll.filter(f => s.saved[f.id])
  const picks = Object.keys(s.picks).flatMap(p => s.picks[p].map(i => ({ placeId: p, it: item(p, i) })))
  const picked = new Set(Object.values(s.picks).flat())
  const trending = ALL_DISHES.filter(d => !picked.has(d.id)).sort((a, b) => b.orders - a.orders).slice(0, 8)
  const saveDish = d => set('picks', p => ({ ...p, [d.placeId]: [...new Set([...(p[d.placeId] || []), d.id])] }))
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k])
  const Row = ({ placeId, itemId, title, sub, right, onClick }) => (
    <div className="rounded-[20px] bg-white/10 p-3 flex items-center gap-3"><button onClick={onClick} className="flex items-center gap-3 flex-1 min-w-0 text-left"><Thumb placeId={placeId} itemId={itemId} cls="w-[72px] h-[72px]" /><div className="min-w-0"><div className="font-extrabold text-[17px] leading-tight truncate">{title}</div><div className="text-sm text-white/60 truncate">{sub}</div></div></button>{right}</div>)
  return (
    <div className="screen pb-6">
      <Title>Saved</Title>
      <Seg tabs={[['videos', `Videos ${vids.length}`], ['dishes', `Dishes ${picks.length}`], ['places', `Places ${places.length}`]]} value={t} onChange={setT} />
      <div className="px-4 mt-4 space-y-3">
        {t === 'videos' && (vids.length === 0 ? <Empty icon={Bookmark} title="No saved videos" text="Tap Save on any video in the feed." action={<button onClick={() => go('feed')} className="mt-4 rounded-full bg-[var(--hot)] keep-white px-5 py-2.5 font-bold">Open the feed</button>} /> :
          vids.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} placeId={f.placeId} itemId={f.itemId} title={it.name} sub={`${r.name} · $${it.price}`} onClick={() => openRestaurant(f.placeId)} right={<button aria-label="remove saved video" onClick={() => removeWithUndo('saved', o => ({ ...o, [f.id]: false }), `${it.name} removed from saved`)} className="w-10 h-10 grid place-items-center text-white/60"><X size={18} /></button>} /> }))}
        {t === 'dishes' && (picks.length === 0 ? <Empty icon={Bookmark} title="No dishes yet" text="Swipe a restaurant's menu and the ones you like land here." /> :
          picks.map(({ placeId, it }) => <Row key={it.id} placeId={placeId} itemId={it.id} title={it.name} sub={`${byId[placeId].name} · $${it.price}`} onClick={() => openRestaurant(placeId)} right={<div className="flex flex-col gap-1.5"><button aria-label="add pick to cart" onClick={() => addToCart(placeId, it)} className="rounded-full bg-[var(--hot)] keep-white px-3.5 min-h-10 text-xs font-bold">+ Cart</button><button aria-label="remove pick" onClick={() => removeWithUndo('picks', o => ({ ...o, [placeId]: o[placeId].filter(x => x !== it.id) }), `${it.name} removed`)} className="text-xs text-white/60 min-h-10">Remove</button></div>} />))}
        {t === 'places' && (places.length === 0 ? <Empty icon={Bookmark} title="No saved places" text="Open a restaurant and tap its bookmark." /> :
          places.map(id => { const r = byId[id]; return <Row key={id} placeId={id} title={r.name} sub={`${r.cuisine} · ${r.hood} · ★ ${rating(id).toFixed(1)}`} onClick={() => openRestaurant(id)} right={<button aria-label="remove place" onClick={() => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${r.name} removed`)} className="w-10 h-10 grid place-items-center text-white/60"><X size={18} /></button>} /> }))}
      </div>
      {trending.length > 0 && <div className="mt-7 rise-list"><div className="px-4 flex items-center gap-2"><Flame size={18} className="text-[var(--hot)]" /><h2 className="display text-xl font-extrabold">Trending to save</h2></div>
        <div className="flex gap-3 overflow-x-auto px-4 mt-3 pb-1 hide-scroll">{trending.map(d => { const r = byId[d.placeId]; return (
          <div key={d.id} className="shrink-0 w-40 rounded-[20px] bg-white/10 overflow-hidden"><div className="h-28 relative"><DishArt mini iid={d.id} />
            <button aria-label="trend save" onClick={() => saveDish(d)} className="absolute top-1.5 right-1.5 w-10 h-10 rounded-full bg-black/45 backdrop-blur grid place-items-center keep-white"><Bookmark size={16} /></button></div>
            <div className="p-3"><div className="font-bold text-[14px] leading-tight line-clamp-2">{d.name}</div><div className="text-xs text-white/60 mt-0.5 truncate">{r.name}</div>
              <div className="flex items-center justify-between mt-1"><span className="text-sm font-bold">${d.price}</span><button aria-label="trend add" onClick={() => addToCart(d.placeId, d)} className="w-10 h-10 rounded-full bg-[var(--hot)] grid place-items-center keep-white"><Plus size={16} /></button></div></div></div>) })}</div></div>}
    </div>
  )
}
