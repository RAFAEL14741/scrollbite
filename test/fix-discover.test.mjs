// node test/fix-discover.test.mjs : small rules behind Pick that were wrong once.
import assert from 'node:assert/strict'
import { firstOpen, whenWent, reason, rank, foodsOf, foodById, goGet, onlyOpen, stillThere, widen } from '../src/pick.js'
import { parseHours } from '../src/hours.js'

// A friend's visit is a day (17:00 UTC), counted by the calendar in Philadelphia
const went = d => Date.parse(`${d}T17:00:00Z`), at = t => Date.parse(t)
assert.equal(whenWent(went('2026-12-18'), at('2026-12-19T15:00:00Z')), 'yesterday', '22 hours later, but the next day')
assert.equal(whenWent(went('2026-12-19'), at('2026-12-19T14:00:00Z')), 'today', 'before noon of the same day')
assert.equal(whenWent(went('2026-12-18'), at('2026-12-21T04:30:00Z')), 'Friday'); assert.equal(whenWent(went('2026-12-18'), at('2026-12-19T04:30:00Z')), 'today', '11:30pm in Philadelphia')
assert.equal(whenWent(went('2026-10-31'), at('2026-11-02T13:00:00Z')), 'Saturday', 'over the clock change'); assert.equal(whenWent(went('2026-09-01'), at('2026-12-19T14:00:00Z')), null)

// First one open: no promise on or past a holiday, unless the source named the day
const row = (hours, facts) => ({ place: { key: 'a', name: 'A', kind: 'food', hours, facts }, mi: 0.2, leg: { mins: 5, mode: 'walk' }, kind: 'closed' }), ctx = { adult: true, skip: [] }, H = 'Mo-Su 11:00-22:00'
const first = (r, now) => { const x = firstOpen([r], ctx, now, parseHours); return x && [x.day, x.at] }
const eve = { day: 2, mins: 1410, holiday: false, ymd: '2026-12-23' }, xmas = { day: 4, mins: 500, holiday: true, ymd: '2026-12-25' }
assert.equal(first(row(H), eve), null); assert.equal(first(row(H), xmas), null)
assert.deepEqual(first(row(H, { of: H, days: [{ day: '2026-12-24', ranges: [[540, 900]] }] }), eve), [1, 540])
assert.equal(first(row(H, { of: 'other', days: [{ day: '2026-12-24', ranges: [[540, 900]] }] }), eve), null, 'days that belong to other hours')
assert.deepEqual(first(row(H, { of: H, days: [{ day: '2026-12-25', ranges: [] }] }), xmas), [1, 660])
assert.deepEqual(first(row(H), { day: 2, mins: 1410, holiday: false }), [1, 660], 'a test clock has no date')
assert.deepEqual(first(row('Tu-Su 08:00-15:00'), { day: 0, mins: 60, holiday: false, ymd: '2026-12-14' }), [1, 480])

// "Most paid" needs a majority
const say = x => reason(row(H), { extra: () => x })
assert.equal(say({ paid: 1, payers: 3, most: false }), ''); assert.equal(say({ paid: 1, payers: 3, most: true }), 'Most paid under $10.'); assert.equal(say({ paid: 2, payers: 1, most: true }), 'One person paid $10 to 15.')

// No to pizza: the place may stay, its pizza may not be the answer
{ const p = { key: 'p', name: 'Philly Pizza and Steaks', cuisine: '', kind: 'food' }, no = ['pizza'], l = rank(null, [{ place: p, mi: 0.1, leg: { mins: 2, mode: 'walk' }, kind: 'open' }], { day: 'd', me: 'x', no }); assert.equal(l.length, 1); assert.equal(goGet(foodsOf(p).find(z => !no.includes(z.id)), p), foodById('cheesesteak').say(p)) }

// "The only pizza open near you": one that closes soon is open, one without hours may be
{ const now = { day: 0, mins: 1200, holiday: false }, z = (key, hours, kind, o) => ({ place: { key, name: 'Pizza ' + key, kind: 'food', hours, ...o }, mi: 2, leg: { mins: 40, mode: 'walk' }, kind }), a = z('a', H, 'open'), pizza = foodById('pizza'), only = (...l) => onlyOpen(pizza, 'a', [a, ...l], {}, now)
  assert.equal(only(), true); assert.equal(only(z('b', 'Mo-Su 11:00-15:00', 'closed')), true, 'closed already'); assert.equal(only(z('b', H, 'open', { gone: true })), true)
  assert.equal(only(z('b', 'Mo-Su 11:00-20:05', 'closed')), false, 'open, too tight to reach'); assert.equal(only(z('b', undefined, 'unknown')), false); assert.equal(only({ ...z('b', H, 'open'), place: { key: 'b', name: 'Burger', hours: H } }), true)
  // "Your three" stays when you move and the reach shrinks to places close by; closed and gone ones leave
  const far = ['a', 'b', 'c'].map(x => z(x, H, 'open')), close = [1, 2, 3, 4, 5, 6].map(i => ({ ...z('n' + i, H, 'open'), leg: { mins: 5, mode: 'walk' } })), all = [...close, ...far]
  assert.equal(widen(all, { mins: 1200, adult: true }).some(r => r.place.key === 'a'), false); assert.deepEqual(stillThere(['c', 'a', 'b'], all).map(r => r.place.key), ['c', 'a', 'b'])
  assert.deepEqual(stillThere(['a', 'b'], [z('a', H, 'closed'), z('b', H, 'open', { gone: true })]), []) }
console.log('fix-discover ok')
