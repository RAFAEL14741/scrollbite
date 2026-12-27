// The rule for small sellers: on the map only while a spot is live. Pure logic. node test/sellers.test.mjs
import assert from 'node:assert/strict'
import { spotOf, spotSay, timeSay, daySay, dateSay, nextChange, apply } from '../src/sellers.js'
import { put, byDbId, openNear, legOf, placeAt, findPlaces } from '../src/places.js'
import { openState, openKind } from '../src/hours.js'

let n = 0
const t = (name, f) => { try { f(); n++ } catch (e) { console.error('FAIL ' + name + ': ' + e.message); process.exitCode = 1 } }
const at = s => Date.parse(s), NOW = { day: 6, mins: 990, holiday: false, ymd: '2026-12-27' }
const row = (from, until, street = 'Frankford Ave', id = 'a') => ({ place_id: id, kind: 'truck', checked_on: '2026-12-20', spot: from && { from, until, street, lat: 40.04, lng: -75.05 } })

t('live', () => { const s = spotOf(row('2026-12-27T15:00:00-05:00', '2026-12-27T20:00:00-05:00'), at('2026-12-27T16:30:00-05:00')); assert.equal(s.live, true); assert.equal(spotSay(s, at('2026-12-27T16:30:00-05:00')), 'Here until 8 PM, Frankford Ave') })
t('next, same week', () => { const now = at('2026-12-27T16:30:00-05:00'), s = spotOf(row('2027-01-02T14:00:00-05:00', '2027-01-02T18:00:00-05:00', 'Cottman Ave'), now); assert.equal(s.live, false); assert.equal(spotSay(s, now), 'Next: Sat 2 PM, Cottman Ave') })
t('next, today and tomorrow and far', () => { const now = at('2026-12-27T09:00:00-05:00'); assert.equal(daySay(at('2026-12-27T14:00:00-05:00'), now), 'Today'); assert.equal(daySay(at('2026-12-28T00:30:00-05:00'), now), 'Tomorrow'); assert.equal(daySay(at('2027-01-05T12:00:00-05:00'), now), 'Jan 5') })
t('over midnight', () => { const r = row('2026-12-27T21:00:00-05:00', '2026-12-28T01:00:00-05:00'), now = at('2026-12-28T00:30:00-05:00'), s = spotOf(r, now); assert.equal(s.live, true); assert.equal(spotSay(s, now), 'Here until 1 AM, Frankford Ave') })
t('ended a second ago', () => { const r = row('2026-12-27T12:00:00-05:00', '2026-12-27T16:00:00-05:00'), s = spotOf(r, at('2026-12-27T16:00:01-05:00')); assert.equal(s.live, false); assert.equal(s.next, null); assert.equal(spotSay(s), 'Not out right now'); assert.equal(spotOf(r, at('2026-12-27T16:00:00-05:00')).live, false) })
t('starts this second', () => assert.equal(spotOf(row('2026-12-27T12:00:00-05:00', '2026-12-27T16:00:00-05:00'), at('2026-12-27T12:00:00-05:00')).live, true))
t('no spot', () => assert.equal(spotSay(spotOf(row(null))), 'Not out right now'))
t('words', () => { assert.equal(timeSay(at('2026-12-27T20:30:00-05:00')), '8:30 PM'); assert.equal(dateSay('2026-12-20'), 'December 20, 2026') })
t('next change', () => { const l = [row('2026-12-27T12:00:00-05:00', '2026-12-27T16:00:00-05:00'), row('2026-12-27T14:00:00-05:00', '2026-12-27T20:00:00-05:00')]; assert.equal(nextChange(l, at('2026-12-27T13:00:00-05:00')), at('2026-12-27T14:00:00-05:00')); assert.equal(nextChange(l, at('2026-12-28T00:00:00-05:00')), null) })

// What happens to places.
const spot = { lat: 40.0362, lng: -75.0465, real: true, label: 'you' }, rel = m => new Date(Date.now() + m * 6e4).toISOString()
const plain = id => put({ id, osm_id: null, name: 'Thing ' + id, cuisine: 'Tacos', kind: 'food', lat: 40.0362, lng: -75.0465 })
const has = k => openNear(spot, NOW, 20).some(r => r.place.id === k)
plain('a'); plain('b'); plain('c'); put({ id: 'o', osm_id: 'node/1', name: 'Real Shop', cuisine: 'Pizza', kind: 'food', lat: 40.0362, lng: -75.0465 })
const before = JSON.stringify([byDbId('c'), byDbId('o')])
t('no sellers: nothing is touched', () => { assert.ok(has('a')); assert.equal(byDbId('a').seller, undefined) })
apply([row(rel(-60), rel(120), 'Frankford Ave', 'a'), row(null, null, null, 'b'), row(rel(-60), rel(60), null, 'o')])
t('live seller behaves like an open place until the spot ends', () => { const p = byDbId('a'), st = openState(p, NOW); assert.equal(p.away, false); assert.equal(p.gone, false); assert.equal(st.open, true); assert.match(st.label, /^Open until /); assert.ok(st.left > 110 && st.left <= 120); assert.equal(p.lat, 40.04); assert.equal(p.street, 'Frankford Ave') })
t('seller without a spot is nowhere', () => { const p = byDbId('b'); assert.equal(p.away, true); assert.equal(p.gone, true); assert.ok(!has('b')); assert.equal(openKind(p, NOW), 'closed'); assert.equal(legOf(p, spot, NOW).ok, false); assert.equal(legOf(p, spot, NOW).real, false); assert.ok(!findPlaces('thing b', spot, NOW).hits.length); assert.notEqual(placeAt({ lat: 40.0362, lng: -75.0465, accuracy: 10 })?.id, 'b') })
t('a place with an osm id is never a seller', () => assert.equal(byDbId('o').seller, undefined))
t('other places are as before', () => assert.equal(JSON.stringify([byDbId('c'), byDbId('o')]), before))
t('a row that comes again keeps the rule', () => { plain('b'); assert.equal(byDbId('b').away, true) })
t('a live spot that has ended is closed before the list says so', () => { const p = { ...byDbId('a'), until: Date.now() - 1000 }; assert.equal(openState(p, NOW).open, false) })
t('dropped from the list (expired, paused): stays off', () => { apply([row(null, null, null, 'b')]); assert.equal(byDbId('a').away, true); assert.ok(!has('a')) })
t('switch off: everything as if there were no sellers', () => { apply(null); for (const id of ['a', 'b']) { assert.equal(byDbId(id).away, false); assert.equal(byDbId(id).gone, false); assert.equal(byDbId(id).seller, false) } assert.ok(has('b')) })
console.log(`sellers: ${n} checks passed`)
