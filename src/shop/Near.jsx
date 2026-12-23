// Near.jsx — the last thing on a place page: other places to go to, as a row you push sideways. So no page ends in nothing.
// Only on pages we made from the map (and the demo): a shop that made its own page keeps it to itself. Nobody can pay to stand here.
import { useRef } from 'react'
import { useApp } from '../store'
import { isDemo } from '../demo'
import { legOf } from '../places'
import { openState } from '../hours'
import { coverUrl } from '../feed'
import { cutOf } from '../cuts'
import { clipsAt } from '../menu'
import { useNext } from '../next'
import { useGrab } from '../deck'
import { DemoTag, Food, toneOfFood } from '../ui'
import { fitName } from '../fit'
import '../swipe.css'

const low = t => t.charAt(0).toLowerCase() + t.slice(1)
function Card({ p }) {
  const app = useApp(), { spot, now, openPlace } = app, pic = useRef(null), cover = clipsAt(app, p).map(coverUrl).find(Boolean), leg = legOf(p, spot, now), st = openState(p, now), food = cutOf(p)
  return (
    <li><button type="button" ref={pic} onClick={() => openPlace(p, cover ? pic.current : null)} className="near-card" data-photo={!!cover || undefined} data-key={p.key} style={toneOfFood(food.id)}>
      {cover ? <img className="cover" src={cover} alt="" loading="lazy" decoding="async" draggable={false} /> : <><span aria-hidden className="halo" /><Food id={food.id} px={196} className="food" /></>}
      <span className="block p-4"><span className="block display name line-clamp-3" style={{ fontSize: fitName(p.name, 180, 30, 3), lineHeight: 1.06 }}>{p.name}</span><span className="mt-1.5 flex flex-wrap items-center gap-x-2 text-cap font-bold">{isDemo(p) ? <DemoTag on /> : leg.real ? `${leg.mins} min ${leg.mode}` : (p.cuisine || '').split(',')[0]}</span></span></button>
      {st.known && <p className="mt-2 pl-1 text-cap font-semibold text-soft">{st.open ? st.label : low(st.label)}</p>}</li>)
}
export default function Near({ place }) {
  const { nav } = useApp(), { places, title } = useNext(place), row = useRef(null)
  if (!places.length) return null
  return <section className="pt-10 pb-2" data-testid="near-row"><div className="px-5 flex items-end justify-between gap-3"><h2 className="display text-t2">{title}</h2>{places.length > 1 && <button type="button" className="btn-text shrink-0 -my-2" onClick={() => nav(`/place/${place.key}/menu/next`)}>Swipe them</button>}</div><Row box={row}>{places.slice(0, 8).map(p => <Card key={p.key} p={p} />)}</Row></section>
}
function Row({ box, children }) { useGrab(box); return <ul ref={box} className="near-row hide-scroll">{children}</ul> }
