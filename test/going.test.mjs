// The sums around a trip. node test/going.test.mjs
import assert from 'node:assert/strict'
import { phaseOf, sane, fromRow, atPlace, sureAt, modeFor, doneOf, leaveAt } from '../src/trip.js'
import { slots, calendar, cutRoute, instead, laterWord } from '../src/tripday.js'
const M = 6e4, H = 60 * M, T = Date.parse('2026-12-22T23:00:00Z'), p = { key: 'node-101', name: "Gino's; Pizza, and more", street: '7000 Frankford Ave', lat: 40.0362, lng: -75.0465, hours: 'Mo-Su 11:00-22:00', kind: 'food' }, now = { day: 1, mins: 1080, holiday: false }
const t = { place: p, at: T, mode: 'walk', mins: 10 }; let n = 0; const ok = (a, b, m) => { n++; assert.deepEqual(a, b, m) }
ok([0, 60, 89, 91, 60 * 24 * 6, 60 * 24 * 7 + 1].map(m => phaseOf(t, T + m * M)), ['going', 'going', 'going', 'ask', 'ask', 'over'], 'going, then asked, then forgotten')
ok(phaseOf({ ...t, asked: T + 2 * H }, T + 3 * H, T + 2 * H - M), 'ask', 'shown in this visit: it stays'); ok(phaseOf({ ...t, asked: T + 2 * H }, T + 9 * H, T + 8 * H), 'over', 'asked once, never twice')
const l = { ...t, when: T + 2 * H }; ok(leaveAt(l), T + 2 * H - 15 * M); ok([0, 104, 106, 120 + 89, 120 + 91].map(m => phaseOf(l, T + m * M)), ['later', 'later', 'leave', 'leave', 'ask'], 'later tonight'); ok(phaseOf({ ...l, left: true }, T + 110 * M), 'going')
ok([sane(null), sane({}), sane({ place: { key: 'demo-x', lat: 1 }, at: T }, T), sane({ ...t, at: T - 8 * 24 * H }, T)], [null, null, null, null]); ok(sane(t, T), t)
const r = fromRow({ id: 'x', started_at: new Date(T).toISOString(), eta_at: new Date(T + 9 * M).toISOString(), mode: 'drive' }, p); ok([r.when, r.mins, r.mode], [null, 9, 'drive']); ok(fromRow({ id: 'x', started_at: new Date(T).toISOString(), eta_at: new Date(T + 2 * H).toISOString() }, p).when, T + 2 * H, 'a later one comes back as later')
const g = (north, accuracy, at = T) => ({ lat: p.lat + north / 111320, lng: p.lng, accuracy, at })
ok([g(20, 10), g(99, 90), g(140, 20), g(99, 150), g(160, 5), g(400, 10), g(10, 250), g(10, 10, T - 4 * M)].map(x => atPlace(x, p, T)), ['door', 'door', 'near', 'near', null, null, null, null], 'at the door, near, or not')
const q = m => ({ ...p, key: 'n' + m, lat: p.lat + m / 111320 }); ok(sureAt(g(5, 10), [p, q(80)], T)?.key, 'node-101'); ok(sureAt(g(5, 10), [p, q(20)], T), null, 'the shop next door could be it too'); ok(sureAt(g(5, 60), [p], T), null, 'a vague position is not sure'); ok(sureAt(g(60, 10), [p], T), null)
const s = slots(p, now, 10, T); ok(s[0].mins, 1110); ok(s.at(-1).mins, 1290, 'the last one leaves half an hour before it closes'); ok(s[0].ms, T + 30 * M); ok(slots({ ...p, hours: null }, now, 10, T).length > 8, true); ok(slots(p, { ...now, mins: 1310 }, 10, T), [])
const c = calendar(l, 'https://x.test/scrollbite/?p=node-101', T); ok(/DTSTART:20261223T004500Z/.test(c), true); ok(c.includes("SUMMARY:Leave for Gino's\\; Pizza\\, and more"), true); ok(c.split('\r\n').every(x => Buffer.byteLength(x) <= 75), true, 'lines are folded'); ok(/BEGIN:VALARM[\s\S]*TRIGGER:PT0M[\s\S]*END:VALARM/.test(c), true)
const cut = cutRoute([[0, 0], [0, 2], [2, 2]], { lat: 1, lng: 0.001 }); ok(cut.done.length, 2); ok(cut.left.length, 3); ok(Math.abs(cut.left[0][1] - 1) < 1e-6, true)
ok([modeFor(12), modeFor(13)], ['walk', 'drive']); ok([doneOf(0.5, 1), doneOf(2, 1), doneOf(0, 1)], [0.5, 0, 1]); ok([laterWord({ mins: 700 }), laterWord({ mins: 1080 }), laterWord({ mins: 60 })], ['Later today', 'Later tonight', 'Later tonight'])
const rows = [{ kind: 'closed', place: { key: 'a', f: 'pizza', kind: 'food' } }, { kind: 'open', place: { key: 'b', f: 'sushi', kind: 'food' } }, { kind: 'open', place: { key: 'c', f: 'pizza', kind: 'food' } }]; ok(instead({ key: 'z', f: 'pizza', kind: 'food' }, rows, x => x.f).place.key, 'c'); ok(instead({ key: 'z', f: 'taco', kind: 'food' }, rows, x => x.f).place.key, 'b')
console.log(n, 'checks fine')
