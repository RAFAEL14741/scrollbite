// tiles.js — real places read straight from the map tiles (OpenFreeMap, the CDN that already draws our map).
// Every zoom 14 tile holds a `poi` layer with name, kind and spot, so finding places does not depend on a search server
// that can be down. No hours, street or phone in there: Overpass adds those when it answers (places.js).
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'

const SOURCE = import.meta.env?.VITE_TILES || 'https://tiles.openfreemap.org/planet', Z = 14, N = 2 ** Z
const tx = lng => ((lng + 180) / 360) * N
const ty = lat => { const s = Math.sin((lat * Math.PI) / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N }
const get = async url => { const c = new AbortController(), t = setTimeout(() => c.abort(), 10000); try { const r = await fetch(url, { signal: c.signal }); if (!r.ok && r.status !== 204) throw new Error('tiles ' + r.status); return r } finally { clearTimeout(t) } }

let tpl = null
const template = () => (tpl ||= get(SOURCE).then(r => r.json()).then(j => j.tiles[0]).catch(e => { tpl = null; throw e }))
const TYPE = { 1: 'node', 2: 'way', 3: 'relation' } // the tile maker writes OSM ids as id * 10 + type
const mem = new Map()
function tile(x, y) {
  const k = `${x}/${y}`; if (mem.has(k)) return mem.get(k)
  const p = (async () => {
    const r = await get((await template()).replace('{z}', Z).replace('{x}', x).replace('{y}', y)), buf = await r.arrayBuffer()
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
