// live.js — the free live services, each with a safe fallback so the app still works offline.
//   Map tiles: OpenFreeMap (no key)            -> LiveMap.jsx
//   Routes:    routing.openstreetmap.de (OSRM)  -> getRoute()   fallback: straight line + walkMins/driveMins
//   Weather:   Open-Meteo (no key)              -> useWeather() fallback: { bad: false }
//   Location:  the phone's GPS                  -> locate()     fallback: the neighborhood spot
import { useEffect, useState } from 'react'
import { milesBetween, walkMins, driveMins } from './api'

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/dark'

// ---- routes ----
const routeCache = new Map()
/** { coords: [[lng,lat]...], mins, miles, live } from a to b ({lat,lng}). mode 'walk' | 'drive'. Never throws. */
export async function getRoute(a, b, mode = 'walk') {
  const key = [a.lat, a.lng, b.lat, b.lng, mode].map(x => (typeof x === 'number' ? x.toFixed(5) : x)).join(',')
  if (routeCache.has(key)) return routeCache.get(key)
  const straight = milesBetween(a, b)
  const fallback = { coords: [[a.lng, a.lat], [b.lng, b.lat]], miles: Math.round(straight * 10) / 10, mins: mode === 'walk' ? walkMins(straight) : driveMins(straight), live: false }
  try {
    const prof = mode === 'walk' ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving'
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000)
    const r = await fetch(`https://routing.openstreetmap.de/${prof}/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`, { signal: ctl.signal })
    clearTimeout(t)
    const j = await r.json(), rt = j.routes?.[0]
    if (!rt) throw new Error('no route')
    const out = { coords: rt.geometry.coordinates, miles: Math.round((rt.distance / 1609.34) * 10) / 10, mins: Math.max(1, Math.round(rt.duration / 60)) + (mode === 'drive' ? 2 : 0), live: true }
    routeCache.set(key, out); return out
  } catch { routeCache.set(key, fallback); return fallback }
}
/** React hook: the route between two points, null while loading. */
export function useRoute(a, b, mode) {
  const [r, setR] = useState(null)
  const k = a && b ? [a.lat, a.lng, b.lat, b.lng, mode].join() : ''
  useEffect(() => { if (!k) return; let on = true; setR(null); getRoute(a, b, mode).then(x => on && setR(x)); return () => { on = false } }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return r
}

// ---- weather ----
let wx = null, wxAt = 0
// WMO weather codes: drizzle 51-57, rain 61-67, snow 71-77, showers 80-86, storms 95-99.
const wet = c => (c >= 51 && c <= 67) || (c >= 71 && c <= 86) || c >= 95
/** { bad, why, temp } — bad = rain, snow or under 40F. Checked at most every 30 minutes. */
export function useWeather(spot) {
  const [w, setW] = useState(wx)
  useEffect(() => {
    if (wx && Date.now() - wxAt < 30 * 60e3) { setW(wx); return }
    let on = true
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lng}&current=temperature_2m,weather_code&temperature_unit=fahrenheit`)
      .then(r => r.json()).then(j => {
        const c = j.current?.weather_code ?? 0, temp = Math.round(j.current?.temperature_2m ?? 60)
        const snow = c >= 71 && c <= 77
        wx = { bad: wet(c) || temp < 40, why: wet(c) ? (snow ? 'Snowing' : 'Raining') : temp < 40 ? `${temp}°F out` : null, temp }
        wxAt = Date.now(); if (on) setW(wx)
      }).catch(() => {})
    return () => { on = false }
  }, [spot.lat, spot.lng])
  return w || { bad: false, why: null, temp: null }
}

// ---- location ----
/** Ask the phone where you are. Resolves { lat, lng } or rejects with a short reason. */
export function locate() {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('This browser has no location'))
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, label: 'You' }),
      e => no(new Error(e.code === 1 ? 'Location is turned off for this site' : 'Could not find your location')), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60e3 })
  })
}
