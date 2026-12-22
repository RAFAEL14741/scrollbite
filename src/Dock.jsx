// Dock.jsx — bars that sit above the tabs until they are done: a clip on its way up, and the place you are heading to.
import { useLayoutEffect, useRef, useState } from 'react'
import { useApp, useUploads } from './store'
import { legOf } from './places'
import { retry, drop } from './uploads'
import { Icon, Button, Dots, PlaceArt } from './kit'
import { run, EASE } from './motion'

export const BAR_H = 62
const useIn = () => { const box = useRef(null); useLayoutEffect(() => { run(box.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.snap(), id: 'dock-in' }) }, []); return box }
const cls = 'relative overflow-hidden h-14 mb-1.5 rounded-md bg-white shadow-float flex items-center pl-1.5 pr-0.5'

function TripBar() {
  // I'M HERE is the big button in the middle of the tabs (imHere in store.jsx), so the bar itself only says where and how far.
  const { trip, nav, endTrip, now, spot, check } = useApp(), p = trip.place, busy = check.key === p.key && ['working', 'slow', 'slower'].includes(check.state), leg = legOf(p, spot, now), box = useIn()
  return (
    <div ref={box} data-testid="trip-bar" data-float className={cls}>
      <button type="button" onClick={() => nav(`/go/${p.key}`)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left" aria-label={`On your way to ${p.name}, open the route`}>
        <PlaceArt place={p} size={44} className="scale-[.88]" />
        <span className="min-w-0"><span className="block text-cap font-bold truncate">{p.name}</span><span className="block text-mini text-soft truncate">{busy ? check.text || 'One moment' : [leg.real ? leg.text : 'On your way', leg.arrive ? leg.arrive.charAt(0).toLowerCase() + leg.arrive.slice(1) : null].filter(Boolean).join(', ')}</span></span>
      </button>
      {busy && <span className="mr-2"><Dots /></span>}
      <button type="button" onClick={endTrip} aria-label={`Close the trip to ${p.name}`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
function UploadBar({ jobs }) {
  const j = jobs.find(x => x.state === 'stuck') || jobs[0], box = useIn(), stuck = j.state === 'stuck'
  return (
    <div ref={box} data-testid="upload-bar" data-float role="status" className={cls}>
      {!stuck && <span aria-hidden className="absolute left-0 bottom-0 h-[3px] w-full bg-gold origin-left" style={{ transform: `scaleX(${Math.max(0.03, j.pct)})`, transition: 'transform .3s linear' }} />}
      <span className="flex-1 min-w-0 pl-1.5"><span className="block text-cap font-bold truncate">{stuck ? 'Your clip is waiting' : `Posting your clip${jobs.length > 1 ? 's' : ''}`}</span><span className={`block text-mini ${stuck ? 'text-soft line-clamp-2' : 'text-muted tabular'}`}>{stuck ? j.msg : j.pct >= 1 ? 'Almost there' : `${Math.round(j.pct * 100)}%`}</span></span>
      {stuck && <><Button size="md" variant="outline" className="ml-2 shrink-0" onClick={() => retry(j.id)}>Retry</Button>
        <button type="button" onClick={() => drop(j.id)} aria-label="Delete this clip instead of posting it" className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button></>}
    </div>)
}
/** Rafael turned posting off for everybody (the red switch on his desk). Said once per visit, then it is out of the way. */
function PausedBar({ onClose }) {
  const box = useIn()
  return (
    <div ref={box} data-testid="paused-bar" data-float role="status" className={cls}>
      <span className="flex-1 min-w-0 pl-2.5"><span className="block text-cap font-bold truncate">Posting is paused</span><span className="block text-mini text-soft truncate">Looking around works.</span></span>
      <button type="button" onClick={onClose} aria-label="Close this message" className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
/** Which bars show, and how much room they need. */
export function useDock() { const { trip, uid, posting } = useApp(), [read, setRead] = useState(false), jobs = useUploads().filter(j => j.me === uid), off = !posting && !read && !jobs.length && !trip; return { trip: !!trip, jobs, off, read: () => setRead(true), h: (trip ? BAR_H : 0) + (jobs.length ? BAR_H : 0) + (off ? BAR_H : 0) } }
export default function Dock({ dock }) { return <>{dock.off && <PausedBar onClose={dock.read} />}{dock.jobs.length > 0 && <UploadBar jobs={dock.jobs} />}{dock.trip && <TripBar />}</> }
