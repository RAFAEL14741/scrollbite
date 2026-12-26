// near.js — the places around you, for Discover, the Map and Check in. One shared request per area.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import { findNear, miles, PLACES, placesStamp } from './places'
import { watchNews } from './db/truth.js'

/** { rows: [{ place, mi }] nearest first, state: 'busy'|'ok'|'error', at: the position ("lat,lng", 3 decimals) whose places landed last, retry }. meters = how far to look, within = miles to show.
 *  Places closed for good are not in it; one that somebody just found closed has place.shut (openState says it). */
/** on = null: nothing at all is asked, not even the news (practice). */
export function useNear(meters = 1000, on = true, within = 1.6) {
  const { spot, touch } = useApp(), [st, setSt] = useState('busy'), [at, setAt] = useState(''), [n, setN] = useState(0)
  const k = `${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`
  useEffect(() => (on === null ? undefined : watchNews(touch)), [touch, on === null])
  useEffect(() => {
    if (!on) return undefined
    let live = true; setSt('busy')
    ;(async () => {
      try {
        const a = await findNear(spot, meters); if (!live) return
        touch(); setSt('ok'); setAt(k)
        if (a.length < 8 && meters >= 1000) { await findNear(spot, 2600).catch(() => {}); if (live) touch() } // a quiet neighbourhood: look farther
      } catch { if (live) setSt('error') }
    })()
    return () => { live = false }
  }, [k, meters, on, n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (st !== 'error' || !on) return undefined; const f = () => setN(x => x + 1); addEventListener('online', f); return () => removeEventListener('online', f) }, [st, on]) // the signal is back: ask again by itself
  const stamp = placesStamp()
  const rows = useMemo(() => [...PLACES.values()].filter(p => !p.gone).map(place => ({ place, mi: miles(spot, place) })).filter(x => x.mi <= within).sort((a, b) => a.mi - b.mi), [stamp, spot.lat, spot.lng, within]) // eslint-disable-line react-hooks/exhaustive-deps
  return { rows, state: st, at, retry: () => setN(x => x + 1) }
}
/** Where the map was opened from: its Back goes there, not always to Discover. */
export const mapFrom = { tab: 'watch' }
