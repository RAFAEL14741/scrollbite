// node test/fix-map.test.mjs : a rough position promises no minutes, and a tile whose body stalls is given up.
import assert from 'node:assert'
globalThis.localStorage ||= { getItem: () => null, setItem() {}, removeItem() {} }
const P = await import('../src/places.js'), now = { day: 2, mins: 720 }
const sharp = P.startSpot({ lat: 40.03, lng: -75.04, accuracy: 20 }, 'Mayfair'), rough = P.startSpot({ lat: 40.03, lng: -75.04, accuracy: 4000 }, 'Mayfair'), place = { osm_id: 'node/1', key: 'node-1', name: 'X', lat: 40.031, lng: -75.04, hours: null }
assert.deepStrictEqual(sharp, { lat: 40.03, lng: -75.04, label: 'you', real: true }); assert.ok(rough.real && rough.rough)
{ const l = P.legOf(place, sharp, now); assert.ok(l.real && l.arrive.startsWith('There by')) }
{ const l = P.legOf(place, rough, now); assert.equal(l.real, false); assert.equal(l.arrive, '') }

await assert.rejects(P.quick(new Promise(() => {}), 20)); assert.equal(await P.quick(Promise.resolve(7), 20), 7)

// The headers come at once, the body never does: the 10 second limit still ends it.
const T = await import('../src/tiles.js'), real = globalThis.setTimeout
globalThis.setTimeout = (f, ms, ...a) => real(f, ms === 10000 ? 20 : ms, ...a)
globalThis.fetch = async (url, { signal }) => ({ ok: true, status: 200, json: () => new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('aborted')))) })
const alive = real(() => { console.error('a stalled body was never given up'); process.exit(1) }, 3000)
await assert.rejects(T.tileElements({ lat: 40.03, lng: -75.04 }, 500), /aborted/); clearTimeout(alive)
console.log('fix-map ok')
