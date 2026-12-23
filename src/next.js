// next.js — where a swipe goes after the last dish: the next place. The same kind of food first, then whoever is close by. Open ones first, a closed one never.
// No list anybody can pay for. The order is taken once, so nothing changes places under a finger.
import { useRef } from 'react'
import { useApp } from './store'
import { isDemo, isPractice } from './demo'
import { cutOf } from './cuts'
import { foodsOf } from './pick'
import { PLACES, rowOf } from './places'
import { useNear } from './near'
import { useAge } from './quiet/state'

const SAME = { p2: 'pizza', pizza_marg: 'pizza', pizza_whole: 'pizza' }, food = p => { const c = cutOf(p); return c.known ? SAME[c.id] || c.id : null }
/** rows = [{ place, mi }]. -> places, best first. */
export function nextTo(place, rows, spot, now, { bars = false, max = 12 } = {}) {
  const f = food(place), l = rows.filter(r => r.place.key !== place.key && r.mi <= 2 && !r.place.gone && (r.place.kind !== 'bars' || bars || place.kind === 'bars')).map(r => ({ ...rowOf(r.place, spot, now), same: !!f && food(r.place) === f })).filter(r => r.kind !== 'closed')
  return l.sort((a, b) => b.same - a.same || a.rank - b.rank || a.mi - b.mi).slice(0, max)
}
/** { places, title } around a place. on = false: ask nothing, show nothing (a shop that made its own page keeps it to itself). */
export function useNext(place, on = true) {
  const app = useApp(), { adult } = useAge(), demo = isDemo(place), use = on && !isPractice(place), near = useNear(1000, use && !demo ? true : null), kept = useRef({})
  if (!use) return { places: [], title: '' }
  if (demo) { const l = app.demoPlaces, i = l.findIndex(p => p.key === place.key); return { places: [...l.slice(i + 1), ...l.slice(0, Math.max(0, i))], title: 'More demo places' } }
  const k = kept.current; if (k.key !== place.key || (!k.done && near.rows.length)) { const rows = nextTo(place, near.rows, app.spot, app.now, { bars: adult }), same = rows.filter(r => r.same).length; kept.current = { key: place.key, done: near.state === 'ok', keys: rows.map(r => r.place.key), title: same > 2 ? `More ${(foodsOf(place)[0]?.many || 'like this').toLowerCase()} close by` : 'Also close by' } }
  return { places: kept.current.keys.map(x => PLACES.get(x)).filter(Boolean), title: kept.current.title }
}
