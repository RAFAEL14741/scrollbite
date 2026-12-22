// Dock.jsx — bars that sit above the tabs until they are done: a clip on its way up, and the place you are heading to.
import { useLayoutEffect, useRef } from 'react'
import { useApp, useUploads } from './store'
import { legOf } from './places'
import { retry, drop } from './uploads'
import { Icon, Button, Dots, PlaceArt } from './ui'
import { run, EASE } from './motion'

export const BAR_H = 62
const useIn = () => { const box = useRef(null); useLayoutEffect(() => { run(box.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.snap(), id: 'dock-in' }) }, []); return box }
const cls = 'relative overflow-hidden h-14 mb-1.5 rounded-md bg-white shadow-float flex items-center pl-1.5 pr-0.5'

function TripBar() {
  const { trip, nav, endTrip, now, spot, log, doCheckIn, check } = useApp(), p = trip.place, busy = check.key === p.key && ['working', 'slow', 'slower'].includes(check.state), leg = legOf(p, spot, now), box = useIn()
  // Straight to this place. When it cannot (too far, no location) the route page opens and says why.
  const here = async () => { log('im_here', p); const r = await doCheckIn(p); if (!r.ok && !['guest', 'busy'].includes(r.state)) nav(`/go/${p.key}`) }
  return (
    <div ref={box} data-testid="trip-bar" data-float className={cls}>
      <button type="button" onClick={() => nav(`/go/${p.key}`)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left" aria-label={`On your way to ${p.name}, open the route`}>
        <PlaceArt place={p} size={44} className="scale-[.88]" />
        <span className="min-w-0"><span className="block text-[14px] leading-[18px] font-bold truncate">{p.name}</span><span className="block text-mini text-soft truncate">{leg.real ? leg.text : 'On your way'}</span></span>
      </button>
      <Button size="md" variant="outline" className="ml-2 shrink-0" disabled={busy} onClick={here}>{busy ? <Dots /> : <>I&#8217;m here</>}</Button>
      <button type="button" onClick={endTrip} aria-label={`Close the trip to ${p.name}`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
function UploadBar({ jobs }) {
  const j = jobs.find(x => x.state === 'stuck') || jobs[0], box = useIn(), stuck = j.state === 'stuck'
  return (
    <div ref={box} data-testid="upload-bar" data-float role="status" className={cls}>
      {!stuck && <span aria-hidden className="absolute left-0 bottom-0 h-[3px] w-full bg-gold origin-left" style={{ transform: `scaleX(${Math.max(0.03, j.pct)})`, transition: 'transform .3s linear' }} />}
      <span className="flex-1 min-w-0 pl-1.5"><span className="block text-[14px] leading-[18px] font-bold truncate">{stuck ? 'Your clip is waiting' : `Posting your clip${jobs.length > 1 ? 's' : ''}`}</span><span className={`block text-mini ${stuck ? 'text-soft line-clamp-2' : 'text-muted tabular'}`}>{stuck ? j.msg : j.pct >= 1 ? 'Almost there' : `${Math.round(j.pct * 100)}%`}</span></span>
      {stuck && <><Button size="md" variant="outline" className="ml-2 shrink-0" onClick={() => retry(j.id)}>Retry</Button>
        <button type="button" onClick={() => drop(j.id)} aria-label="Delete this clip instead of posting it" className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button></>}
    </div>)
}
/** Which bars show, and how much room they need. */
export function useDock() { const { trip, uid } = useApp(), jobs = useUploads().filter(j => j.me === uid); return { trip: !!trip, jobs, h: (trip ? BAR_H : 0) + (jobs.length ? BAR_H : 0) } }
export default function Dock({ dock }) { return <>{dock.jobs.length > 0 && <UploadBar jobs={dock.jobs} />}{dock.trip && <TripBar />}</> }
