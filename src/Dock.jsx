// Dock.jsx — bars that sit above the tabs until they are done: a clip on its way up, and the place you are heading to.
import { useLayoutEffect, useRef, useState } from 'react'
import { useApp, useUploads } from './store'
import { cutOf } from './cuts'
import { at12, doneOf, leaveAt, wayOf } from './trip'
import { retry, drop, snapshot } from './uploads'
import { Icon, Button, Dots, PlaceArt, toneOfFood } from './kit'
import { run, EASE } from './motion'

export const BAR_H = 62
const useIn = () => { const box = useRef(null); useLayoutEffect(() => { run(box.current, [{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: EASE.snap(), id: 'dock-in' }) }, []); return box }
const cls = 'relative overflow-hidden h-14 mb-1.5 rounded-md bg-white shadow-float flex items-center pl-1.5 pr-0.5'

/** Where a trip stands, in one short line. */
export function tripSays(trip, leg, now) {
  if (trip.phase === 'later') return trip.mins ? `${at12(trip.when, now)}. Leave at ${at12(leaveAt(trip), now)}` : at12(trip.when, now) // no minutes known: no time to leave either
  const left = leg.real ? `${leg.mins} min ${leg.mode}` : 'On your way', by = leg.arrive ? leg.arrive.charAt(0).toLowerCase() + leg.arrive.slice(1) : ''
  return trip.phase === 'leave' ? `Time to go, ${left}` : [left, by].filter(Boolean).join(', ')
}
function TripBar() {
  // I'M HERE is the big button in the middle of the tabs (imHere in store.jsx), so the bar itself only says where and how far.
  const { trip, nav, endTrip, now, spot, check, tripNear } = useApp(), p = trip.place, busy = check.key === p.key && ['working', 'slow', 'slower'].includes(check.state), leg = wayOf(p, spot, now, trip), box = useIn(), k = tripNear ? 1 : leg.real ? doneOf(leg.mi, trip.mi) : 0
  return (
    <div ref={box} data-testid="trip-bar" data-float className={cls} style={toneOfFood(cutOf(p).id)}>
      {trip.phase !== 'later' && <span aria-hidden className="absolute left-0 bottom-0 h-[4px] w-full bg-gold origin-left" style={{ transform: `scaleX(${Math.max(0.04, k)})`, transition: 'transform .6s var(--ease-out)' }} />}
      <button type="button" onClick={() => nav(`/go/${p.key}`)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left" aria-label={`${trip.phase === 'later' ? 'Planned' : 'On your way'}: ${p.name}, ${tripSays(trip, leg, now)}. Open the route`}>
        <PlaceArt place={p} cover={trip.clip?.cover} size={44} className="scale-[.88]" />
        <span className="min-w-0"><span className="block text-cap font-bold truncate">{p.name}</span><span className="block text-mini text-soft truncate">{busy ? check.text || 'One moment' : tripNear ? 'You made it' : tripSays(trip, leg, now)}</span></span>
      </button>
      {busy && <span className="mr-2"><Dots /></span>}
      <button type="button" onClick={endTrip} aria-label={`Close the trip to ${p.name}`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
    </div>)
}
function UploadBar({ jobs }) {
  const { setSheet, say } = useApp(), j = jobs.find(x => x.state === 'stuck') || jobs[0], box = useIn(), stuck = j.state === 'stuck', small = j.state === 'small', name = j.kind === 'image' ? 'photo' : 'clip'
  // It goes on by itself when the signal is back, also while the question is open. So look again at the moment of the yes.
  const del = async () => { const x = snapshot().find(o => o.id === j.id); if (!x) say(`Your ${name} is already posted. You can delete it on You.`); else if (x.state === 'up' && x.pct >= 1) say(`Your ${name} is already going out. You can delete it on You.`); else if (!await drop(x.id)) say('It may be posted already. Try again when you have signal.') }
  return (
    <div ref={box} data-testid="upload-bar" data-float role="status" className={cls}>
      {!stuck && <span aria-hidden className="absolute left-0 bottom-0 h-[4px] w-full bg-gold origin-left" style={{ transform: `scaleX(${Math.max(0.03, j.pct)})`, transition: 'transform .3s linear' }} />}
      {j.thumb && <img src={j.thumb} alt="" className="w-[34px] h-11 rounded-[9px] object-cover ml-1 mr-1.5 shrink-0" />}
      <span className="flex-1 min-w-0 pl-1.5"><span className="block text-cap font-bold truncate">{stuck ? `Your ${name} is waiting` : jobs.length > 1 ? `Posting ${jobs.length} clips` : `Posting your ${name}`}</span><span className={`block text-mini ${stuck ? 'text-soft line-clamp-2' : 'text-muted tabular'}`}>{stuck ? j.msg : j.pct >= 1 ? 'Almost there' : `${small ? 'Making it small, ' : ''}${Math.round(j.pct * 100)}%`}</span></span>
      {stuck && <><Button size="md" variant="outline" className="ml-2 shrink-0" onClick={() => retry(j.id)}>Retry</Button>
        <button type="button" onClick={() => setSheet({ type: 'sure', danger: true, title: `Delete this ${name}?`, text: 'It will not be posted, and it will be gone from this phone.', yes: 'Delete it', no: 'Keep it', onYes: del })} aria-label={`Delete this ${name} instead of posting it`} className="w-11 h-11 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button></>}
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
/** A question to a shop that is still open. */
function AskBar({ ask }) {
  const { nav } = useApp(), box = useIn()
  return (
    <div ref={box} data-testid="ask-bar" data-float role="status" className={cls} style={ask.place ? toneOfFood(cutOf(ask.place).id) : undefined}>
      <button type="button" onClick={() => nav('/ask/' + ask.id)} className="flex-1 min-w-0 h-full flex items-center gap-2.5 text-left">
        {ask.place && <PlaceArt place={ask.place} size={44} className="scale-[.88]" />}
        <span className="min-w-0"><span className="block text-cap font-bold truncate">{ask.place?.name || 'Your question'}</span><span className="block text-mini text-soft truncate">{ask.text}</span></span>
      </button>
      {ask.waiting && <span className="mr-3"><Dots /></span>}
    </div>)
}
/** Which bars show, and how much room they need. */
export function useDock() {
  const { trip: t, uid, posting, tripNear, stay } = useApp(), trip = t && t.phase !== 'ask' && !(tripNear && stay[t.place.key]?.no !== new Date().toDateString()) ? t : null, // at the door the card says it (Nudge.jsx)
     [read, setRead] = useState(false), [ask, setAsk] = useState(null), jobs = useUploads().filter(j => j.me === uid), off = !posting && !read && !jobs.length && !trip
  return { trip: !!trip, jobs, off, ask, setAsk, read: () => setRead(true), h: (trip ? BAR_H : 0) + (jobs.length ? BAR_H : 0) + (off ? BAR_H : 0) + (ask ? BAR_H : 0) }
}
export default function Dock({ dock }) { return <>{dock.off && <PausedBar onClose={dock.read} />}{dock.jobs.length > 0 && <UploadBar jobs={dock.jobs} />}{dock.ask && <AskBar ask={dock.ask} />}{dock.trip && <TripBar />}</> }
