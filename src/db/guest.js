// db/guest.js — what someone without an account saved. Stays on this phone and moves to the account the first time they sign in here.
// Safari can clear it after a week without a visit, so say once: "Safari may clear these after a week. Join to keep them."
import { sb } from '../db.js'
import { isDemo } from '../demo.js'
import { put, keyOf } from '../places.js'
import { isTester } from '../try/mark.js'
const K = 'sb-guest-saves', MAX = 100, SNAP = ['osm_id', 'id', 'name', 'cuisine', 'kind', 'street', 'area', 'lat', 'lng', 'hours', 'website', 'phone', 'diet', 'brand']
let kept = null // read from the phone once: every row on screen asks guestSaved
const read = () => (kept ||= fetchAll())
const fetchAll = () => { try { const l = JSON.parse(localStorage.getItem(K) || '[]'); return Array.isArray(l) ? l.filter(x => x?.key && x.place?.name && Number.isFinite(x.place.lat)) : [] } catch { return [] } }
const write = l => { kept = l; try { if (l.length) localStorage.setItem(K, JSON.stringify(l)); else localStorage.removeItem(K); return true } catch { kept = null; return false } }
/** The places a guest saved, newest first, ready for a list. Call it at start: it also makes the places known (byKey). */
export const guestSaves = () => read().map(x => ({ place: put(x.place), key: x.key, at: x.at }))
export const guestSaved = place => { const k = place.key || keyOf(place); return read().some(x => x.key === k) }
/** Save or remove. -> true (saved) | false (removed) | null (this phone keeps nothing: ask to join instead). */
export function toggleGuestSave(place) {
  if (isDemo(place)) return null
  const key = place.key || keyOf(place), l = read(), had = l.some(x => x.key === key)
  const next = had ? l.filter(x => x.key !== key) : [{ key, at: Date.now(), place: Object.fromEntries(SNAP.map(k => [k, place[k] ?? null])) }, ...l].slice(0, MAX)
  return write(next) ? !had : null
}
let moving = null
/** After signing in: saveOne(place) must put one place on the account and throw when that fails. What got through leaves the phone, the rest waits for next time. Not into a test account: it is deleted, and the places with it. -> how many moved. */
export function moveGuestSaves(saveOne) {
  return (moving ||= (async () => {
    let n = 0; if (!read().length || isTester((await sb.auth.getSession()).data.session?.user?.email)) return 0
    for (const x of read().reverse()) { try { await saveOne(put(x.place)); write(read().filter(y => y.key !== x.key)); n++ } catch { /* stays for next time */ } }
    return n
  })().finally(() => { moving = null }))
}
/** Forget them (someone clears this phone). */
export const wipeGuestSaves = () => write([])
