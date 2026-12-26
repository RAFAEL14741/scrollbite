// node test/data.places.mjs : our own places files, what the map says, wrong map, out of town. Runs scripts/places.py on made-up places (nothing of this ships).
import assert from 'node:assert'
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const dir = mkdtempSync(join(tmpdir(), 'sb-places-')), src = join(dir, 'x.geojsonseq'), out = join(dir, 'places'), ROOT = fileURLToPath(new URL('..', import.meta.url))
const py = (...a) => spawnSync('python3', [ROOT + 'scripts/places.py', ...a], { encoding: 'utf8' })

// ---- a made-up export, the way osmium writes it: one GeoJSON per line, with or without the record separator in front
const HOME = [40.0362, -75.0465], line = (id, geometry, properties) => JSON.stringify({ type: 'Feature', id, geometry, properties }), pt = (la, ln) => ({ type: 'Point', coordinates: [ln, la] })
const ring = (la, ln, d = 0.0002) => [[ln - d, la - d], [ln + d, la - d], [ln + d, la + d], [ln - d, la + d], [ln - d, la - d]]
const rows = [
  line('n101', pt(HOME[0] + 0.0006, HOME[1]), { name: 'Fixture Taqueria', amenity: 'restaurant', cuisine: 'mexican;tacos', opening_hours: 'Mo-Su 11:00-23:00', phone: '+1 215 555 0101', 'addr:housenumber': '7000', 'addr:street': 'Frankford Ave', 'diet:vegan': 'yes', 'diet:halal': 'limited', source: 'nobody needs this', website: 'https://example.com/a' }),
  line('a204', { type: 'MultiPolygon', coordinates: [[ring(HOME[0] - 0.001, HOME[1])]] }, { name: 'Fixture Deli', shop: 'deli', 'diet:kosher': 'only', brand: 'Fixture Brand' }), // way 102
  line('a207', { type: 'Polygon', coordinates: [ring(HOME[0] + 0.002, HOME[1])] }, { name: 'Fixture Hall', amenity: 'restaurant' }), // relation 103
  line('n104', pt(HOME[0], HOME[1] + 0.001), { amenity: 'cafe' }), line('n105', pt(HOME[0], HOME[1]), { name: 'Fixture Bank', amenity: 'bank' }), line('n106', pt(39.2, -75), { name: 'Too Far', amenity: 'cafe' }), line('n107', pt(HOME[0], HOME[1]), { name: 'Shut Down', amenity: 'cafe', disused: 'yes' }),
  line('n101', pt(HOME[0], HOME[1]), { name: 'The same again', amenity: 'cafe' }), '{"half a line', line('n108', pt(40.0999, -75.1001), { name: 'Fixture Sweets', shop: 'confectionery', cuisine: 'dessert' }),
]
writeFileSync(src, rows.map((r, i) => (i % 2 ? '\x1e' : '') + r).join('\n') + '\n')
let r = py(src, '--out=' + out); assert.equal(r.status, 1); assert.match(r.stderr, /Only 4 places .* fewer than 1500. Nothing written/); assert.ok(!existsSync(out))
r = py(src, '--out=' + out, '--least=3', '--covers=39.98,-75.12,40.12,-74.98'); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^4 places in 2 squares/)
const file = n => JSON.parse(readFileSync(join(out, n), 'utf8')), ix = file('index.json'), sq = `${Math.floor(HOME[0] / 0.02)}_${Math.floor(HOME[1] / 0.02)}`
assert.equal(ix.step, 0.02); assert.deepEqual(ix.squares, [sq, `${Math.floor(40.0999 / 0.02)}_${Math.floor(-75.1001 / 0.02)}`].sort()); assert.ok(ix.stats.places === 4 && ix.stats.hours === 1 && ix.stats.diet === 2 && ix.stats.box.length === 4)
assert.deepEqual(file('ids.json'), { n101: sq, w102: sq, r103: sq, n108: ix.squares.find(x => x !== sq) })
{ const l = file(sq + '.json'); assert.deepEqual(l.map(e => [e.type, e.id]).sort(), [['node', 101], ['relation', 103], ['way', 102]]); assert.ok(!JSON.stringify(l).includes('nobody needs this')); assert.ok(Math.abs(l.find(e => e.id === 102).lat - (HOME[0] - 0.001)) < 1e-5) }
writeFileSync(join(dir, 'few'), rows[0]); assert.equal(py(join(dir, 'few'), '--out=' + out, '--least=3').status, 1); assert.equal(file('index.json').stats.places, 4, 'the old files stay'); assert.equal(py(src, '--out=' + out, '--least=3', '--covers=1,2').status, 1); assert.ok(!readdirSync(dir).some(x => /^\.places|old$/.test(x)))

// ---- the app reads them
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }), bag = o => ({ getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = String(v) }, removeItem: k => { delete o[k] } }), box = {}
def('localStorage', new Proxy(bag(box), { ownKeys: () => Object.keys(box), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) })); def('sessionStorage', bag({})); def('document', { hidden: false, addEventListener() {}, removeEventListener() {} }); def('addEventListener', () => {}); def('location', new URL('https://sb.test/'))
let web = [], lose = () => false, elements = null
def('fetch', async (u, o) => {
  u = String(u); web.push(u); if (lose(u)) throw new TypeError('fetch failed')
  if (u.startsWith('/places/')) { const f = join(out, u.slice(8)); return existsSync(f) ? new Response(readFileSync(f)) : new Response('<!doctype html>', { status: u.includes('index') ? 200 : 404 }) }
  if (/overpass/.test(u)) { if (!elements) return new Response('busy', { status: 502 }); web.push(decodeURIComponent(String(o.body))); return new Response(JSON.stringify({ elements })) }
  return new Response('', { status: 503 })
})
let n = 0; const load = () => Promise.all([import(`../src/places.js?${++n}`)]).then(x => x[0]), here = { lat: HOME[0], lng: HOME[1], real: true, label: 'you' }, others = () => web.filter(u => !u.startsWith('/places/'))
const T = await import('../src/tiles.js'), P = await import('../src/places.js'), names = l => l.map(p => p.name).sort()
{ // everything from our own files, nobody else hears where you are
  const l = await P.findNear(here, 1000); assert.deepEqual(names(l), ['Fixture Deli', 'Fixture Hall', 'Fixture Taqueria']); assert.deepEqual(others(), [])
  const t = P.byKey('node-101'), d = P.byKey('way-102'); assert.equal(t.hours, 'Mo-Su 11:00-23:00'); assert.equal(t.street, '7000 Frankford Ave'); assert.equal(t.cuisine, 'Mexican, Tacos'); assert.deepEqual(t.diet, ['vegetarian', 'vegan']); assert.equal(d.cuisine, 'Deli'); assert.equal(d.kind, 'food'); assert.deepEqual(d.diet, ['kosher']); assert.equal(d.brand, 'Fixture Brand'); assert.deepEqual(P.byKey('relation-103').diet, [])
  assert.equal((await P.searchOsm('tacos', here)).length, 1); assert.deepEqual(names(await P.searchOsm('kosher deli', here)), []); assert.deepEqual(names(await P.searchOsm('fixture', here)), ['Fixture Deli', 'Fixture Hall', 'Fixture Taqueria']) // the last one has fewer than 5 and looks farther, up to 5 miles: Sweets is 5.2 away
  P.PLACES.delete('node-108'); web = []; assert.equal((await P.loadOsm('node-108')).name, 'Fixture Sweets'); assert.ok(web.includes('/places/ids.json')); assert.deepEqual(others(), []); assert.equal((await P.loadOsm('node-101')).phone, '+1 215 555 0101')
  // an empty square inside the covered box is an answer; outside it others are asked
  web = []; assert.deepEqual(await P.findNear({ lat: 40.07, lng: -75.03 }, 300), []); assert.deepEqual(others(), []); await assert.rejects(P.findNear({ lat: 39.9, lng: -75.16 }, 300)); assert.ok(others().some(u => /overpass/.test(u)))
}
{ // half known: at the edge of the box ours come with what others say, and theirs alone being down is no error
  web = []; elements = [{ type: 'node', id: 9, lat: 40.0365, lon: -75.0465, tags: { name: 'From Overpass', amenity: 'pub' } }, { type: 'node', id: 101, lat: 40.0368, lon: -75.0465, tags: { name: 'Fixture Taqueria', amenity: 'restaurant' } }]
  const l = await P.findNear(here, 9000); assert.ok(names(l).includes('From Overpass') && names(l).includes('Fixture Sweets')); assert.equal(l.filter(p => p.key === 'node-101').length, 1); assert.equal(P.byKey('node-101').cuisine, 'Mexican, Tacos', 'a plain word never replaces a real one'); assert.deepEqual(P.byKey('node-101').diet, ['vegetarian', 'vegan'])
  assert.match(web.find(u => u.includes('around:')), /around:9080,40\.036,-75\.046/) // rounded, never the exact spot
  assert.match(web.find(u => u.includes('around:')), /deli\|pastry\|confectionery/); elements = null; assert.ok((await P.findNear(here, 9100)).length >= 4)
}
{ // a square that does not load: others are asked, nothing breaks. No files at all: as before
  const T2 = await import('../src/tiles.js?gone'); lose = u => u.endsWith(sq + '.json'); let x = await T2.squareElements(here, 500); assert.deepEqual(x, { elements: [], whole: false }); lose = () => false; x = await T2.squareElements(here, 500); assert.ok(x.whole && x.elements.length === 3, 'the next try works')
  const T3 = await import('../src/tiles.js?none'); lose = u => u.startsWith('/places/'); assert.deepEqual(await T3.squareElements(here, 500), { elements: [], whole: false }); assert.equal(await T3.elementOf('node-101'), null); web = []; await T3.squareElements(here, 500); assert.deepEqual(web, [], 'not asked again at once'); lose = () => false
  rmSync(join(out, 'index.json')); const T4 = await import('../src/tiles.js?html'); assert.deepEqual(await T4.squareElements(here, 500), { elements: [], whole: false }, 'an app page instead of the index')
}
assert.equal(P.fromOsm({ type: 'node', id: 1, lat: 1, lon: 1, tags: { name: 'x', amenity: 'constructor' } }), null); assert.equal(P.fromOsm({ type: 'node', id: 1, lat: 1, lon: 1, tags: { name: 'x', shop: 'pastry' } }).cuisine, 'Pastries')

// ---- wrong map
const H = await import('../src/hours.js'), now = H.nowPhl(), noon = { day: 2, mins: 720, holiday: false }, taq = P.byKey('node-101'), gone = [{ place_id: 'db-1', osm_id: 'way/102', what: 'gone', at: new Date().toISOString() }], stamp = P.placesStamp()
assert.equal(P.setNews(gone), true); assert.equal(P.setNews(gone), false); assert.ok(P.placesStamp() > stamp); assert.ok(P.byKey('way-102').gone, 'the link and your own Been still find it')
assert.ok(!P.findPlaces('deli', here, noon).hits.length); assert.ok(!P.openNear(here, noon, 50).some(x => x.place.key === 'way-102')); assert.ok(!(await P.findNear(here, 1000)).some(p => p.key === 'way-102')); assert.equal(P.placeAt({ lat: HOME[0] - 0.001, lng: HOME[1], accuracy: 5 }, [P.byKey('way-102')]), null)
P.PLACES.delete('way-102'); await P.findNear(here, 1000); assert.ok(P.byKey('way-102').gone, 'learned again from the map: still gone'); assert.ok(P.put({ id: 'db-1', name: 'x', lat: 40, lng: -75 }).gone, 'known by our own id too'); P.PLACES.delete('db-1')
{ const other = await load(); other.put({ osm_id: 'way/102', name: 'Fixture Deli', lat: HOME[0], lng: HOME[1] }); assert.ok(other.byKey('way-102').gone, 'kept on the phone for the next start') }
P.setNews([]); assert.ok(!P.byKey('way-102').gone, 'back on the map')
const shutAt = m => new Date(Date.now() - m * 6e4).toISOString(), tell = m => P.setNews([{ place_id: 'x', osm_id: 'node/101', what: 'shut', at: shutAt(m) }])
tell(10); { const p = P.byKey('node-101'), st = H.openState(p, noon); assert.ok(st.known && !st.open && st.told); assert.equal(st.label, `Someone found it closed at ${H.clockAt(Date.now() - 6e5)}`) }
{ // the sign says open since 11: at 14:00 a closed door 10 minutes ago wins, at 11:05 the shop has opened since
  const p = P.byKey('node-101'); assert.equal(H.openKind(p, { ...noon, mins: 840 }), 'closed'); assert.equal(P.legOf(p, here, { ...noon, mins: 840 }).ok, false); assert.equal(P.rowOf(p, here, { ...noon, mins: 840 }).kind, 'closed'); assert.equal(H.openKind(p, { ...noon, mins: 665 }), 'open')
  tell(181); assert.equal(H.openKind(P.byKey('node-101'), { ...noon, mins: 840 }), 'open', 'after 3 hours the hours count again') }
P.setNews([]); P.tellHere(taq, 'shut'); assert.equal(H.openKind(P.byKey('node-101'), { ...noon, mins: 840 }), 'closed'); P.tellHere(taq, 'gone'); assert.ok(P.byKey('node-101').gone); P.setNews([]); assert.ok(P.byKey('node-101').gone, 'what you said stays on your phone'); P.tellHere(taq, null); assert.ok(!P.byKey('node-101').gone); P.tellHere(taq, 'gone'); P.forgetAreas(); assert.equal(box['sb-told'], undefined)
assert.deepEqual(H.openState({ hours: 'Mo-Su 11:00-23:00' }, { ...noon, holiday: true }), { known: false, holiday: true }); assert.ok(typeof now.mins === 'number')

// ---- out of town
assert.ok(P.outOfTown({ lat: 40.29, lng: -76.65 })); assert.ok(!P.outOfTown(here)); assert.equal(P.outOfTown(null), false)
assert.deepEqual(P.startSpot({ lat: 40.29, lng: -76.65 }, 'Mayfair'), { lat: 40.0362, lng: -75.0465, label: 'Mayfair', real: false, far: true }); assert.deepEqual(P.startSpot({ lat: 40, lng: -75.1, accuracy: 9 }, 'Mayfair'), { lat: 40, lng: -75.1, label: 'you', real: true }); assert.equal(P.startSpot(null, 'Fishtown').label, 'Fishtown'); assert.equal(P.startSpot(null, 'nowhere').label, 'Mayfair')
assert.ok(T.squareElements); assert.ok(!existsSync(ROOT + 'public/places') || JSON.parse(readFileSync(ROOT + 'public/places/index.json')).stats.places >= 1500, 'no made-up places in public/')
rmSync(dir, { recursive: true }); console.log('places ok')
