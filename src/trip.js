// trip.js — "I am going there": what a trip is, where it stands right now, and the plain sums around it. No React, no server (db/visits.js, store.jsx).
// trip = { place, at, mode, mins, clip: { id, seen, cover, dish } | null, id: the server's row or null, when: ms | null, asked: ms | null }
//   at = when you pressed the button. when = the time you want to eat, for "Later tonight". asked = when "Did you make it?" was shown.
import { arrival, clock, clockAt } from './hours.js'
import { driveMins, legOf, metersTo, REACH, walkMins } from './places.js'

const MIN = 6e4, H = 60 * MIN
export const KEEP = 7 * 24 * H // a trip nobody answered is forgotten after a week
export const LATE = 90 * MIN // this long after you should have been there, the app asks instead of leading the way
export const LONG_WALK = 12 // minutes. Past this the car comes first
/** walk or drive, for this many minutes on foot. */
export const modeFor = walk => (walk > LONG_WALK ? 'drive' : 'walk')
/** legOf for the way itself: past a 12 minute walk the car comes first, and somebody who chose to walk or drive keeps that. trip = { mode } or null. */
export function wayOf(place, spot, now, trip = null) {
  const l = legOf(place, spot, now); if (l.demo) return l
  const w = walkMins(l.mi), mode = trip?.mode || modeFor(w), mins = mode === 'walk' ? w : driveMins(l.mi), a = arrival(place, now, mins)
  return { ...l, mode, mins, text: `${mins} min ${mode}`, ok: a.ok, at: a.at, arrive: a.ok && !l.real ? '' : a.text }
}
/** When to leave to be there on time, 5 minutes to spare. */
export const leaveAt = t => t.when - ((t.mins || 0) + 5) * MIN
/** 'later' it is planned, not yet time | 'leave' time to go | 'going' on the way | 'ask' it should be over: did you make it? | 'over' forget it.
 *  A trip that was already asked about once, in an earlier visit to the app (asked < opened), is over. */
export function phaseOf(t, at = Date.now(), opened = 0) {
  if (!t?.place) return 'over'
  const start = t.when || t.at
  if (at - Math.max(t.at, start) > KEEP || (t.asked && t.asked < opened)) return 'over'
  if (t.when && !t.left && at < leaveAt(t)) return 'later' // left = "Go now instead": on the way before the planned time
  if (at > start + LATE) return 'ask'
  return t.when && !t.left ? 'leave' : 'going'
}
/** What the phone keeps, checked when the app starts: a broken or old one is dropped. */
export const sane = (t, at = Date.now()) => (t?.place?.key && Number.isFinite(t.place.lat) && Number.isFinite(t.at) && t.at <= at + H && !/^demo-/.test(t.place.key) && phaseOf(t, at) !== 'over' ? t : null)
/** The server's row (my_trip) as a trip, for a phone that forgot. place and clip are looked up by the caller. */
export function fromRow(r, place, clip = null) {
  const at = Date.parse(r.started_at), eta = r.eta_at ? Date.parse(r.eta_at) : null, later = eta && eta - at > 45 * MIN
  return { id: r.id, place, at, mode: r.mode === 'drive' ? 'drive' : 'walk', mins: eta && !later ? Math.round((eta - at) / MIN) : 0, when: later ? eta : null, clip, asked: null }
}

// ---- where the phone is
/** Standing at the place of the trip? 'door' (100 m, a good position: enough to check in by itself), 'near' (the server would say yes) or null. */
export function atPlace(gps, place, at = Date.now()) {
  if (!gps || !place || gps.accuracy > 200 || (gps.at && at - gps.at > 3 * MIN)) return null
  const m = metersTo(gps, place); return m <= 100 && gps.accuracy <= 100 ? 'door' : m <= REACH ? 'near' : null
}
/** Without a trip: the one known place you must be in, or null when it could be the shop next door. 45 m, a sharp position, and nobody else half as close. */
export function sureAt(gps, places, at = Date.now()) {
  if (!gps || gps.accuracy > 45 || (gps.at && at - gps.at > 3 * MIN)) return null
  let a = null, b = Infinity; for (const p of places) { if (p.gone || Math.abs(p.lat - gps.lat) > 0.004) continue; const m = metersTo(gps, p); if (!a || m < a.m) { b = a ? a.m : Infinity; a = { p, m } } else if (m < b) b = m }
  return a && a.m <= 45 && b >= Math.max(30, a.m * 2) ? a.p : null
}
/** How much of the way is done, 0 to 1. first = the distance when you left, in miles. */
export const doneOf = (mi, first) => (first > 0.01 ? Math.max(0, Math.min(1, 1 - mi / first)) : 0)
/** "7:30pm" of a moment, on the clock now uses (the tests can turn it, then there is no ymd). */
export const at12 = (ms, now, at = Date.now()) => (now.ymd ? clockAt(ms) : clock(now.mins + Math.floor(ms / MIN) - Math.floor(at / MIN)))
