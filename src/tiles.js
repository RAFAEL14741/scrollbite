// tiles.js — real places as Overpass elements { type, id, lat, lon, tags }, from two kinds of files.
// 1. Our own (public/places, made by scripts/places.py): squares of 0.02 degrees with hours, street, phone and diets. On our own host, which
//    sees which square is loaded and nothing finer; nobody else is asked. They may be missing altogether: then everything below goes on as before.
// 2. The map tiles (OpenFreeMap, the CDN that already draws our map).
// Every zoom 14 tile holds a `poi` layer with name, kind and spot, so finding places does not depend on a search server
// that can be down. No hours, street or phone in there: Overpass adds those when it answers (places.js).
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'

const SOURCE = import.meta.env?.VITE_TILES || 'https://tiles.openfreemap.org/planet', Z = 14, N = 2 ** Z
const tx = lng => ((lng + 180) / 360) * N
const ty = lat => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N }
// The 10 seconds cover the body as well: read turns the answer into what we need.
const get = async (url, read) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 10000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok && r.status !== 204) throw new Error('tiles ' + r.status); return await read(r) } finally { clearTimeout(t) } }

// ---- our own squares
const OURS = import.meta.env?.VITE_PLACES || `${import.meta.env?.BASE_URL || '/'}places/`
const json = name => get(OURS + name, r => r.json()) // a host that answers every address with the app page: not JSON, so "missing"
let idx = null, triedAt = 0, ids = null
/** places/index.json: { step, squares: Set, box } or null when we have no files. A failed try is repeated after a minute. */
function index() {
  if (idx && (triedAt === 0 || Date.now() - triedAt < 60000)) return idx
  triedAt = Date.now()
  return (idx = json('index.json').then(j => { if (!(j.step > 0) || !Array.isArray(j.squares)) throw new Error('not an index'); triedAt = 0; return { step: j.step, squares: new Set(j.squares), box: j.stats?.box || null } }).catch(() => null))
}
const files = new Map()
function square(name) { if (!files.has(name)) { const p = json(name + '.json').then(l => { if (!Array.isArray(l)) throw new Error('not a square'); return l.filter(e => e?.tags && typeof e.lat === 'number' && typeof e.lon === 'number') }); files.set(name, p); p.catch(() => files.delete(name)) } return files.get(name) }
/** What our files know within `meters` of spot: { elements, whole }. whole: they cover all of it, there is nothing to ask anyone else. Never throws.
 *  A square that is not in the index is empty when it lies inside stats.box (the area the export covers) and unknown when it does not. */
export async function squareElements(spot, meters) {
  const ix = await index(); if (!ix) return { elements: [], whole: false }
  const { step, squares, box } = ix, dLat = meters / 111320, dLng = dLat / Math.cos((spot.lat * Math.PI) / 180), jobs = []; let whole = true
  for (let a = Math.floor((spot.lat - dLat) / step); a <= Math.floor((spot.lat + dLat) / step); a++) for (let b = Math.floor((spot.lng - dLng) / step); b <= Math.floor((spot.lng + dLng) / step); b++) {
    if (squares.has(`${a}_${b}`)) jobs.push(square(`${a}_${b}`).catch(() => { whole = false; return [] }))
    else if (!(box && a * step >= box[0] - 1e-9 && (a + 1) * step <= box[2] + 1e-9 && b * step >= box[1] - 1e-9 && (b + 1) * step <= box[3] + 1e-9)) whole = false
  }
  return { elements: (await Promise.all(jobs)).flat().filter(e => Math.hypot((e.lat - spot.lat) * 111320, ((e.lon - spot.lng) / dLng) * meters) <= meters), whole }
}
/** One element by its place key ("node-123"), or null. at = where it is, when we know; otherwise places/ids.json says which square (for a link to a place this phone has never seen). Never throws. */
export async function elementOf(key, at = null) {
  const ix = await index(); if (!ix) return null
  const [type, id] = key.split('-'), name = at ? `${Math.floor(at.lat / ix.step)}_${Math.floor(at.lng / ix.step)}` : (await (ids ||= json('ids.json').catch(() => { ids = null; return {} })))[type[0] + id]
  return ix.squares.has(name) ? (await square(name).catch(() => [])).find(e => e.type === type && String(e.id) === id) || null : null
}

// ---- the map tiles
let tpl = null
const template = () => (tpl ||= get(SOURCE, r => r.json()).then(j => j.tiles[0]).catch(e => { tpl = null; throw e }))
const TYPE = { 1: 'node', 2: 'way', 3: 'relation' } // the tile maker writes OSM ids as id * 10 + type
const mem = new Map()
function tile(x, y) {
  const k = `${x}/${y}`; if (mem.has(k)) return mem.get(k)
  const p = (async () => {
    const buf = await get((await template()).replace('{z}', Z).replace('{x}', x).replace('{y}', y), r => r.arrayBuffer())
    if (!buf.byteLength) return []
    const layer = new VectorTile(new Pbf(buf)).layers.poi, out = []
    for (let i = 0; layer && i < layer.length; i++) {
      const f = layer.feature(i), t = f.properties, type = TYPE[f.id % 10]
      if (!type || !t.name) continue
      const [lng, lat] = f.toGeoJSON(x, y, Z).geometry.coordinates
      if (typeof lat !== 'number') continue
      out.push({ type, id: Math.floor(f.id / 10), lat, lon: lng, tags: { name: t.name, amenity: t.subclass, shop: t.subclass } }) // same shape Overpass gives
    }
    return out
  })()
  mem.set(k, p); p.catch(() => mem.delete(k)); return p
}
/** Everything named within `meters` of spot, in Overpass element shape. Throws when the tiles cannot load. */
export async function tileElements(spot, meters) {
  const dLat = meters / 111320, dLng = dLat / Math.cos((spot.lat * Math.PI) / 180), jobs = []
  for (let x = Math.floor(tx(spot.lng - dLng)); x <= Math.floor(tx(spot.lng + dLng)); x++)
    for (let y = Math.floor(ty(spot.lat + dLat)); y <= Math.floor(ty(spot.lat - dLat)); y++) jobs.push(tile(x, y))
  const seen = new Set()
  return (await Promise.all(jobs)).flat().filter(e => {
    const k = e.type + e.id; if (seen.has(k)) return false; seen.add(k)
    return Math.hypot((e.lat - spot.lat) * 111320, ((e.lon - spot.lng) / dLng) * meters) <= meters
  })
}
