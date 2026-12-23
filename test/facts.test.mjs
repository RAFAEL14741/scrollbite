// node test/facts.test.mjs : our own facts about real places (src/facts/*.js). The file's shape, who gets them, and what the app then says about open.
import assert from 'node:assert'
import MAYFAIR from '../src/facts/mayfair.js'
import { FACTS, factOf, withFacts, NEAR } from '../src/facts.js'
import { parseHours, weekOf, openState, dayAfter } from '../src/hours.js'
import * as P from '../src/places.js'

// ---- the file: every fact has a source that opens on the web, and nothing in it that we may not have
const FIELDS = ['osm', 'name', 'also', 'at', 'street', 'zip', 'phone', 'website', 'menu', 'order', 'cuisine', 'hours', 'days', 'dishes', 'src', 'checked', 'closed'], PROOF = ['street', 'phone', 'website', 'menu', 'order', 'cuisine', 'hours', 'days', 'dishes', 'closed'], url = u => { const x = new URL(u); assert.equal(x.protocol, 'https:', u) }
assert.match(MAYFAIR.checked, /^20\d\d-\d\d-\d\d$/)
const ids = new Set()
for (const p of MAYFAIR.places) {
  const say = m => `${p.name}: ${m}`
  for (const k of Object.keys(p)) assert(FIELDS.includes(k), say('unknown field ' + k)) // no ratings, no reviews, no photos, no descriptions
  assert(p.name && p.at.length === 2 && p.at[0] > 39.8 && p.at[0] < 40.2 && p.at[1] > -75.4 && p.at[1] < -74.9, say('position'))
  if (p.osm) { assert.match(p.osm, /^(node|way|relation)-\d+$/); assert(!ids.has(p.osm), say('twice')); ids.add(p.osm) }
  for (const k of PROOF) assert.equal(!!p[k], !!p.src?.[k], say(`${k} and its source go together`))
  Object.values(p.src).flat().forEach(url); [p.website, p.menu, p.order].filter(Boolean).forEach(url)
  if (p.street) { assert.match(p.street, /^\d+ [A-Z]/); assert.match(p.zip, /^191\d\d$/) }
  if (p.phone) assert.match(p.phone, /^\d{3}-\d{3}-\d{4}$/)
  if (p.hours) assert(weekOf(p.hours), say('hours cannot be read'))
  for (const [day, t] of p.days || []) { assert.match(day, /^20\d\d-\d\d-\d\d$/); assert(t === 'off' || weekOf(t), say(day)) }
  for (const d of p.dishes || []) { assert(d[0].length < 40, say('that is a description, not a dish')); assert(d[1] === undefined || (d[1] > 0 && d[1] < 200), say(d[0])) } ; assert((p.dishes || []).length <= 5)
}
// two shops with one name are never so close that they can be mixed up
FACTS.forEach((a, i) => FACTS.slice(i + 1).forEach(b => { if (a.name === b.name) assert(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) * 85000 > NEAR * 2, a.name) }))

// ---- who gets them
const at = (key, name, lat, lng) => ({ key, name, lat, lng })
assert.equal(factOf(at('way-744758666', 'anything', 0, 0)).name, 'Mayfair Diner') // by id
assert.equal(factOf(at('node-9', 'mr wish', 40.0414, -75.0649)).name, 'Mr. Wish') // by name and distance, however it is written
assert.equal(factOf(at('node-9', 'Mr. Wish', 40.0554, -75.0649)), null) // the one in another part of town
assert.equal(factOf(at('node-9', 'Wish', 40.0414, -75.0649)), null)
assert.equal(factOf(at('node-9', "McDonald’s", 40.0224, -75.0507)), null) // Not our McDonald's
assert.equal(factOf(at('node-9', 'El Balconcito', 40.0517, -75.0656)).name, 'El Balconcito II')

// ---- ours first while they are new, only the gaps when they are old. Sources stay out of the app's places.
const now = Date.parse('2026-12-24T15:00:00Z'), osm = { ...at('way-744758666', 'Mayfair Diner', 40.0374, -75.0382), hours: '24/7', phone: '+1 215 000 0000', cuisine: 'Restaurant', street: null, website: null }
let x = withFacts(osm, c => c === 'Restaurant', now); assert.equal(x.hours, 'Mo-Su 07:00-17:00'); assert.equal(x.phone, '215-624-8886'); assert.equal(x.cuisine, 'Diner, Breakfast'); assert.equal(x.facts.zip, '19136'); assert.equal(x.facts.checked, '2026-12-23'); assert.equal(osm.hours, '24/7')
x = withFacts(osm, () => false, now + 200 * 864e5); assert.equal(x.hours, '24/7'); assert.equal(x.phone, '+1 215 000 0000'); assert.equal(x.street, '7373 Frankford Ave'); assert.equal(x.cuisine, 'Restaurant'); assert.deepEqual(x.facts.days, []); assert(!x.facts.ours.includes('hours'))
assert.equal(withFacts(at('node-1', 'Nobody', 40, -75)).facts, undefined)

// ---- hours with a day nobody told us about, and days a source named
assert.equal(parseHours('Mo-We 11:00-20:00; Th,Fr unknown'), null); assert.equal(parseHours('Mo-Su unknown'), null)
assert.deepEqual(weekOf('Mo-We 11:00-20:00; Th,Fr unknown'), [[[660, 1200]], [[660, 1200]], [[660, 1200]], null, null, [], []])
assert.equal(weekOf('Mo-We unknown; Tu 11:00-20:00')[1][0][0], 660)
const t = (ymd, h, m = 0) => { const d = new Date(ymd + 'T12:00:00Z'); return { ymd, day: (d.getUTCDay() + 6) % 7, mins: h * 60 + m, holiday: ['12-24', '12-25', '12-31', '01-01'].includes(ymd.slice(5)) } }
assert.equal(t('2026-12-23', 1).day, 2); assert.equal(dayAfter('2026-12-31', 1), '2027-01-01')
const get = n => withFacts({ ...at('node-0', n, ...FACTS.find(f => f.name === n).at), hours: null }, undefined, now), st = (n, ...a) => openState(get(n), t(...a))
// Order hours of a Slice page are not opening hours: they are in no fact.
FACTS.forEach(f => assert.ok(![].concat(f.src?.hours || []).some(u => /slicelife/.test(u)), `${f.name}: hours from Slice`))
// The rules below, on hours put in here by hand (a week with two unknown days and two stated holidays).
Object.assign(FACTS.find(f => f.name === "Shef's Pizza"), { hours: 'Mo-We 11:00-21:45; Sa 11:00-22:45; Su 12:00-21:45; Th,Fr unknown', days: [['2026-12-24', '11:00-20:30'], ['2026-12-25', 'off']] })
assert.equal(st("Shef's Pizza", '2026-12-23', 18).label, 'Open until 9:45pm')
assert.equal(st("Shef's Pizza", '2026-12-23', 22).label, 'Closed, opens 11am tomorrow') // because Dec 24 is stated
assert.equal(st("Shef's Pizza", '2026-12-24', 18).label, 'Open until 8:30pm'); assert.equal(st("Shef's Pizza", '2026-12-24', 21).label, 'Closed, opens 11am Saturday') // Christmas is stated too
assert.equal(st("Shef's Pizza", '2026-12-25', 13).open, false); assert.equal(st("Shef's Pizza", '2027-01-07', 18).known, false) // a normal Thursday: nobody told us
assert.equal(st("Shef's Pizza", '2027-01-06', 23).label, 'Closed') // and no promise about it the evening before
assert.equal(st('Mayfair Diner', '2026-12-23', 18).label, 'Closed') // tomorrow is a holiday and they say nothing about it
assert.deepEqual(st('Mayfair Diner', '2026-12-24', 9), { known: false, holiday: true }); assert.equal(st('Mayfair Diner', '2026-12-28', 9).label, 'Open until 5pm')
assert.equal(st('Four Seasons Diner', '2026-12-23', 23, 40).label, 'Open now') // not "Closes soon, midnight"
assert.equal(st("Raising Cane's", '2026-12-26', 23, 50).label, 'Open until 2am'); assert.equal(st("Raising Cane's", '2026-12-27', 1).label, 'Open until 2am'); assert.equal(st("Raising Cane's", '2026-12-23', 23, 30).label, 'Closes soon, midnight')
assert.equal(st('Chipotle', '2026-12-24', 16).open, false); assert.equal(st('Chipotle', '2026-12-26', 1).known, true)
// a shop that sets its own hours on our server is never touched by the days in this file
assert.equal(openState({ ...get("Shef's Pizza"), hours: 'Mo-Su 09:00-23:00' }, { ...t('2026-12-25', 13), holiday: false }).label, 'Open until 11pm')

// ---- in the app: put() before the file is there, and after
const first = P.put({ osm_id: 'way/744758666', name: 'Mayfair Diner', cuisine: 'Restaurant', kind: 'food', lat: 40.0374, lng: -75.0382 }); assert.equal(first.hours, null)
await new Promise(r => setTimeout(r, 60)); const it = P.byKey('way-744758666'); assert.equal(it.hours, 'Mo-Su 07:00-17:00'); assert.equal(it.website, 'https://www.mayfairdiner.com/'); assert.equal(it.gone, false)
P.put({ osm_id: 'way/744758666', id: '00000000-0000-4000-8000-000000000001', name: 'Mayfair Diner', cuisine: 'Quick bites', kind: 'food', lat: 40.0374, lng: -75.0382, hours: 'Mo 10:00-11:00' }); assert.equal(P.byKey('way-744758666').hours, 'Mo-Su 07:00-17:00'); assert.equal(P.byKey('way-744758666').cuisine, 'Diner, Breakfast')
console.log(`facts ok, ${FACTS.length} places`)
