// facts.js — our own looked-up facts (src/facts/*.js) and how they join a place from the map. places.js loads this file by itself, late, so it is not in the first file.
import MAYFAIR from './facts/mayfair.js'
import { parseDay } from './hours.js'

const FILES = [MAYFAIR], OLD = 120 * 864e5 // after this many days we only fill gaps: the map may know better by then
const FILL = ['street', 'phone', 'website', 'hours']
export const NEAR = 250 // meters: a map position and a street address of the same shop are rarely further apart
const plain = t => String(t || '').normalize('NFD').replace(/[̀-ͯ'’.]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const byOsm = new Map(), byName = new Map()
export const FACTS = FILES.flatMap(f => f.places.map(p => ({ checked: f.checked, ...p })))
FACTS.forEach(f => { if (f.osm) byOsm.set(f.osm, f); [f.name, ...(f.also || [])].forEach(n => { const k = plain(n); byName.set(k, [...(byName.get(k) || []), f]) }) })
const meters = (p, [lat, lng]) => Math.hypot((p.lat - lat) * 111320, (p.lng - lng) * 111320 * Math.cos((lat * Math.PI) / 180))
/** What we know about this place, or null: by its map id, else the nearest one with the same name within 250 m. */
export function factOf(p) {
  const f = byOsm.get(p.key); if (f) return f
  const l = (byName.get(plain(p.name)) || []).map(x => [meters(p, x.at), x]).filter(x => x[0] <= NEAR).sort((a, b) => a[0] - b[0])
  return l[0]?.[1] || null
}
/** The place with our facts in it. plainFood(text) = is this only "Restaurant" or "Quick bites"? Then ours says more.
 *  place.facts = { checked, zip, menu, order, dishes, days, of: the hours text these days belong to }. */
export function withFacts(p, plainFood = () => false, at = Date.now()) {
  const f = factOf(p); if (!f) return p
  const fresh = at - Date.parse(f.checked) < OLD, out = { ...p }
  FILL.forEach(k => { out[k] = (fresh ? f[k] ?? p[k] : p[k] ?? f[k]) ?? null })
  if (f.cuisine && (!p.cuisine || plainFood(p.cuisine))) out.cuisine = f.cuisine
  if (f.closed || f.off) out.gone = true; if (f.off) out.off = true
  const same = out.hours && out.hours === f.hours
  out.facts = { checked: f.checked, zip: out.street === f.street ? f.zip || null : null, menu: f.menu || null, order: f.order || null, dishes: f.dishes || [], ours: FILL.filter(k => f[k] && out[k] === f[k]), of: same ? f.hours : null, days: same ? (f.days || []).map(([day, t]) => ({ day, ranges: parseDay(t) })) : [] }
  return out
}
