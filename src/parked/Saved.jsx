// Saved.jsx — the Saved tab (owner: you builder). Three sections: Places, Clips, Want to try.
// Cards follow the Near you cards on the Map (surface card, radius 14, tag + wide name + "Pizza · 0.4 mi · Open").
// Clips are tilted cream polaroids, like the clips row on the place page. Swipe a place or dish left to remove (Undo).
import { useRef, useState } from 'react'
import { useApp } from './store'
import { GoPill, legOf } from './Trip'
import { Thumb, Seg, Chip, Empty, StatusTag, PlaceName, Button, Icon } from './ui'
import { byId, item, MILES, nearby } from './api'
import { SwipeRow } from './interact'
import DishArt from './DishArt'

const dateShort = ts => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const X = ({ label, onClick, cls = '' }) => (
  <button aria-label={label} data-fx="x" onClick={onClick} className={`w-11 h-11 grid place-items-center text-muted shrink-0 ${cls}`}><Icon.Close size={18} /></button>)

// One place as a card: photo, tag, name, "Pizza · 0.4 mi · Open". Also used by Pick for me.
export function PlaceCard({ id, onOpen, onRemove, onSave }) {
  const { visited, lastVisit, now } = useApp(), leg = legOf(id, now)
  const ref = useRef(null), r = byId[id], been = visited(id), last = lastVisit(id)
  const inner = (
    <div className="flex items-center gap-1 rounded-lg bg-surface p-2.5 pr-3">
      <button onClick={() => onOpen(ref.current)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[76px]" aria-label={`${r.name}, open place`}>
        <span ref={ref} className="shrink-0"><Thumb placeId={id} cls={`w-[76px] h-[76px] max-[359px]:w-[56px] max-[359px]:h-[56px] ${leg.ok ? '' : 'opacity-60'}`} round="rounded-md" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 flex-wrap empty:hidden"><StatusTag visited={been} size="sm" />{been && last && <span className="text-mini text-muted">{dateShort(last)}</span>}</span>
          <PlaceName place={r} as="h3" size="sm" className="mt-1 line-clamp-2 !text-[16px] !leading-[20px]" />
          <span className="block text-cap text-soft mt-1">{leg.arrive}</span>
        </span>
      </button>
      {onRemove && <GoPill id={id} />}
      {onSave && <button aria-label={`Save ${r.name}`} onClick={onSave} className="w-11 h-11 grid place-items-center text-gold shrink-0"><Icon.Save size={22} /></button>}
    </div>)
  return <li className="px-5 py-1.5">{onRemove ? <SwipeRow onLeft={onRemove}>{inner}</SwipeRow> : inner}</li>
}

function DishRow({ placeId, it, onOpen, onRemove }) {
  const ref = useRef(null), r = byId[placeId]
  return (
    <li className="px-5 py-1.5"><SwipeRow onLeft={onRemove}>
      <div className="flex items-center gap-1 rounded-lg bg-surface p-2.5 pr-1">
        <button onClick={() => onOpen(ref.current)} className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[64px]">
          <span ref={ref} className="shrink-0"><Thumb placeId={placeId} itemId={it.id} cls="w-16 h-16" round="rounded-md" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-ui font-bold leading-tight line-clamp-2">{it.name}</span>
            <span className="block text-cap text-soft mt-1 truncate">{r.name} · ${it.price}</span>
          </span>
        </button>
        <X label={`Remove ${it.name}`} onClick={onRemove} />
      </div>
    </SwipeRow></li>)
}

// Cream polaroid for a saved clip. Alternating tilt, no counts, no play numbers.
function ClipCard({ f, onOpen, onRemove }) {
  const ref = useRef(null), r = byId[f.placeId], it = item(f.placeId, f.itemId)
  return (
    <li className="relative">
      <button onClick={() => onOpen(ref.current)} className="block w-full text-left text-ink" aria-label={`${it.name} at ${r.name}`}>
        <span ref={ref} className="relative block aspect-[9/16] rounded-[12px] overflow-hidden"><DishArt thumb iid={it.id} />
          <span className="absolute left-1.5 bottom-1.5 w-7 h-7 rounded-full bg-[rgb(18_17_16/.7)] grid place-items-center text-ink"><Icon.Play size={12} /></span>
        </span>
        <span className="block mt-2 text-cap font-bold leading-tight line-clamp-2">{it.name}</span>
        <span className="block text-mini font-semibold leading-tight mt-0.5 truncate opacity-70">{r.name}</span>
      </button>
      <button aria-label={`Remove clip of ${it.name}`} data-fx="x" onClick={onRemove} className="absolute top-0 right-0 w-11 h-11 grid place-items-center text-ink"><span className="w-7 h-7 rounded-full bg-[rgb(18_17_16/.7)] grid place-items-center"><Icon.Close size={14} /></span></button>
    </li>)
}

export default function Saved({ embedded = false }) {
  const { s, feedAll, openPlace, go, removeWithUndo, toggle, say, now } = useApp()
  const [t, setT] = useState('places')
  const vids = feedAll.filter(f => s.liked[f.id])
  const dishes = Object.keys(s.wantToTry).filter(p => byId[p]).flatMap(p => s.wantToTry[p].map(i => ({ placeId: p, it: item(p, i) })).filter(d => d.it))
  const places = Object.keys(s.savedPlaces).filter(k => s.savedPlaces[k] && byId[k])
  const near = (a, b) => legOf(b, now).ok - legOf(a, now).ok || MILES[a] - MILES[b]
  const tonight = places.filter(id => legOf(id, now).ok).sort(near), later = places.filter(id => !legOf(id, now).ok).sort(near)
  const unplace = id => removeWithUndo('savedPlaces', o => ({ ...o, [id]: false }), `${byId[id].name} removed`)
  // An almost empty list gets the nearest places you have not saved or been to, so the screen is useful from day one.
  const ideas = places.length < 2 ? nearby({ filter: 'new', checkins: s.checkins, now, radius: s.radius }).map(x => x.place.id).filter(id => !s.savedPlaces[id]).slice(0, 3) : []
  const toMap = <Button className="mt-5" onClick={() => go('discover')}>Discover places</Button>
  return (
    <div className={embedded ? 'pt-3 pb-4' : 'screen pb-10'}>
      {!embedded && <><div className="px-3 pt-[max(8px,env(safe-area-inset-top))]"><button type="button" onClick={() => go('you')} aria-label="back to You" className="inline-flex items-center gap-1 h-11 px-2 text-cap font-bold text-muted"><Icon.Back size={16} />You</button></div>
      <h1 className="px-5 display text-t2 pb-3">Saved</h1></>}
      {embedded
        ? <div className="flex gap-2 px-5" role="tablist" aria-label="Saved">{[['places', 'Places'], ['clips', 'Clips'], ['dishes', 'Want to try']].map(([k, l]) => <Chip key={k} role="tab" aria-selected={t === k} on={t === k} onClick={() => setT(k)}>{l}</Chip>)}</div>
        : <Seg tabs={[['places', 'Places'], ['clips', 'Clips'], ['dishes', 'Want to try']]} value={t} onChange={setT} />}
      <div key={t} className="fade-up">
        {t === 'places' && (places.length === 0
          ? <Empty icon={Icon.Save} title="No saved places yet" text="Tap the bookmark on a place and it waits here. Find one on Discover." action={toMap} />
          : [['You could go now', tonight], ['Closed right now', later]].map(([h, ids]) => ids.length > 0 && <section key={h} className="mt-5"><h2 className="px-5 mb-1 text-cap font-bold text-soft">{h}</h2><ul className="min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:items-start">{ids.map(id => <PlaceCard key={id} id={id} onOpen={el => openPlace(id, { from: el })} onRemove={() => unplace(id)} />)}</ul></section>))}
        {t === 'places' && places.length > 0 && <p className="px-5 mt-2 text-mini text-muted">Swipe a place left to remove it.</p>}
        {t === 'places' && ideas.length > 0 && <section className="mt-6" data-testid="saved-ideas">
          <h2 className="px-5 text-t4 font-bold" style={{ fontStretch: '112%' }}>Close by and new to you</h2>
          <ul className="mt-2 min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:items-start">{ideas.map(id => <PlaceCard key={id} id={id} onOpen={el => openPlace(id, { from: el })} onSave={() => { toggle('savedPlaces', id); say(`${byId[id].name} saved`) }} />)}</ul>
        </section>}
        {t === 'clips' && (vids.length === 0
          ? <Empty icon={Icon.Video} title="No saved clips" text="Tap the heart on a clip and it lands here." action={<Button className="mt-5" onClick={() => go('watch')}>Open Watch</Button>} />
          : <ul className="mt-5 px-5 grid grid-cols-2 min-[1024px]:grid-cols-3 gap-x-4 gap-y-5">{vids.map((f, k) => <ClipCard key={f.id} f={f} k={k} onOpen={el => openPlace(f.placeId, { dish: f.itemId, from: el })} onRemove={() => removeWithUndo('liked', o => ({ ...o, [f.id]: false }), 'Clip removed from saved')} />)}</ul>)}
        {t === 'dishes' && (dishes.length === 0
          ? <Empty icon={Icon.Heart} title="Nothing to try yet" text="Swipe right on a dish in a place's menu and it waits here. Find a place on the Map." action={toMap} />
          : <ul className="mt-3 min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:items-start">{dishes.map(({ placeId, it }) => <DishRow key={placeId + it.id} placeId={placeId} it={it} onOpen={el => openPlace(placeId, { dish: it.id, from: el })} onRemove={() => removeWithUndo('wantToTry', o => ({ ...o, [placeId]: o[placeId].filter(i => i !== it.id) }), `${it.name} removed`)} />)}</ul>)}
      </div>
    </div>)
}
