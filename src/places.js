// places.js — every place the app knows right now, from two sources joined by OpenStreetMap id:
//   the `places` table (somebody checked in, saved or posted there) and OpenStreetMap around you
//   (names and spots from the map tiles, hours / street / phone from Overpass when it answers).
// key = "node-123" (osm_id with a dash): the same before and after a place gets its row, so links never change.
import { arrival } from './hours'
import { tileElements } from './tiles'

export const PLACES = new Map()
export const keyOf = p => (p.osm_id ? p.osm_id.replace('/', '-') : p.id)
export const osmOf = key => (/^(node|way|relation)-\d+$/.test(key || '') ? key.replace('-', '/') : null)
const FIELDS = ['name', 'cuisine', 'kind', 'street', 'area', 'lat', 'lng', 'hours', 'website', 'phone']
export function put(p) {
  const key = keyOf(p), old = PLACES.get(key), out = { ...old, key, osm_id: p.osm_id || old?.osm_id || null, id: p.id || old?.id || null }
  FIELDS.forEach(f => { out[f] = p[f] ?? old?.[f] ?? null })
  PLACES.set(key, out); return out
}
export const byKey = key => PLACES.get(key) || null
const idx = new Map()
export const byDbId = id => { const k = idx.get(id); if (k) return PLACES.get(k); for (const p of PLACES.values()) if (p.id === id) { idx.set(id, p.key); return p } return null }

// ---- distance and time
const rad = x => (x * Math.PI) / 180
export function miles(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 7917.6 * Math.asin(Math.sqrt(h))
}
export const miText = m => (m < 0.095 ? `${Math.max(50, Math.round((m * 5280) / 50) * 50)} ft` : `${m < 10 ? m.toFixed(1) : Math.round(m)} mi`)
export const walkMins = m => Math.max(1, Math.round(m * 1.25 * 20))        // streets bend: 1.25x the straight line at 3 mph
export const driveMins = m => Math.max(2, Math.round(m * 1.3 * 2.6 + 2))
const FAR = 30 // more than a 30 minute walk: show the drive
/** Everything a screen says about getting there. spot.real = false means we only know your area: distance, but no promises about time. */
export function legOf(place, spot, now) {
  const mi = miles(spot, place), w = walkMins(mi), mode = w <= FAR ? 'walk' : 'drive', mins = mode === 'walk' ? w : driveMins(mi)
  const a = arrival(place, now, mins)
  return { mi, dist: spot.real ? miText(mi) : `${miText(mi)} from ${spot.label}`, mode, mins, real: spot.real, text: `${mins} min ${mode}`, ok: a.ok, at: a.at, arrive: a.ok && !spot.real ? '' : a.text }
}
export function mapsUrl(p, mode = 'walk') {
  const q = `${p.lat},${p.lng}`
  return /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent)
    ? `https://maps.apple.com/?daddr=${encodeURIComponent(`${p.name}, ${p.street || ''}`)}&sll=${q}&daddr=${q}&dirflg=${mode === 'walk' ? 'w' : 'd'}`
    : `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=${mode === 'walk' ? 'walking' : 'driving'}`
}

// ---- where you can start from when location is off
export const AREAS = {
  Mayfair: [40.0362, -75.0465], Tacony: [40.0262, -75.0392], Holmesburg: [40.0421, -75.0318], Rhawnhurst: [40.057, -75.0555], Lawncrest: [40.0475, -75.1005],
  Frankford: [40.0165, -75.0835], Fishtown: [39.9722, -75.1279], 'Northern Liberties': [39.9655, -75.1415], 'Center City': [39.9523, -75.1638], 'South Philly': [39.9255, -75.1687],
  'University City': [39.9535, -75.1935], Germantown: [40.0367, -75.1745], Manayunk: [40.026, -75.2235],
}
export const areaSpot = name => { const a = AREAS[name] || AREAS.Mayfair; return { lat: a[0], lng: a[1], label: AREAS[name] ? name : 'Mayfair', real: false } }

// ---- OpenStreetMap
const KIND = { restaurant: ['food', 'Restaurant'], fast_food: ['food', 'Quick bites'], cafe: ['cafes', 'Cafe'], ice_cream: ['cafes', 'Ice cream'], bakery: ['cafes', 'Bakery'], coffee: ['cafes', 'Coffee'], bar: ['bars', 'Bar'], pub: ['bars', 'Pub'], biergarten: ['bars', 'Beer garden'] }
const nice = t => t.split(';').slice(0, 2).map(x => x.trim().replace(/_/g, ' ')).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)).join(', ')
const http = u => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : null } catch { return null } }
const cut = (t, n) => (t ? String(t).trim().slice(0, n) || null : null)
export function fromOsm(e) {
  const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon, k = KIND[t.amenity] || KIND[t.shop]
  if (!t.name || lat == null || !k || t.disused === 'yes') return null
  return {
    osm_id: `${e.type}/${e.id}`, name: cut(t.name, 80), cuisine: cut(t.cuisine ? nice(t.cuisine) : k[1], 60), kind: k[0], lat, lng,
    street: cut([t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), 80), area: cut(t['addr:neighbourhood'] || t['addr:suburb'] || t['addr:city'], 60),
    hours: cut(t.opening_hours, 200), website: cut(http(t.website || t['contact:website'] || ''), 200), phone: cut(t.phone || t['contact:phone'], 40),
  }
}
const HOSTS = (import.meta.env.VITE_OVERPASS || 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter').split(',')
const TYPES = around => `nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|biergarten)$"]["name"]${around};nwr["shop"~"^(bakery|coffee)$"]["name"]${around};`
async function overpass(body, signal) {
  let err
  for (const host of HOSTS) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 14000), stop = () => ctl.abort()
    signal?.addEventListener('abort', stop)
    try {
      const r = await fetch(host, { method: 'POST', body: new URLSearchParams({ data: `[out:json][timeout:12];${body}` }), signal: ctl.signal })
      if (!r.ok) throw new Error('busy ' + r.status)
      const j = await r.json(); if (/error|timed out/i.test(j.remark || '')) throw new Error('timeout')
      return j.elements || []
    } catch (e) { err = e; if (signal?.aborted) throw e } finally { clearTimeout(t); signal?.removeEventListener('abort', stop) }
  }
  throw err
}
// Answers are kept 3 days per area, in memory and on the phone. Your position is rounded (about 100 m) before it is sent.
const mem = new Map(), DAY = 864e5, LS = 'sb-osm-', wait = new Map()
const r3 = x => (Math.round(x * 1000) / 1000).toFixed(3)
function cached(k) {
  if (mem.has(k)) return mem.get(k)
  try { const x = JSON.parse(localStorage.getItem(LS + k)); if (x && Date.now() - x.at < 3 * DAY) { mem.set(k, x.list); return x.list } } catch { /* none */ }
  return null
}
function keep(k, list) {
  mem.set(k, list)
  try {
    const all = Object.keys(localStorage).filter(x => x.startsWith(LS)); if (all.length > 7) all.forEach(x => localStorage.removeItem(x))
    localStorage.setItem(LS + k, JSON.stringify({ at: Date.now(), list }))
  } catch { /* storage full: memory still has it */ }
}
const once = (k, fn) => { const c = cached(k); if (c) return Promise.resolve(c); if (wait.has(k)) return wait.get(k); const p = fn().then(l => { keep(k, l); return l }).finally(() => wait.delete(k)); wait.set(k, p); return p }
const parse = els => els.map(fromOsm).filter(Boolean)
const quick = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))])
// Tiles give the list, Overpass the details. We never wait long for Overpass: late details are filled in when they land.
const going = new Map() // screens that ask for the same area at once share one answer
function gather(k, tiles, detail) {
  const c = cached(k); if (c) return Promise.resolve(c.map(put))
  if (!going.has(k)) going.set(k, collect(k, tiles, detail).finally(() => going.delete(k)))
  return going.get(k)
}
async function collect(k, tiles, detail) {
  const more = detail().then(l => { keep(k, l); return l.map(put) })
  more.catch(() => {})
  let base
  try { base = parse(await tiles()).map(put) } catch { return more } // no tiles: Overpass alone, and its error if that fails too
  try { const full = await quick(more, 2500), have = new Set(full.map(p => p.key)); return [...full, ...base.filter(p => !have.has(p.key))] } catch { return base }
}
/** Real places within `meters` of spot. Resolves [place], throws when no source answers. */
export const findNear = (spot, meters) => gather(`n${meters}_${r3(spot.lat)}_${r3(spot.lng)}`, () => tileElements(spot, meters + 80),
  async () => parse(await overpass(`(${TYPES(`(around:${meters + 80},${r3(spot.lat)},${r3(spot.lng)})`)});out center 600;`)))
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').toLowerCase()
export async function searchOsm(text, spot, signal) {
  const q = text.trim().slice(0, 40), rx = q.replace(/[^\p{L}\p{N} ]/gu, '.').replace(/\s+/g, '.*'); if (q.length < 3) return []
  return gather(`q${rx.toLowerCase()}_${r3(spot.lat).slice(0, -1)}_${r3(spot.lng).slice(0, -1)}`, async () => (await tileElements(spot, 4000)).filter(e => plain(e.tags.name).includes(plain(q))),
    async () => parse(await overpass(`(${TYPES(`["name"~"${rx}",i](around:9000,${r3(spot.lat)},${r3(spot.lng)})`)});out center 40;`, signal)))
}
export async function loadOsm(key) {
  const o = osmOf(key); if (!o) return null
  const [type, id] = o.split('/'), list = await once(`i${key}`, async () => (await overpass(`${type}(${id});out center;`)).map(fromOsm).filter(Boolean))
  return list[0] ? put(list[0]) : null
}
