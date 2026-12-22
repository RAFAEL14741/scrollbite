// live.js — map tiles, street routes and the phone's GPS. Free services, each with an honest fallback.
import { miles, walkMins, driveMins } from './places'
// The map's own look lives in mapstyle.js.
const ROUTER = import.meta.env.VITE_ROUTER || 'https://routing.openstreetmap.de'

const routes = new Map()
/** { coords, mins, miles, live }. live = false means no street route came back: only a straight-line estimate. */
// Where you are leaves the phone rounded to about 100 m, as in places.js.
export async function getRoute(a, b, mode = 'walk') {
  const f = x => x.toFixed(4), g = x => x.toFixed(3), key = [g(a.lat), g(a.lng), f(b.lat), f(b.lng), mode].join()
  if (routes.has(key)) return routes.get(key)
  const mi = miles(a, b), est = { coords: null, miles: mi, mins: mode === 'walk' ? walkMins(mi) : driveMins(mi), live: false }
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 7000)
  try {
    const r = await fetch(`${ROUTER}/${mode === 'walk' ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving'}/${g(a.lng)},${g(a.lat)};${f(b.lng)},${f(b.lat)}?overview=full&geometries=geojson`, { referrerPolicy: 'origin', signal: ctl.signal })
    const rt = (await r.json()).routes?.[0]; if (!rt) return est
    const out = { coords: rt.geometry.coordinates, miles: rt.distance / 1609.34, mins: Math.max(1, Math.round(rt.duration / 60)) + (mode === 'drive' ? 2 : 0), live: true }
    routes.set(key, out); return out
  } catch { return est } finally { clearTimeout(t) }
}
let last = null // what follow() heard last. While it runs, the phone tells us about every move: then this IS where you are, and asking again only costs time
const heard = ms => (last && Date.now() - last.at < ms ? { lat: last.lat, lng: last.lng, accuracy: last.accuracy } : null)
/** { lat, lng, accuracy } or an Error with code 'denied' | 'none' | 'lost'. fresh = never an old fix (check-in). */
export function locate({ fresh = false } = {}) {
  const now = heard(12000); if (now) return Promise.resolve(now)
  return new Promise((ok, no) => {
    const bad = (code, m) => { const h = code === 'lost' && heard(9e4); if (h) ok(h); else no(Object.assign(new Error(m), { code })) }
    setTimeout(() => { const h = heard(9e4); if (h) ok(h) }, 2500)
    if (!navigator.geolocation) return bad('none', 'This phone does not share its location with the browser.')
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      e => (e.code === 1 ? bad('denied', 'Location is off for ScrollBite.') : bad('lost', 'Your phone could not find where you are.')), { enableHighAccuracy: true, timeout: 12000, maximumAge: fresh ? 0 : 60000 })
  })
}
/** The same, again and again while you move: cb({ lat, lng, accuracy, at }). -> stop. */
export function follow(cb) {
  if (!navigator.geolocation) return () => {}
  const id = navigator.geolocation.watchPosition(p => { last = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy), at: Date.now() }; cb(last) }, () => {}, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 })
  return () => { navigator.geolocation.clearWatch(id); last = null }
}
