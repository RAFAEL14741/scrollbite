// places.js — every place the app knows right now, from two sources joined by OpenStreetMap id:
//   the `places` table (somebody checked in, saved or posted there) and OpenStreetMap around you: first our own files
//   (public/places, made by scripts/places.py, so no other service learns where you are), and where those are missing the map tiles
//   (names and spots) and Overpass (hours, street, phone, when it answers).
// key = "node-123" (osm_id with a dash): the same before and after a place gets its row, so links never change.
import { arrival, openKind, openRank, SHUT } from './hours.js'
// What we looked up ourselves (facts.js, src/facts/): hours, phone, street, menu of places near Mayfair. It arrives late and is then put on every place already known.
let FACTS = null, factJob = null
const facts = () => (factJob ||= import('./facts.js').then(m => { FACTS = m; for (const [k, p] of PLACES) PLACES.set(k, known(p)); stamp++ }, () => { factJob = null }))
const known = p => { const x = FACTS ? FACTS.withFacts(p, c => PLAIN.has(c)) : p; return x.facts ? { ...x, ...toldOf(x) } : x }
const tiles = () => import('./tiles.js'), tileElements = (...a) => tiles().then(m => m.tileElements(...a)), squareElements = (...a) => tiles().then(m => m.squareElements(...a)), elementOf = (...a) => tiles().then(m => m.elementOf(...a)) // the tile reader is not in the first file
import { isDemo, placeOf } from './demo.js'

export const PLACES = new Map()
export const keyOf = p => (p.osm_id ? p.osm_id.replace('/', '-') : p.id)
export const osmOf = key => (/^(node|way|relation)-\d+$/.test(key || '') ? key.replace('-', '/') : null)
const FIELDS = ['name', 'cuisine', 'kind', 'street', 'area', 'lat', 'lng', 'hours', 'website', 'phone', 'brand']
const CONTACT = ['hours', 'website', 'phone'] // OpenStreetMap wins over our own table here: a tester could have typed those
let stamp = 0
/** Goes up whenever a place is learned or changes. For useMemo. */
export const placesStamp = () => stamp
/** Learn a place, or more about one. What is already known stays where the new row is empty. Besides FIELDS a place has
 *  diet: [] ('vegetarian' | 'vegan' | 'halal' | 'kosher' | 'gluten_free', only what the map says), gone: closed for good, goneMine: only this phone said so, shut: when somebody found it closed (ms) or null. */
export function put(p) {
  if (isDemo(p)) return p // demo places never get into PLACES: that is what keeps them off the map, the lists and search
  const key = keyOf(p), old = PLACES.get(key), out = { ...old, key, osm_id: p.osm_id || old?.osm_id || null, id: p.id || old?.id || null }
  FIELDS.forEach(f => { out[f] = (p.id && CONTACT.includes(f) ? old?.[f] ?? p[f] : p[f] ?? old?.[f]) ?? null })
  if (old?.cuisine && PLAIN.has(p.cuisine)) out.cuisine = old.cuisine // "Restaurant" from the tiles never replaces "Mexican"
  out.diet = p.diet?.length ? p.diet : old?.diet || []
  Object.assign(out, toldOf(out)); facts(); const it = known(out); PLACES.set(key, it); stamp++; return it
}
export const byKey = key => PLACES.get(key) || placeOf(key) || (/^[0-9a-f-]{36}$/.test(key || '') ? byDbId(key) : undefined) // links in notifications carry the row's id
const idx = new Map()
export const byDbId = id => { const k = idx.get(id); if (k) return PLACES.get(k); for (const p of PLACES.values()) if (p.id === id) { idx.set(id, p.key); return p } return placeOf(id) }

// ---- when the map is wrong. db/truth.js brings the news, this keeps it and marks the places. A gone place is out of every list,
// the map, search and picking; byKey and byDbId still find it, so your own Been and old links keep working.
const NEWS = 'sb-news', TOLD = 'sb-told', WEEKS2 = 12096e5
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d } catch { return d } }, store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* memory still has it */ } }
let news = null, mine = null // { key or id: ['gone' | 'shut', ms] }: what the server says, and what this phone said itself (believed for two weeks)
const learnNews = () => { if (!news) { news = load(NEWS, {}); mine = load(TOLD, {}) } }
// Sellers (src/sellers.js): what a seller's place wears right now. null = no sellers, and then nothing here changes.
let SELLER = null
export function setSellers(f) { SELLER = f; return mark() }
const PLAIN_AGAIN = { seller: false, away: false, from: null, until: null, say: null }
function toldOf(p) {
  const s = SELLER?.(p) || (p.seller ? PLAIN_AGAIN : null), x = told(p)
  return !s ? x : !s.seller ? { ...x, ...s } : { ...s, gone: s.away, goneMine: false, shut: x.shut } // in the list = the server has them as not gone
}
function told(p) {
  learnNews(); const l = [news[p.key], news[p.id], mine[p.key]].filter(x => x && !(x === mine[p.key] && Date.now() - x[1] > WEEKS2)), shut = Math.max(0, ...l.filter(x => x[0] === 'shut').map(x => x[1]))
  const fact = FACTS?.factOf(p), heard = [news[p.key], news[p.id]].some(x => x?.[0] === 'gone') || !!(fact?.closed || fact?.off), gone = heard || l.some(x => x[0] === 'gone')
  return { gone, goneMine: gone && !heard, shut: Date.now() - shut < SHUT ? shut : null }
}
function mark() { let changed = false; for (const [k, p] of PLACES) { const t = toldOf(p); if (t.gone !== !!p.gone || t.goneMine !== !!p.goneMine || t.shut !== (p.shut || null) || ['seller', 'away', 'until', 'say', 'street', 'lat'].some(f => f in t && t[f] !== p[f])) { PLACES.set(k, { ...p, ...t }); changed = true } } if (changed) stamp++; return changed }
/** rows of place_news(): [{ place_id, osm_id, what, at }], the whole list each time. true = a place we know changed. */
export function setNews(rows) {
  learnNews(); news = {}; rows.forEach(r => { const x = [r.what, Date.parse(r.at)]; [r.osm_id?.replace('/', '-'), r.place_id].filter(Boolean).forEach(k => { if (news[k]?.[0] !== 'gone') news[k] = x }) })
  store(NEWS, news); return mark()
}
/** What this phone said about a place counts here at once. what = 'gone' | 'shut' | null (taken back). */
export function tellHere(place, what) { learnNews(); const k = place.key || keyOf(place); mine = Object.fromEntries(Object.entries(mine).filter(([x, v]) => x !== k && Date.now() - v[1] < WEEKS2)); if (what) mine[k] = [what, Date.now()]; store(TOLD, mine); mark() }

// ---- distance and time
const rad = x => (x * Math.PI) / 180
export function miles(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 7917.6 * Math.asin(Math.sqrt(h))
}
export const miText = m => (m < 0.095 ? `${Math.max(50, Math.round((m * 5280) / 50) * 50)} ft` : `${m < 10 ? m.toFixed(1) : Math.round(m)} mi`)
/** The same for a sentence: "1,600 feet", "2.3 miles". */
export const awayText = meters => (meters < 805 ? `${(Math.max(1, Math.round((meters * 3.28084) / 50)) * 50).toLocaleString('en-US')} feet` : `${(meters / 1609.34).toFixed(1)} miles`)
export const REACH = 150 // meters: the server checks you in up to here
export const metersTo = (a, b) => miles(a, b) * 1609.34
export const walkMins = m => Math.max(1, Math.round(m * 1.25 * 20))        // streets bend: 1.25x the straight line at 3 mph
export const driveMins = m => Math.max(2, Math.round(m * 1.3 * 2.6 + 2))
const FAR = 30 // more than a 30 minute walk: show the drive
/** Everything a screen says about getting there. spot.real = false means we only know your area, spot.rough that the phone is not sure: distance, but no promises about time. */
export function legOf(place, spot, now) {
  if (place.away) return { mi: miles(spot, place), dist: '', mode: 'walk', mins: 0, real: false, text: '', ok: false, at: '', arrive: place.say } // a seller who is not out: nowhere to go
  if (isDemo(place)) return { demo: true, mi: Infinity, dist: 'Demo Street', mode: 'walk', mins: 0, real: false, text: 'Practice, no walking', ok: true, at: '', arrive: '' }
  const mi = miles(spot, place), w = walkMins(mi), mode = w <= FAR ? 'walk' : 'drive', mins = mode === 'walk' ? w : driveMins(mi)
  const a = arrival(place, now, mins), real = spot.real && !spot.rough
  return { mi, dist: spot.real ? miText(mi) : `${miText(mi)} from ${spot.label}`, mode, mins, real, text: `${mins} min ${mode}`, ok: a.ok, at: a.at, arrive: a.ok && !real ? '' : a.text }
}
/** Another map app instead of ours: 'google' | 'apple' | 'waze'. The one picked last on this phone, else the phone's own. Waze only drives. */
export const onApple = (ua = navigator.userAgent) => /iP(hone|ad|od)|Macintosh/.test(ua)
export function mapsApp(mode = 'walk', set = null) {
  try { if (set) localStorage.setItem('sb-maps', set) } catch { /* storage is off */ }
  let k = set; try { k ||= localStorage.getItem('sb-maps') } catch { /* storage is off */ }
  return (k === 'google' || (k === 'apple' && onApple()) || (k === 'waze' && mode === 'drive')) ? k : onApple() ? 'apple' : 'google'
}
/** The address that opens that app at the way there, or its web page when it is not installed. As their own manuals say (read Dec 23 2026):
 *  developers.google.com/maps/documentation/urls/get-started, developer.apple.com/documentation/mapkit/unified-map-urls, developers.google.com/waze/deeplinks */
export function mapsUrl(p, mode = 'walk', app = mapsApp(mode)) {
  if (isDemo(p)) return null
  const q = `${p.lat},${p.lng}`, walk = mode === 'walk'
  if (app === 'waze') return `https://waze.com/ul?ll=${encodeURIComponent(q)}&navigate=yes`
  if (app === 'google') return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&travelmode=${walk ? 'walking' : 'driving'}&dir_action=navigate`
  const v = / OS (\d+)_(\d+)/.exec(navigator.userAgent), mac = /Version\/(\d+)\.(\d+)/.exec(navigator.userAgent), [, a, b] = (/iP(hone|ad|od)/.test(navigator.userAgent) ? v : mac) || [0, 0, 0] // the new address needs iOS 18.4 or macOS 15.4, both came with Safari 18.4
  return +a > 18 || (+a === 18 && +b >= 4) ? `https://maps.apple.com/directions?destination=${encodeURIComponent(q)}&mode=${walk ? 'walking' : 'driving'}` : `https://maps.apple.com/?daddr=${q}&dirflg=${walk ? 'w' : 'd'}`
}

// ---- what to show first: open now, then hours unknown, then closed. Inside each, nearest first.
/** One place with all a list needs: { place, mi, leg, kind: 'open'|'unknown'|'closed', rank }. Too late to make it counts as closed. */
export function rowOf(place, spot, now) { const leg = legOf(place, spot, now), mins = leg.real ? leg.mins : 0; return { place, mi: leg.mi, leg, kind: openKind(place, now, mins), rank: openRank(place, now, mins) } }
export const byOpen = (a, b) => a.rank - b.rank || a.mi - b.mi
/** Rows for these places in that order. */
export const sortOpen = (places, spot, now) => places.map(p => rowOf(p, spot, now)).sort(byOpen)
/** The same, split for headings: { open, unknown, closed }. */
export const groupOpen = (places, spot, now) => { const l = sortOpen(places, spot, now); return { open: l.filter(r => r.kind === 'open'), unknown: l.filter(r => r.kind === 'unknown'), closed: l.filter(r => r.kind === 'closed') } }
const WIDE = 5 // miles: as far as search and "near you" ever look
/** n places close by to go to now: open ones first, then hours unknown, never a closed one. */
export const openNear = (spot, now, n = 5, places = PLACES.values(), within = WIDE) => sortOpen([...places].filter(p => !p.gone && miles(spot, p) <= within), spot, now).filter(r => r.kind !== 'closed').slice(0, n)
/** Somewhere open instead of this closed place: same kind, nearest to where you are, or null. */
export const nextOpen = (place, spot, now, places = PLACES.values()) => (isDemo(place) ? null : openNear(spot, now, 40, places, 3).find(r => r.kind === 'open' && r.place.key !== place.key && r.place.kind === place.kind) || null)
/** The known place you are standing at (150 m), or null. Only from a good, recent position. prefer = the trip's place key. */
export function placeAt(gps, places = PLACES.values(), prefer = null, at = Date.now()) {
  if (!gps || gps.accuracy > 200 || (gps.at && at - gps.at > 10 * 6e4)) return null
  const l = [...places].filter(p => !p.gone).map(p => ({ p, m: metersTo(gps, p) })).filter(x => x.m <= REACH).sort((a, b) => (b.p.key === prefer) - (a.p.key === prefer) || a.m - b.m)
  return l[0]?.p || null
}

// ---- where you can start from when location is off
export const AREAS = {
  Mayfair: [40.0362, -75.0465], Tacony: [40.0262, -75.0392], Holmesburg: [40.0421, -75.0318], Rhawnhurst: [40.057, -75.0555], Lawncrest: [40.0475, -75.1005],
  Frankford: [40.0165, -75.0835], Fishtown: [39.9722, -75.1279], 'Northern Liberties': [39.9655, -75.1415], 'Center City': [39.9523, -75.1638], 'South Philly': [39.9255, -75.1687],
  'University City': [39.9535, -75.1935], Germantown: [40.0367, -75.1745], Manayunk: [40.026, -75.2235],
}
export const areaSpot = name => { const a = AREAS[name] || AREAS.Mayfair; return { lat: a[0], lng: a[1], label: AREAS[name] ? name : 'Mayfair', real: false } }
// The server takes places inside this box only. Somewhere else (a tourist's hotel, DECA in Hershey) Save and Check in could only fail.
const BOX = { s: 39.8, n: 40.2, w: -75.4, e: -74.9 }
/** Is this position too far from Philadelphia to use? false when we do not know it. */
export const outOfTown = g => !!g && !(g.lat >= BOX.s && g.lat <= BOX.n && g.lng >= BOX.w && g.lng <= BOX.e)
/** Where every screen starts from. gps = a real position or null, area = the one picked. far: true = "You are far from Philly. Showing Mayfair." (label = the area shown)
 *  rough: true = the phone is more than a kilometer unsure (Precise Location off, a desktop): good for what is around, not for a dot or minutes. */
export const startSpot = (gps, area) => (!gps ? areaSpot(area) : outOfTown(gps) ? { ...areaSpot(area), far: true } : { lat: gps.lat, lng: gps.lng, label: 'you', real: true, ...(gps.accuracy > 1000 && { rough: true }) })

// ---- OpenStreetMap
const KIND = Object.assign(Object.create(null), { restaurant: ['food', 'Restaurant'], fast_food: ['food', 'Quick bites'], cafe: ['cafes', 'Cafe'], ice_cream: ['cafes', 'Ice cream'], bakery: ['cafes', 'Bakery'], coffee: ['cafes', 'Coffee'], bar: ['bars', 'Bar'], pub: ['bars', 'Pub'], biergarten: ['bars', 'Beer garden'],
  deli: ['food', 'Deli'], pastry: ['cafes', 'Pastries'], confectionery: ['cafes', 'Sweets'] })
const PLAIN = new Set(Object.values(KIND).map(k => k[1]))
// "diet:halal=yes" or "only". "limited" and "no" are not a yes. Only vegan means it is vegetarian too.
const DIET = ['vegetarian', 'vegan', 'halal', 'kosher', 'gluten_free'], dietOf = t => DIET.filter(d => /^(yes|only)$/.test(t['diet:' + d] || '') || (d === 'vegetarian' && /^(yes|only)$/.test(t['diet:vegan'] || '')))
const nice = t => t.split(';').slice(0, 2).map(x => x.trim().replace(/_/g, ' ')).filter(Boolean).map(x => x[0].toUpperCase() + x.slice(1)).join(', ')
const http = u => { try { const x = new URL(/^https?:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.href : null } catch { return null } }
const cut = (t, n) => (t ? String(t).trim().slice(0, n) || null : null)
export function fromOsm(e) {
  const t = e.tags || {}, lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon, k = KIND[t.amenity] || KIND[t.shop]
  if (!t.name || lat == null || !k || t.disused === 'yes') return null
  return {
    osm_id: `${e.type}/${e.id}`, name: cut(t.name, 80), cuisine: cut(t.cuisine ? nice(t.cuisine) : k[1], 60), kind: k[0], lat, lng,
    street: cut([t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), 80), area: cut(t['addr:neighbourhood'] || t['addr:suburb'] || t['addr:city'], 60),
    hours: cut(t.opening_hours, 200), website: cut(http(t.website || t['contact:website'] || ''), 200), phone: cut(t.phone || t['contact:phone'], 40), brand: cut(t.brand, 60), diet: dietOf(t),
  }
}
const HOSTS = (import.meta.env?.VITE_OVERPASS || 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter').split(',')
const TYPES = around => `nwr["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|biergarten)$"]["name"]${around};nwr["shop"~"^(bakery|coffee|deli|pastry|confectionery|ice_cream)$"]["name"]${around};`
async function overpass(body, signal) {
  let err
  for (const host of HOSTS) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 14000), stop = () => ctl.abort()
    signal?.addEventListener('abort', stop)
    try {
      const r = await fetch(host, { method: 'POST', referrerPolicy: 'origin', body: new URLSearchParams({ data: `[out:json][timeout:12];${body}` }), signal: ctl.signal })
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
export const quick = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('slow')), ms))])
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
// Our own files first. whole = they cover all of it, so nobody else is asked and your position stays here.
const ours = async (spot, meters, only = () => true) => { const { elements, whole } = await squareElements(spot, meters); return { list: parse(elements.filter(only)).map(put), whole } }
async function first(spot, meters, only, others) {
  await facts()
  const o = await ours(spot, meters, only); if (o.whole) return o.list
  try { const have = new Set(o.list.map(p => p.key)); return [...o.list, ...(await others()).filter(p => !have.has(p.key))] } catch (e) { if (o.list.length) return o.list; throw e }
}
/** Real places within `meters` of spot. Resolves [place], throws when no source answers. */
export const findNear = async (spot, meters) => (await first(spot, meters + 80, undefined, () => gather(`n${meters}_${r3(spot.lat)}_${r3(spot.lng)}`, () => tileElements(spot, meters + 80),
  async () => parse(await overpass(`(${TYPES(`(around:${meters + 80},${r3(spot.lat)},${r3(spot.lng)})`)});out center 600;`))))).filter(p => !p.gone)
const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f'\u2019.]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// ---- search. A food word finds places by what they cook, not only by name. [words people type] -> [what names and cuisines say]
const FOOD = [
  ['taco tacos burrito burritos quesadilla nachos mexican', 'taco taqueria mexican burrito tex mex'], ['wing wings', 'wing wings chicken bar pub sports bar'], ['chicken fried chicken nuggets', 'chicken wings popeyes kfc'],
  ['noodle noodles ramen pho lo mein pad thai udon', 'noodle ramen pho chinese thai vietnamese udon'], ['chinese dumpling dumplings', 'chinese dumpling china wok dim sum'], ['sushi poke sashimi japanese', 'sushi japanese poke hibachi sashimi'],
  ['pizza slice', 'pizza pizzeria'], ['pasta italian spaghetti', 'italian pasta trattoria ristorante'], ['burger burgers cheeseburger hamburger', 'burger burgers five guys shake shack wendys mcdonalds smash diner'], ['steak steaks grill bbq barbecue ribs', 'steak steakhouse grill bbq barbecue chophouse brazilian churrascaria'],
  ['cheesesteak cheesesteaks hoagie hoagies sandwich sandwiches sub subs', 'cheesesteak steaks hoagie sandwich deli sub'], ['coffee latte espresso cappuccino', 'coffee cafe espresso dunkin starbucks'], ['donut donuts doughnut', 'donut donuts doughnut dunkin'],
  ['ice cream gelato milkshake dessert', 'ice cream gelato creamery water ice dessert frozen yogurt'], ['bakery pastry croissant cake cakes bread', 'bakery pastry cake bread patisserie'], ['breakfast brunch pancakes waffles eggs', 'breakfast brunch diner pancake waffle'],
  ['salad smoothie juice acai bowl bowls healthy', 'salad smoothie juice acai bowl'], ['curry indian', 'indian curry tandoori'], ['halal gyro gyros kebab falafel shawarma', 'halal gyro kebab falafel shawarma greek mediterranean middle eastern turkish lebanese'],
  ['seafood fish crab shrimp', 'seafood fish crab shrimp oyster'], ['soup', 'soup ramen pho noodle'], ['beer drinks cocktail cocktails wine bar bars pub', 'bar pub tavern brewery beer cocktail wine'],
].map(([a, b]) => ({ typed: a, says: b }))
// "tex mex" and "ice cream" are one word each here, everything else is split at the spaces.
const PAIRS = /(tex mex|five guys|shake shack|dim sum|lo mein|pad thai|fried chicken|ice cream|water ice|frozen yogurt|middle eastern|sports bar)/, split = s => s.split(PAIRS).flatMap(x => (PAIRS.test(x) ? [x] : x.trim().split(' '))).filter(Boolean)
FOOD.forEach(f => { f.typed = split(f.typed); f.says = split(f.says) })
/** What to look for when someone types this: ["taco", "taqueria", "mexican"...] for a food, null for anything else. */
export function foodWords(text) { const q = plain(text); if (q.length < 3) return null; const f = FOOD.find(x => x.typed.includes(q)) || FOOD.find(x => x.typed.some(t => q.length > 3 && t.startsWith(q))); return f ? [...new Set([q, ...f.says])] : null }
const word = (hay, w) => (' ' + hay).includes(' ' + w), any = (hay, ws) => ws.some(w => word(hay, w))
/**
 * Search in what the phone knows. clips = the clips you may see. -> { hits, near, food }
 *   hits: rows (see rowOf) with why 'name' | 'dish' | 'food' and, for a dish, its name. Names that match come first unless you typed a food; then open, unknown, closed, nearest first.
 *   near: only when there are no hits: up to 5 places to go to now. food: true when we know this as a food.
 */
export function findPlaces(text, spot, now, clips = [], { places = PLACES.values(), within = WIDE, max = 30 } = {}) {
  const q = plain(text), words = foodWords(q), all = [...places].filter(p => !p.gone && miles(spot, p) <= within); if (!q) return { hits: [], near: [], food: false }
  const dishes = new Map(); clips.forEach(c => { const d = plain(c.dish), hay = `${d} ${plain(c.caption)}`; if (!isDemo(c) && !dishes.has(c.place_id) && (word(hay, q) || (words && q.length > 3 && word(hay, q.replace(/s$/, ''))))) dishes.set(c.place_id, c.dish || '') })
  const hits = []
  all.forEach(p => {
    const name = plain(p.name), cuisine = plain(p.cuisine), dish = p.id ? dishes.get(p.id) : undefined
    const why = name.includes(q) ? 'name' : dish !== undefined ? 'dish' : cuisine.includes(q) || (words && (any(cuisine, words) || any(name, words))) ? 'food' : null
    if (why) hits.push({ ...rowOf(p, spot, now), why, ...(why === 'dish' && { dish }) })
  })
  hits.sort((a, b) => (words ? 0 : (b.why === 'name') - (a.why === 'name')) || byOpen(a, b))
  return { hits: hits.slice(0, max), near: hits.length ? [] : openNear(spot, now, 5, all, within), food: !!words }
}
/** Which cravings can you get? craves = CRAVES, rows = useNear().rows, state = useNear().state, clips = the clips you may see.
 *  -> [{ crave, rows, n, empty }], order kept. empty = the map answered and there is nothing: hide it. */
export function craveNear(craves, rows, state = 'ok', clips = []) {
  const eats = new Map(); clips.forEach(c => { if (!isDemo(c) && c.dish) eats.set(c.place_id, `${eats.get(c.place_id) || ''} ${c.dish}`) })
  return craves.map(crave => { const l = rows.filter(({ place: p }) => crave.re.test(p.name) || crave.re.test(p.cuisine || '') || crave.re.test((p.id && eats.get(p.id)) || '')); return { crave, rows: l, n: l.length, empty: state === 'ok' && !l.length } })
}
/** Asks the map for places with this name, or that cook this. What it finds is known afterwards (findPlaces). Throws when no source answers. */
export async function searchOsm(text, spot, signal) {
  const q = text.trim().slice(0, 40), words = foodWords(q), rx = words ? words.join('|') : q.replace(/[^\p{L}\p{N} ]/gu, '.').replace(/\s+/g, '.*'); if (q.length < 3) return []
  const named = e => { const n = plain(e.tags.name); return n.includes(plain(q)) || (!!words && (any(n, words) || any(plain(e.tags.cuisine), words) || any(plain(e.tags.amenity), words))) }
  const l = await first(spot, 4000, named, () => gather(`q${rx.toLowerCase()}_${r3(spot.lat).slice(0, -1)}_${r3(spot.lng).slice(0, -1)}`, async () => (await tileElements(spot, 4000)).filter(named),
    async () => parse(await overpass(`(${TYPES(`["name"~"${rx}",i](around:9000,${r3(spot.lat)},${r3(spot.lng)})`)}${words ? TYPES(`["cuisine"~"${rx.replace(/ /g, '_')}",i](around:5000,${r3(spot.lat)},${r3(spot.lng)})`) : ''});out center ${words ? 80 : 40};`, signal))))
  return l.length < 5 && !signal?.aborted ? [...new Map([...l, ...(await ours(spot, WIDE * 1609, named)).list].map(p => [p.key, p])).values()] : l // few: look farther, in our own files only
}
/** One place by its key, with hours and phone. From our own files when it is in there, else Overpass (which learns the id, not where you are). null = there is no such place. */
export async function loadOsm(key) {
  const o = osmOf(key); if (!o) return null
  await facts()
  const [type, id] = o.split('/'), e = await elementOf(key, PLACES.get(key)), p = e && fromOsm(e); if (p) return put(p)
  const list = await once(`i${key}`, async () => (await overpass(`${type}(${id});out center;`)).map(fromOsm).filter(Boolean))
  return list[0] ? put(list[0]) : null
}
/** Forget which areas were looked at on this phone, and what you said about places (signing out). */
export function forgetAreas() { mem.clear(); learnNews(); mine = {}; try { localStorage.removeItem(TOLD); Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)) } catch { /* storage is off */ } }

/** Location was refused: two short steps for this phone. Exact menu words not checked on a real phone yet. */
export function locationSteps(ua = navigator.userAgent, installed = typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) {
  if (/iP(hone|ad|od)/.test(ua)) return installed ? ['Open Settings, Apps, Safari, Location.', 'Pick Ask or Allow, then come back.'] : /CriOS|FxiOS|EdgiOS/.test(ua) ? ['Open Settings, Privacy, Location Services and pick your browser.', 'Choose While Using the App, then come back.'] : ['Tap the button at the left of the address bar.', 'Website Settings, Location, Allow.']
  if (/Android/.test(ua)) return installed ? ['Hold the ScrollBite icon and open App info.', 'Permissions, Location, Allow.'] : ['Tap the icon at the left of the address bar.', 'Permissions, Location, Allow.']
  return ['Click the icon at the left of the address bar.', 'Allow Location for this site.']
}
