// Saved.jsx — the Saved tab (owner: you builder). Ordering removed by foundation; not restyled yet.
// Places you saved, clips you saved, dishes you want to try. Swipe a row left to remove (Undo).
import { useRef, useState } from 'react'
import { Bookmark, X } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Seg, Title, Empty, StatusTag, Button } from './ui'
import { byId, item, MILES } from './api'
import { SwipeRow } from './interact'

function Row({ placeId, itemId, title, sub, right, onOpen, onRemove }) {
  const ref = useRef(null)
  return (
    <li className="px-4 py-1.5"><SwipeRow onLeft={onRemove}><div className="flex items-center gap-3 p-2.5 rounded-lg bg-surface">
      <button onClick={() => onOpen(ref.current)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
        <span ref={ref} className="relative shrink-0"><Thumb placeId={placeId} itemId={itemId} cls="w-16 h-16" round="rounded-md" /></span>
        <span className="min-w-0"><span className="block text-ui font-semibold leading-tight truncate">{title}</span><span className="block text-cap text-muted truncate mt-0.5">{sub}</span></span>
      </button>
      {right}
    </div></SwipeRow></li>)
}

export default function Saved() {
  const { s, feedAll, openPlace, go, removeWithUndo, visited } = useApp()
  const [t, setT] = useState('places')
  const vids = feedAll.filter(f => s.saved[f.id])
  const dishes = Object.keys(s.wantToTry).flatMap(p => s.wantToTry[p].map(i => ({ placeId: p, it: item(p, i) })))
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k] && byId[k])
  const x = 'w-11 h-11 grid place-items-center text-muted shrink-0'
  return (
    <div className="screen pb-10">
      <Title>Saved</Title>
      <Seg tabs={[['places', 'Places'], ['dishes', 'Want to try'], ['clips', 'Clips']]} value={t} onChange={setT} />
      <ul className="mt-3 stagger" key={t}>
        {t === 'places' && (places.length === 0 ? <li><Empty icon={Bookmark} title="No saved places" text="Tap the bookmark on a clip or a place page." action={<Button className="mt-5" onClick={() => go('map')}>Open the map</Button>} /></li> :
          places.map(id => { const r = byId[id]; return <Row key={id} placeId={id} title={r.name} sub={<>{r.cuisine} · {MILES[id]} mi · <StatusTag visited={visited(id)} size="sm" /></>} onOpen={el => openPlace(id, { from: el })} onRemove={() => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${r.name} removed`)} right={<button aria-label={`remove ${r.name}`} data-fx="x" onClick={() => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${r.name} removed`)} className={x}><X size={18} /></button>} /> }))}
        {t === 'dishes' && (dishes.length === 0 ? <li><Empty icon={Bookmark} title="Nothing to try yet" text="Swipe a place's menu and the dishes you want land here." /></li> :
          dishes.map(({ placeId, it }) => <Row key={placeId + it.id} placeId={placeId} itemId={it.id} title={it.name} sub={`${byId[placeId].name} · $${it.price}`} onOpen={el => openPlace(placeId, { dish: it.id, from: el })} onRemove={() => removeWithUndo('wantToTry', o => ({ ...o, [placeId]: o[placeId].filter(i => i !== it.id) }), `${it.name} removed`)} right={<button aria-label={`remove ${it.name}`} data-fx="x" onClick={() => removeWithUndo('wantToTry', o => ({ ...o, [placeId]: o[placeId].filter(i => i !== it.id) }), `${it.name} removed`)} className={x}><X size={18} /></button>} />))}
        {t === 'clips' && (vids.length === 0 ? <li><Empty icon={Bookmark} title="No saved clips" text="Clips you save from the feed show up here." action={<Button className="mt-5" onClick={() => go('watch')}>Open Watch</Button>} /></li> :
          vids.map(f => { const r = byId[f.placeId], it = item(f.placeId, f.itemId); return <Row key={f.id} placeId={f.placeId} itemId={f.itemId} title={it.name} sub={r.name} onOpen={el => openPlace(f.placeId, { dish: it.id, from: el })} onRemove={() => removeWithUndo('saved', o => ({ ...o, [f.id]: false }), 'Clip removed from saved')} /> }))}
      </ul>
    </div>)
}
