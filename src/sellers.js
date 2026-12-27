// sellers.js — people who sell food without a restaurant, as buyers see them. ONE place for the rule: a seller's place is on the map,
// in Pick, near you and in check-in only while a spot is live. places.js asks here about every place it learns; hours.js reads what we
// put on it (seller, away, from, until, say). With the switch `sellers` off nothing is asked and no place is touched.
import { useEffect, useSyncExternalStore } from 'react'
import { put, setSellers } from './places.js'
import { flagsHeard } from './db/flags.js'

const NY = 'America/New_York', KEPT = 'sb-sellers'
const fmt = o => new Intl.DateTimeFormat('en-US', { timeZone: NY, ...o }), TIME = fmt({ hour: 'numeric', minute: '2-digit' }), WEEK = fmt({ weekday: 'short' }), SHORT = fmt({ month: 'short', day: 'numeric' }), YMD = new Intl.DateTimeFormat('en-CA', { timeZone: NY })
/** "8 PM", "8:30 PM". */
export const timeSay = ms => TIME.format(ms).replace(':00', '').replace(/\s/g, ' ')
const days = (a, b) => Math.round((Date.parse(YMD.format(b)) - Date.parse(YMD.format(a))) / 864e5)
/** "Today", "Tomorrow", "Sat", or "Jan 5" a week or more away. */
export const daySay = (ms, now = Date.now()) => { const n = days(now, ms); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? WEEK.format(ms) : SHORT.format(ms) }
/** '2026-12-20' -> "December 20, 2026". */
export const dateSay = ymd => (ymd ? new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }).format(Date.parse(String(ymd).slice(0, 10) + 'T12:00:00Z')) : '')

/** A row of sellers_checked at a moment: { checked, kind, live, next: { from, street } | null, from, until, street }. Times in ms. */
export function spotOf(row, now = Date.now()) {
  const s = row.spot, from = Date.parse(s?.from), until = Date.parse(s?.until), live = from <= now && now < until, soon = now < from && from < until
  return { checked: row.checked_on, kind: row.kind, live, next: soon ? { from, street: s.street || null } : null, from: live ? from : null, until: live ? until : null, street: live ? s.street || null : null }
}
/** "Here until 8 PM, Frankford Ave" | "Next: Sat 2 PM, Cottman Ave" | "Not out right now". */
export const spotSay = (s, now = Date.now()) => (s.live ? ['Here until ' + timeSay(s.until), s.street].filter(Boolean).join(', ') : s.next ? [`Next: ${daySay(s.next.from, now)} ${timeSay(s.next.from)}`, s.next.street].filter(Boolean).join(', ') : 'Not out right now')
/** The next moment any of these changes, or null. */
export const nextChange = (list, now = Date.now()) => { const t = (list || []).flatMap(r => [Date.parse(r.spot?.from), Date.parse(r.spot?.until)]).filter(x => x > now); return t.length ? Math.min(...t) : null }

let rows = new Map(), dropped = new Set(), n = 0
const ears = new Set()
/** What a place wears because it is a seller's, or null. A seller's place has no osm_id and is in the list (or was, a moment ago: expired or paused). */
export function wears(p, now = Date.now()) {
  if (p.osm_id || !p.id) return null
  const r = rows.get(p.id), off = { seller: true, away: true, from: null, until: null, say: 'Not out right now', hours: null }
  if (!r) return dropped.has(p.id) ? off : null
  if (r.off) return off // paused, or a paper ran out: not out, never "closed for good"
  const s = spotOf(r, now), at = s.live && r.spot.lat != null ? { lat: r.spot.lat, lng: r.spot.lng } : null
  return { seller: true, away: !s.live, from: s.from, until: s.until, say: spotSay(s, now), hours: null, ...(s.street && { street: s.street }), ...at }
}
/** The list from the server, or null: there are no sellers (switch off). true = a place changed. */
export function apply(list) {
  const next = new Map((list || []).map(r => [r.place_id, r]))
  if (list) { rows.forEach((_, id) => next.has(id) || dropped.add(id)); next.forEach((_, id) => dropped.delete(id)) } else dropped = new Set()
  rows = next; n++
  try { if (list?.length) localStorage.setItem(KEPT, JSON.stringify(list)); else localStorage.removeItem(KEPT) } catch { /* storage is off */ }
  const changed = setSellers(rows.size || dropped.size ? wears : null); ears.forEach(f => f()); return changed
}
// What this phone heard last holds until the server answers again: somebody who is not out must not flash onto the map at the start.
try { const k = JSON.parse(localStorage.getItem(KEPT)); if (Array.isArray(k)) apply(k) } catch { /* no storage here */ }

/** Keeps the list fresh: once, when you come back to the app, every few minutes, and the moment a spot starts or ends. touch = places changed. Quiet on failure. */
export function useSellerWatch(flags, touch) {
  const on = !!flags.sellers, heard = flagsHeard()
  useEffect(() => {
    if (!heard) return undefined
    if (!on) { if (rows.size || dropped.size) { apply(null); touch() } return undefined }
    let live = true, timer, list = null
    const show = l => { list = l; apply(l); touch(); clearTimeout(timer); const t = nextChange(l); if (t) timer = setTimeout(() => { show(list); load() }, Math.min(t - Date.now() + 250, 2e9)) }
    const load = async () => {
      if (document.hidden) return
      try {
        const [{ checkedSellers }, db] = await Promise.all([import('./db/sellers.js'), import('./db.js')]), l = (await checkedSellers()) || []; if (!live) return
        show(l)
        // Who is out now: their row has where the pin goes, also for somebody this phone never heard of.
        const out = await Promise.all(l.filter(r => !r.off && spotOf(r).live).map(r => db.getPlaceById(r.place_id).catch(() => null))); if (!live) return
        out.forEach(p => p && put(p)); if (out.some(Boolean)) touch()
      } catch (e) { if (live && e.code === 'off') show(null) } // any other failure: what we had stays, nothing is said
    }
    const back = () => load()
    load(); const every = setInterval(load, 4 * 6e4); document.addEventListener('visibilitychange', back); addEventListener('sb:sellers', back)
    return () => { live = false; clearTimeout(timer); clearInterval(every); document.removeEventListener('visibilitychange', back); removeEventListener('sb:sellers', back) }
  }, [on, heard, touch])
}
/** For a place: { checked, kind, live, next, until, street } | null (not a seller, or the switch is off). */
export function useSeller(place) {
  useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => n)
  const r = place && !place.osm_id && rows.get(place.id)
  return r && !r.off ? spotOf(r) : null
}
