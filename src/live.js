// live.js — map tiles, street routes and the phone's GPS. Free services, each with an honest fallback.
import { miles, walkMins, driveMins } from './places'
// The map's own look lives in mapstyle.js.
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
