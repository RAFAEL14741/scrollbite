import { useState } from 'react'
import { Bookmark, X } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Seg, Title, Empty } from './ui'
import { byId, item } from './data'
import { score } from './meta'

export default function Saved() {
  const { s, set, feedAll, openRestaurant, go, addToCart } = useApp()
  const [t, setT] = useState('videos')
  const vids = feedAll.filter(f => s.saved[f.id])
  const picks = Object.keys(s.picks).flatMap(p => s.picks[p].map(i => ({ placeId: p, it: item(p, i) })))
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k])
  const Row = ({ placeId, itemId, title, sub, right, onClick }) => (
    <div className="rounded-3xl bg-white/10 p-3 flex items-center gap-3"><button onClick={onClick} className="flex items-center gap-3 flex-1 min-w-0 text-left"><Thumb placeId={placeId} itemId={itemId} cls="w-[72px] h-[72px]" /><div className="min-w-0"><div className="font-extrabold text-[17px] leading-tight truncate">{title}</div><div className="text-sm text-white/60 truncate">{sub}</div></div></button>{right}</div>)
  return (
    <div className="screen pb-6">
      <Title>Saved</Title>
      <Seg tabs={[['videos', `Videos ${vids.length}`], ['dishes', `Dishes ${picks.length}`], ['places', `Places ${places.length}`]]} value={t} onChange={setT} />
      <div className="px-4 mt-4 space-y-3">
        {t === 'videos' && (vids.length === 0 ? <Empty icon={Bookmark} title="No saved videos" text="Tap Save on any video in the feed." action={<button onClick={() => go('feed')} className="mt-4 rounded-full bg-[var(--hot)] keep-white px-5 py-2.5 font-bold">Open the feed</button>} /> :
          vids.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} placeId={f.placeId} itemId={f.itemId} title={it.name} sub={`${r.name} · $${it.price}`} onClick={() => openRestaurant(f.placeId)} right={<button aria-label="remove saved video" onClick={() => set('saved', o => ({ ...o, [f.id]: false }))} className="p-2 text-white/40"><X size={18} /></button>} /> }))}
        {t === 'dishes' && (picks.length === 0 ? <Empty icon={Bookmark} title="No dishes yet" text="Swipe a restaurant's menu and the ones you like land here." /> :
          picks.map(({ placeId, it }) => <Row key={it.id} placeId={placeId} itemId={it.id} title={it.name} sub={`${byId[placeId].name} · $${it.price}`} onClick={() => openRestaurant(placeId)} right={<div className="flex flex-col gap-1.5"><button aria-label="add pick to cart" onClick={() => addToCart(placeId, it)} className="rounded-full bg-[var(--hot)] keep-white px-3 py-1.5 text-xs font-bold">+ Cart</button><button aria-label="remove pick" onClick={() => set('picks', o => ({ ...o, [placeId]: o[placeId].filter(x => x !== it.id) }))} className="text-xs text-white/40">Remove</button></div>} />))}
        {t === 'places' && (places.length === 0 ? <Empty icon={Bookmark} title="No saved places" text="Open a restaurant and tap its bookmark." /> :
          places.map(id => { const r = byId[id]; return <Row key={id} placeId={id} title={r.name} sub={`${r.cuisine} · ${r.hood} · ${score(r)}/10`} onClick={() => openRestaurant(id)} right={<button aria-label="remove place" onClick={() => set('savedPlaces', o => ({ ...o, [id]: false }))} className="p-2 text-white/40"><X size={18} /></button>} /> }))}
      </div>
    </div>
  )
}
