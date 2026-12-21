// Dock.jsx — bars that sit above the tabs until they are done: a clip on its way up, and the place you are heading to.
import { useLayoutEffect, useRef } from 'react'
import { useApp, useUploads } from './store'
import { legOf } from './places'
import { retry, drop } from './uploads'
import { Icon, PlaceArt } from './ui'
import { run, EASE } from './motion'

export const BAR_H = 62
const useIn = () => { const box = useRef(null); useLayoutEffect(() => { run(box.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.snap(), id: 'dock-in' }) }, []); return box }
const cls = 'relative overflow-hidden h-14 mb-1.5 rounded-lg bg-raised border border-line flex items-center pl-2 pr-0.5'

function TripBar() {
  const { trip, nav, endTrip, now, spot, log } = useApp(), p = trip.place, leg = legOf(p, spot, now), box = useIn()
  return (
    <div ref={box} data-testid="trip-bar" data-float className={cls}>
      <button type="button" onClick={() => nav(`/go/${p.key}`)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left" aria-label={`On your way to ${p.name}, open the route`}>
        <PlaceArt place={p} className="w-10 h-10 rounded-[10px]" glyph={20} />
        <span className="min-w-0"><span className="block text-[14px] leading-[18px] font-extrabold truncate semiwide">{p.name}</span><span className="block text-mini text-soft truncate">{leg.real ? leg.text : 'On your way'}</span></span>
      </button>
      <button type="button" onClick={() => { log('im_here', p); nav('/checkin') }} className="ml-2 h-11 px-3.5 rounded-md bg-gold text-on-gold text-[14px] font-extrabold shrink-0">I&#8217;m here</button>
      <button type="button" onClick={endTrip} aria-label={`Close the trip to ${p.name}`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
function UploadBar({ jobs }) {
  const j = jobs.find(x => x.state === 'stuck') || jobs[0], box = useIn(), stuck = j.state === 'stuck'
  return (
    <div ref={box} data-testid="upload-bar" data-float role="status" className={cls}>
      {!stuck && <span aria-hidden className="absolute left-0 bottom-0 h-[3px] w-full bg-gold origin-left" style={{ transform: `scaleX(${Math.max(0.03, j.pct)})`, transition: 'transform .3s linear' }} />}
      <span className="flex-1 min-w-0 pl-1.5"><span className="block text-[14px] leading-[18px] font-bold truncate">{stuck ? 'Your clip is waiting' : `Posting your clip${jobs.length > 1 ? 's' : ''}`}</span><span className={`block text-mini ${stuck ? 'text-soft line-clamp-2' : 'text-muted tabular'}`}>{stuck ? j.msg : j.pct >= 1 ? 'Almost there' : `${Math.round(j.pct * 100)}%`}</span></span>
      {stuck && <><button type="button" onClick={() => retry(j.id)} className="ml-2 h-11 px-3.5 rounded-md bg-gold text-on-gold text-[14px] font-extrabold shrink-0">Retry</button>
        <button type="button" onClick={() => drop(j.id)} aria-label="Delete this clip instead of posting it" className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button></>}
    </div>)
}
/** Which bars show, and how much room they need. */
export function useDock() { const { trip, uid } = useApp(), jobs = useUploads().filter(j => j.me === uid); return { trip: !!trip, jobs, h: (trip ? BAR_H : 0) + (jobs.length ? BAR_H : 0) } }
export default function Dock({ dock }) { return <>{dock.jobs.length > 0 && <UploadBar jobs={dock.jobs} />}{dock.trip && <TripBar />}</> }
