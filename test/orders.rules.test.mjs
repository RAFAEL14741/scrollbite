// node test/orders.rules.test.mjs : order states, money, pickup times and the code.
import assert from 'node:assert/strict'
import { FEE_BPS, ANSWER_MIN } from '../src/orders/config.js'
import { STATES, MAX_N, MAX_NOTE, next, totals, feeOf, slots, code, money } from '../src/orders/rules.js'

assert.deepEqual([FEE_BPS, ANSWER_MIN, MAX_N, MAX_NOTE], [1000, 15, 20, 140])

// Every state with every act: what is not on this list must be refused.
const ok = {
  'unpaid paid': 'waiting', 'unpaid cancel': 'canceled',
  'waiting accept': 'accepted', 'waiting decline': 'declined', 'waiting expire': 'expired', 'waiting cancel': 'canceled',
  'accepted ready': 'ready', 'accepted refund': 'refunded', 'ready pickup': 'done', 'ready refund': 'refunded', 'done refund': 'refunded',
}
const ACTS = ['paid', 'accept', 'decline', 'expire', 'cancel', 'ready', 'pickup', 'refund']
assert.deepEqual(STATES, ['unpaid', 'waiting', 'accepted', 'ready', 'done', 'declined', 'expired', 'canceled', 'refunded'])
let allowed = 0
for (const s of STATES) for (const a of ACTS) { const want = ok[`${s} ${a}`] ?? null; assert.equal(next(s, a), want, `${s} ${a}`); if (want) allowed++ }
assert.equal(allowed, 11)
for (const [s, a] of [['nope', 'paid'], ['waiting', 'nope'], ['constructor', 'name'], ['waiting', 'toString'], [undefined, undefined]]) assert.equal(next(s, a), null)

// Tax: half a cent goes up, once, on the food sum.
assert.deepEqual(totals([{ cents: 1250, n: 2 }, { cents: 399, n: 1 }], 800), { food: 2899, tax: 232, total: 3131 }) // 231.92
assert.equal(totals([{ cents: 50, n: 1 }], 100).tax, 1) // 0.5
assert.equal(totals([{ cents: 49, n: 1 }], 100).tax, 0) // 0.49
assert.equal(totals([{ cents: 1450, n: 1 }], 100).tax, 15) // 14.5
assert.equal(totals([{ cents: 6, n: 1 }, { cents: 6, n: 1 }], 800).tax, 1) // 0.96 together; line by line would be 0 + 0
assert.equal(totals([{ cents: 107, n: 1 }, { cents: 107, n: 1 }], 800).tax, 17) // 17.12; line by line would be 18
assert.deepEqual(totals([], 800), { food: 0, tax: 0, total: 0 })
for (const l of [{ cents: 12.5, n: 1 }, { cents: -1, n: 1 }, { cents: 100, n: 21 }, { cents: 100, n: -1 }, { cents: 100, n: 1.5 }, { cents: '100', n: 1 }, { cents: NaN, n: 1 }]) assert.throws(() => totals([l], 800), RangeError)
assert.throws(() => totals([{ cents: 100, n: 1 }], undefined), RangeError)

// Fee: first order only, on food before tax.
assert.equal(feeOf(2899, true), 290); assert.equal(feeOf(2899, false), 0)
assert.equal(feeOf(1005, true), 101); assert.equal(feeOf(1004, true), 100); assert.equal(feeOf(0, true), 0)
assert.equal(feeOf(2000, true, 500), 100); assert.equal(feeOf(2000, true, 0), 0); assert.equal(feeOf(2000, false, 500), 0)

assert.deepEqual([1250, 0, 5, 100, 123456, -250].map(money), ['$12.50', '$0.00', '$0.05', '$1.00', '$1234.56', '-$2.50'])

const codes = Array.from({ length: 3000 }, code)
assert.ok(codes.every(c => /^\d{4}$/.test(c))); assert.ok(new Set(codes).size > 2000); assert.ok(codes.some(c => c[0] === '0'))

// Pickup times. Philadelphia clock, written with its offset so the test runs the same anywhere.
const at = s => Date.parse(s), show = l => l.map(t => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }))
const day = { opens: 660, closes: 1320, prepMin: 20 }, late = { opens: 960, closes: 120, prepMin: 20 }
assert.deepEqual(show(slots(at('2026-12-25T21:00:00-05:00'), day)), ['21:30', '21:45', '22:00'])
assert.deepEqual(show(slots(at('2026-12-25T21:40:00-05:00'), day)), ['22:00']) // ready exactly at closing
assert.deepEqual(slots(at('2026-12-25T21:40:01-05:00'), day), []) // one second too late
assert.deepEqual(slots(at('2026-12-25T22:00:00-05:00'), day), []); assert.deepEqual(slots(at('2026-12-25T10:59:00-05:00'), day), [])
assert.equal(show(slots(at('2026-12-25T11:00:00-05:00'), day))[0], '11:30')
assert.deepEqual(slots(at('2026-12-25T21:00:00-05:00'), { ...day, opens: '11:00', closes: '22:00' }), slots(at('2026-12-25T21:00:00-05:00'), day))
assert.deepEqual(show(slots(at('2026-12-25T21:00:00-05:00'), { ...day, stepMin: 30 })), ['21:30', '22:00'])
// Past midnight: Friday night's opening runs into Saturday, also over New Year.
const w = show(slots(at('2026-12-25T23:30:00-05:00'), late)); assert.deepEqual([w[0], w[1], w.at(-1), w.length], ['00:00', '00:15', '02:00', 9])
assert.deepEqual(show(slots(at('2026-12-26T01:20:00-05:00'), late)), ['01:45', '02:00'])
assert.deepEqual(slots(at('2026-12-26T01:50:00-05:00'), late), []); assert.deepEqual(slots(at('2026-12-26T03:00:00-05:00'), late), [])
assert.deepEqual(slots(at('2026-12-25T23:30:00-05:00'), { ...late, closes: 1560 }), slots(at('2026-12-25T23:30:00-05:00'), late))
assert.equal(slots(at('2026-12-31T23:30:00-05:00'), late).at(-1), at('2027-01-01T02:00:00-05:00'))
// Closing at midnight, open all day, and the two nights the clock changes.
assert.deepEqual(show(slots(at('2026-12-25T23:20:00-05:00'), { ...day, closes: 0 })), ['23:45', '00:00'])
assert.equal(show(slots(at('2026-12-25T23:55:00-05:00'), { opens: 0, closes: 1440, prepMin: 20 }))[0], '00:15')
assert.equal(slots(at('2026-03-07T23:00:00-05:00'), { ...late, closes: 240 }).at(-1), at('2026-03-08T04:00:00-04:00'))
assert.equal(slots(at('2026-10-31T23:00:00-04:00'), { ...late, closes: 240 }).at(-1), at('2026-11-01T04:00:00-05:00'))
for (const bad of [{ ...day, opens: null }, { ...day, closes: 'late' }, { ...day, stepMin: 0 }, { ...day, prepMin: undefined }]) assert.deepEqual(slots(at('2026-12-25T18:00:00-05:00'), bad), [])
// A yes that comes too late for the picked time.
{ const { readyBy } = await import('../src/orders/rules.js'), p = at('2026-12-25T12:30:00-05:00'); assert.equal(readyBy(p - 20 * 6e4, p, 20), null); assert.equal(readyBy(p - 20 * 6e4 + 1, p, 20), p + 5 * 6e4); assert.equal(readyBy(at('2026-12-25T12:33:00-05:00'), p, 20), at('2026-12-25T12:55:00-05:00')) }
console.log('orders rules ok')
