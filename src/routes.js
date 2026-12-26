// routes.js — asks the route server (OSRM, run by FOSSGIS, free) for the way there, with its turns. Its rules: at most one question a second, name
// OpenStreetMap, link to "fix the map" (LiveMap.jsx does both), no heavy use. So every question waits in one line here, and answers are kept.
// It sees where you start. Before you press Start that is rounded to about 100 m, while it leads you to about 10 m: a turn cannot be found from a block away.
import { miles, walkMins, driveMins } from './places'
import { minsOf, wayFrom } from './way'
const ROUTER = import.meta.env.VITE_ROUTER || 'https://routing.openstreetmap.de', kept = new Map()
let line = Promise.resolve(), last = 0
/** skip() = an answer that needs no question (kept, or nobody waits any more): then it takes no place in the line. */
const turn = (skip, fn) => { const p = line.then(async () => { let x = skip(); if (x) return x; const w = last + 1100 - Date.now(); if (w > 0) { await new Promise(r => setTimeout(r, w)); x = skip(); if (x) return x } last = Date.now(); return fn() }); line = p.catch(() => {}); return p }
/** { way, coords, mins, miles, live } from a to place b. live = false: no answer, only an estimate and no line. exact = while it leads you.
 *  still() = false: nobody waits for this one any more, it is not asked. */
export async function getWay(a, b, mode = 'walk', { exact = false, still = () => true } = {}) {
  const foot = mode === 'walk', f = x => x.toFixed(exact ? 4 : 3), g = x => x.toFixed(5), key = [f(a.lat), f(a.lng), b.key, mode].join(), mi = miles(a, b), est = { way: null, coords: null, miles: mi, mins: foot ? walkMins(mi) : driveMins(mi), live: false }
  if (kept.has(key)) return kept.get(key)
  return turn(() => (still() ? kept.get(key) : est), async () => {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000)
    try {
      const r = await fetch(`${ROUTER}/${foot ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving'}/${f(a.lng)},${f(a.lat)};${g(b.lng)},${g(b.lat)}?overview=full&geometries=geojson&steps=true`, { referrerPolicy: 'origin', signal: ctl.signal })
      const rt = r.ok && (await r.json()).routes?.[0], way = rt && wayFrom(rt, { name: b.name, foot }); if (!way) return est
      const out = { way, coords: way.coords, miles: way.len / 1609.34, mins: minsOf(way.total, foot), live: true }
      if (kept.size > 40) kept.clear(); kept.set(key, out); return out
    } catch { return est } finally { clearTimeout(t) }
  })
}
