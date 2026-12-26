// Trips: go now on a planned trip, times on the half hour, nights after a short day, no minutes known, a rough location. node test/fix-go.test.mjs
import assert from 'node:assert/strict'
import { at12, phaseOf } from '../src/trip.js'
import { calendar, slots } from '../src/tripday.js'
import { guide } from '../src/way.js'
const M = 6e4, H = 60 * M, p = { key: 'node-101', name: 'Gino', lat: 40.0362, lng: -75.0465, hours: 'Mo-Su 11:00-22:00', kind: 'food' }; let n = 0; const ok = (a, b, m) => { n++; assert.deepEqual(a, b, m) }
const T = Date.parse('2026-12-22T23:00:00Z'), now = { day: 1, mins: 1080, holiday: false, ymd: '2026-12-22' }, seven = T + H // 6pm in Philadelphia
const t = { place: p, at: T, mode: 'walk', mins: 10, when: T + 3 * H }
ok([phaseOf(t, T + M), phaseOf({ ...t, left: true }, T + M), phaseOf({ ...t, left: true }, T + 4 * H), phaseOf({ ...t, left: true }, T + 5 * H)], ['later', 'going', 'going', 'ask'], 'go now instead: on the way at once')
for (const s of [10e3, 40e3, 70e3, 100e3]) { ok(slots(p, now, 10, T + s).find(x => x.mins === 1140).ms, seven, 'on the half hour'); ok(at12(seven, now, T + s), '7pm') }
const fake = { day: 1, mins: 1080, holiday: false }; for (const s of [0, 10e3, 40e3]) ok(at12(slots(p, fake, 10, T + s).find(x => x.mins === 1140).ms, fake, T + s), '7pm', 'the clock of the tests')
// Dec 24, 6pm, normally open until 2am, today only until 3pm: nothing is left tonight.
const eve = { day: 3, mins: 1080, holiday: true, ymd: '2026-12-24' }, late = { ...p, hours: 'Mo-Su 11:00-02:00' }, E = T + 48 * H
ok(slots({ ...late, facts: { of: late.hours, days: [{ day: '2026-12-24', ranges: [[660, 900]] }] } }, eve, 10, E), []); ok(slots(late, { ...now, mins: 1320 }, 10, T + 4 * H).at(-1).mins, 1500, 'a normal night goes on past midnight')
// Open 24 hours, the evening before a holiday nobody spoke about: midnight and later stay on offer. A told short day still ends the night.
const all = { ...p, hours: '24/7' }, nye = { day: 2, mins: 1300, holiday: false, ymd: '2026-12-30' }, N = Date.parse('2026-12-31T02:40:00Z'), at = (q, d, a) => slots(q, d, 0, a).map(x => x.mins)
ok(at(all, nye, N), [1320, 1350, 1380, 1410, 1440, 1470, 1500]); ok(at(all, { ...nye, mins: 1415 }, N + 115 * M), [1440, 1470, 1500])
ok(at({ ...all, facts: { of: '24/7', days: [{ day: '2026-12-31', ranges: [] }] } }, nye, N), [1320, 1350, 1380, 1410], 'known to be closed tomorrow'); ok(at(p, nye, N), [], 'closes at ten')
ok(at({ ...all, facts: { of: '24/7', days: [{ day: '2026-12-24', ranges: [[0, 900]] }] } }, eve, E), [], 'round the clock, but today until 3pm')
const plain = calendar({ ...t, mins: 0 }, '', T), known = calendar(t, '', T)
ok([/DTSTART:20261223T020000Z/.test(plain), plain.includes('SUMMARY:Eat at Gino'), /leave/i.test(plain), known.includes('SUMMARY:Leave for Gino')], [true, true, false, true], 'no minutes known: only the time to eat')
const g = (accuracy, s) => { const x = guide(p); x.fix({ lat: p.lat, lng: p.lng, accuracy }, 1000); return x.now(1000 + s * 1000).rough }; ok([g(3000, 5), g(3000, 11), g(900, 11), g(20, 11)], [false, true, false, false], 'a rough location is said, weak GPS is not')
console.log(n, 'checks fine')
