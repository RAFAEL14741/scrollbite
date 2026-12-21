// near.js — the places around you, for Discover, the Map and Check in. One shared request per area.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { findNear, miles, PLACES } from './places'

/** { rows: [{ place, mi }] nearest first, state: 'busy'|'ok'|'error', retry }. meters = how far to look. */
export function useNear(meters = 1000, on = true, within = 1.6) {
  const { spot, touch } = useApp(), [st, setSt] = useState('busy'), [n, setN] = useState(0)
  const k = `${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`
  useEffect(() => {
    if (!on) return undefined
    let live = true; setSt('busy')
    ;(async () => {
      try {
        const a = await findNear(spot, meters); if (!live) return
        touch(); setSt('ok')
        if (a.length < 8 && meters >= 1000) { await findNear(spot, 2600).catch(() => {}); if (live) touch() } // a quiet neighbourhood: look farther
      } catch { if (live) setSt('error') }
    })()
    return () => { live = false }
  }, [k, meters, on, n]) // eslint-disable-line react-hooks/exhaustive-deps
  const rows = [...PLACES.values()].map(place => ({ place, mi: miles(spot, place) })).filter(x => x.mi <= within).sort((a, b) => a.mi - b.mi)
  return { rows, state: st, retry: () => setN(x => x + 1) }
}
