// Trip.jsx — everything about getting there tonight, said the same way on every screen.
//   useLeg(id)     { mins, mode, text: "8 min walk", ...arrival } : the easiest way there, and when you would arrive
//   <GoPill id />  the one gold "go" button on photos and rows: arrow + minutes
//   <TripBar />    the place you are on your way to, above the tabs on every screen until you check in or close it
import { useLayoutEffect, useRef } from 'react'
import { useApp } from './store'
import { byId, MILES, walkMins, driveMins } from './api'
import { arrival } from './hours'
import { placePhoto } from './photos'
import { Icon } from './ui'
import { run, EASE } from './motion'

const FAR = 30 // more than a 30 minute walk: show the drive instead
export function legOf(id, now) {
  const w = walkMins(MILES[id]), mode = w <= FAR ? 'walk' : 'drive', mins = mode === 'walk' ? w : driveMins(MILES[id])
  const a = arrival(id, now, mins)
  return { mode, mins, text: `${mins} min ${mode}`, ok: a.ok, at: a.at, arrive: a.text }
}
export const useLeg = id => { const { now } = useApp(); return legOf(id, now) }

export function GoPill({ id, className = '', quiet }) {
  const { nav } = useApp(), leg = useLeg(id)
  return (
    <button type="button" onClick={e => { e.stopPropagation(); nav(`/go/${id}`) }} aria-label={`Go there: ${byId[id].name}, ${leg.text}`}
      className={`h-11 pl-3 pr-3.5 rounded-full inline-flex items-center gap-1.5 text-[14px] font-extrabold whitespace-nowrap tabular shrink-0 ${quiet || !leg.ok ? 'border-[1.5px] border-line text-ink' : 'bg-gold text-on-gold'} ${className}`}>
      <Icon.Go size={15} />{leg.mins} min
    </button>)
}

export const TRIP_H = 64
export function TripBar({ className = '' }) {
  const { trip, nav, endTrip } = useApp(), box = useRef(null), id = trip?.placeId
  useLayoutEffect(() => { run(box.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 480, easing: EASE.snap(), id: 'trip-in' }) }, [id])
  if (!id) return null
  return <Bar key={id} id={id} box={box} nav={nav} endTrip={endTrip} className={className} />
}
function Bar({ id, box, nav, endTrip, className }) {
  const p = byId[id], leg = useLeg(id)
  return (
    <div ref={box} data-testid="trip-bar" data-float className={`h-14 rounded-lg bg-raised border border-line flex items-center pl-1.5 pr-0.5 ${className}`}>
      <button type="button" onClick={() => nav(`/go/${id}`)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left" aria-label={`On your way to ${p.name}, open the route`}>
        <img src={placePhoto(id, true)} alt="" className="w-11 h-11 rounded-[10px] object-cover shrink-0" />
        <span className="min-w-0"><span className="block text-[14px] leading-[18px] font-extrabold truncate semiwide">{p.name}</span><span className="block text-mini text-soft truncate">{leg.ok ? `${leg.text} · open now` : leg.arrive}</span></span>
      </button>
      <button type="button" onClick={() => nav('/checkin')} className="ml-2 h-11 px-3.5 rounded-md bg-gold text-on-gold text-[14px] font-extrabold shrink-0">I&#8217;m here</button>
      <button type="button" onClick={endTrip} aria-label={`Close the trip to ${p.name}`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
