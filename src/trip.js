// trip.js — "I am going there": what a trip is, where it stands right now, and the plain sums around it. No React, no server (db/visits.js, store.jsx).
// trip = { place, at, mode, mins, clip: { id, seen, cover, dish } | null, id: the server's row or null, when: ms | null, asked: ms | null }
//   at = when you pressed the button. when = the time you want to eat, for "Later tonight". asked = when "Did you make it?" was shown.
import { arrival, clock, openState } from './hours.js'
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
  return { ...l, mode, mins, text: `${mins} min ${mode}`, ok: a.ok, at: a.at, arrive: a.ok && !spot.real ? '' : a.text }
}
/** When to leave to be there on time, 5 minutes to spare. */
export const leaveAt = t => t.when - ((t.mins || 0) + 5) * MIN
/** 'later' it is planned, not yet time | 'leave' time to go | 'going' on the way | 'ask' it should be over: did you make it? | 'over' forget it.
 *  A trip that was already asked about once, in an earlier visit to the app (asked < opened), is over. */
export function phaseOf(t, at = Date.now(), opened = 0) {
  if (!t?.place) return 'over'
  const start = t.when || t.at
  if (at - Math.max(t.at, start) > KEEP || (t.asked && t.asked < opened)) return 'over'
  if (t.when && at < leaveAt(t)) return 'later'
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
/** The street route cut at the point nearest to you: { done: [...], left: [...] } for the map. */
export function cutRoute(coords, at) {
  if (!coords || coords.length < 2 || !at) return { done: null, left: coords }
  const k = Math.cos((at.lat * Math.PI) / 180), X = c => [(c[0] - at.lng) * k, c[1] - at.lat]; let best = null
  for (let i = 0; i < coords.length - 1; i++) {
    const [x1, y1] = X(coords[i]), [x2, y2] = X(coords[i + 1]), dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / l)) : 0, d = (x1 + dx * t) ** 2 + (y1 + dy * t) ** 2
    if (!best || d < best.d) best = { d, i, p: [coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t, coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t] }
  }
  return { done: [...coords.slice(0, best.i + 1), best.p], left: [best.p, ...coords.slice(best.i + 1)] }
}

// ---- later tonight
/** The half hours you can still make today (until 1am), only while it is open: [{ mins, ms }]. now = nowPhl(), way = minutes to get there. */
export function slots(place, now, way = 0, at = Date.now()) {
  const out = [], end = now.mins < 300 ? 300 : 1500
  for (let m = Math.ceil((now.mins + way + 20) / 30) * 30; m <= end && out.length < 12; m += 30) {
    const st = openState(place, { ...now, mins: m % 1440, day: m >= 1440 ? (now.day + 1) % 7 : now.day })
    if (st.known && (!st.open || st.left < 30)) continue
    out.push({ mins: m, ms: Math.round((at + (m - now.mins) * MIN) / MIN) * MIN })
  }
  return out
}
export const laterWord = now => (now.mins >= 240 && now.mins < 960 ? 'Later today' : 'Later tonight')
const pad = n => String(n).padStart(2, '0'), utc = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z` }
const say = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')
const fold = l => { const o = []; let s = l; while (new TextEncoder().encode(s).length > 74) { let n = 74; while (new TextEncoder().encode(s.slice(0, n)).length > 74) n--; o.push(s.slice(0, n)); s = ' ' + s.slice(n) } return [...o, s].join('\r\n') }
/** One calendar event with one alarm, at the moment to leave. t = trip with when. */
export function calendar(t, url = '', at = Date.now()) {
  const from = leaveAt(t), p = t.place
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ScrollBite//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${p.key}-${t.when}@scrollbite`, `DTSTAMP:${utc(at)}`, `DTSTART:${utc(from)}`, `DTEND:${utc(t.when + H)}`,
    `SUMMARY:${say(`Leave for ${p.name}`)}`, `LOCATION:${say([p.name, p.street, 'Philadelphia'].filter(Boolean).join(', '))}`, `GEO:${p.lat};${p.lng}`, `DESCRIPTION:${say(`${t.clip?.dish ? t.clip.dish + '. ' : ''}Open ScrollBite when you are there.${url ? ` ${url}` : ''}`)}`, ...(url ? [`URL:${url}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${say(`Time to leave for ${p.name}`)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
/** "7:30pm" of a moment, on the clock now uses (the tests can turn it). */
export const at12 = (ms, now, at = Date.now()) => clock(now.mins + Math.round((ms - at) / MIN))

// ---- instead of a locked door
/** The nearest open place with the same food, else the same kind: a row of openNear, or null. foodOf = (place) => id of its picture. */
export function instead(place, rows, foodOf) { const l = rows.filter(r => r.kind === 'open' && r.place.key !== place.key), f = foodOf(place); return l.find(r => foodOf(r.place) === f) || l.find(r => r.place.kind === place.kind) || l[0] || null }
