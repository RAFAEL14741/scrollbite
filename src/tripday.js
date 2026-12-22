// tripday.js — the rest of the sums around a trip, for the screens that load later: half hours tonight, the calendar file, the walked part of the route, the next place.
import { openState } from './hours.js'
import { leaveAt } from './trip.js'

const MIN = 6e4, H = 60 * MIN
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

// ---- instead of a locked door
/** The nearest open place with the same food, else the same kind: a row of openNear, or null. foodOf = (place) => id of its picture. */
export function instead(place, rows, foodOf) { const l = rows.filter(r => r.kind === 'open' && r.place.key !== place.key), f = foodOf(place); return l.find(r => foodOf(r.place) === f) || l.find(r => r.place.kind === place.kind) || l[0] || null }
