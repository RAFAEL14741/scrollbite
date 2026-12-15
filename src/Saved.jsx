import { useRef, useState } from 'react'
import { Bookmark, X, Plus, Play, Star } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { Thumb, Seg, Title, Empty, Section, Rating } from './ui'
import { byId, item, ALL_DISHES } from './api'
import { SwipeRow } from './interact'
import { flyToBag } from './fx'
import { Swap, useDone } from './motion'
import { Check } from 'lucide-react'

// Swipe right = add to bag, swipe left = remove (with Undo). The buttons on the right stay for taps.
function Row({ placeId, itemId, title, sub, right, onOpen, tall, onAdd, onRemove }) {
  const ref = useRef(null)
  return (
    <li className="px-4 py-1.5"><SwipeRow onRight={onAdd} onLeft={onRemove}><div className="flex items-center gap-3 p-2.5 rounded-md bg-raised card-shadow">
      <button onClick={() => onOpen(ref.current)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
        <span ref={ref} className="relative shrink-0"><Thumb placeId={placeId} itemId={itemId} cls={tall ? 'w-14 h-[72px]' : 'w-16 h-16'} />{tall && <span className="absolute left-1 bottom-1 w-5 h-5 rounded-full bg-black/45 grid place-items-center"><Play size={9} fill="#fff" color="#fff" /></span>}</span>
        <span className="min-w-0"><span className="block text-ui font-semibold leading-tight truncate">{title}</span><span className="block text-cap text-muted truncate mt-0.5">{sub}</span></span>
      </button>
      {right}
    </div></SwipeRow></li>)
}

// "+ Cart" morphs to a popping check for a beat after it adds.
function CartBtn({ onAdd }) {
  const [on, fire] = useDone(1200)
  return <button aria-label="add pick to cart" onClick={e => { onAdd(e); fire() }} className={`btn btn-sm text-white ${on ? 'bg-leaf' : 'bg-accent'}`}><Swap k={on ? 'd' : 'i'} cls="inline-flex items-center gap-1.5">{on ? <><Check size={14} strokeWidth={3} className="check-pop" /> Added</> : <><Plus size={14} strokeWidth={2.6} /> Cart</>}</Swap></button>
}

export default function Saved() {
  const { s, set, feedAll, openRestaurant, go, addToCart, removeWithUndo, rating } = useApp()
  const [t, setT] = useState('videos')
  const vids = feedAll.filter(f => s.saved[f.id])
  const picks = Object.keys(s.picks).flatMap(p => s.picks[p].map(i => ({ placeId: p, it: item(p, i) })))
  const picked = new Set(Object.values(s.picks).flat())
  const trending = ALL_DISHES.filter(d => !picked.has(d.id)).sort((a, b) => b.orders - a.orders).slice(0, 8)
  const saveDish = d => set('picks', p => ({ ...p, [d.placeId]: [...new Set([...(p[d.placeId] || []), d.id])] }))
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k])
  const x = 'w-10 h-10 grid place-items-center text-muted shrink-0'
  return (
    <div className="screen pb-10">
      <Title>List</Title>
      <Seg tabs={[['videos', `Videos ${vids.length}`], ['dishes', `Dishes ${picks.length}`], ['places', `Places ${places.length}`]]} value={t} onChange={setT} />
      <ul className="mt-3 stagger" key={t}>
        {t === 'videos' && (vids.length === 0 ? <li><Empty icon={Bookmark} title="No saved videos" text="Tap Save on any video in the feed." action={<button onClick={() => go('feed')} className="btn btn-primary mt-5">Open the feed</button>} /></li> :
          vids.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} tall placeId={f.placeId} itemId={f.itemId} title={it.name} sub={`${r.name} · $${it.price}`} onOpen={el => openRestaurant(f.placeId, { dish: it.id, from: el })} onAdd={() => addToCart(f.placeId, it)} onRemove={() => removeWithUndo('saved', o => ({ ...o, [f.id]: false }), `${it.name} removed from saved`)} right={<button aria-label="remove saved video" data-fx="x" onClick={() => removeWithUndo('saved', o => ({ ...o, [f.id]: false }), `${it.name} removed from saved`)} className={x}><X size={18} /></button>} /> }))}
        {t === 'dishes' && (picks.length === 0 ? <li><Empty icon={Bookmark} title="No dishes yet" text="Swipe a place's menu and the dishes you like land here." /></li> :
          picks.map(({ placeId, it }) => <Row key={it.id} placeId={placeId} itemId={it.id} title={it.name} sub={`${byId[placeId].name} · $${it.price}`} onOpen={el => openRestaurant(placeId, { dish: it.id, from: el })} onAdd={() => addToCart(placeId, it)} onRemove={() => removeWithUndo('picks', o => ({ ...o, [placeId]: o[placeId].filter(i => i !== it.id) }), `${it.name} removed`)} right={<span className="flex items-center gap-1 shrink-0"><CartBtn onAdd={e => { flyToBag(e.currentTarget); addToCart(placeId, it) }} /><button aria-label="remove pick" data-fx="x" onClick={() => removeWithUndo('picks', o => ({ ...o, [placeId]: o[placeId].filter(i => i !== it.id) }), `${it.name} removed`)} className={x}><X size={18} /></button></span>} />))}
        {t === 'places' && (places.length === 0 ? <li><Empty icon={Bookmark} title="No saved places" text="Open a place and tap its bookmark." /></li> :
          places.map(id => { const r = byId[id]; return <Row key={id} placeId={id} title={r.name} sub={<>{r.cuisine} · {r.hood} · <Rating v={rating(id)} cls="text-ink" /></>} onOpen={el => openRestaurant(id, { from: el })} onRemove={() => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${r.name} removed`)} right={<button aria-label="remove place" data-fx="x" onClick={() => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${r.name} removed`)} className={x}><X size={18} /></button>} /> }))}
      </ul>

    </div>
  )
}
