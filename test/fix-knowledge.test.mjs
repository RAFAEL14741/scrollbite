// node test/fix-knowledge.test.mjs : the night after a holiday, and who filmed a dish.
import assert from 'node:assert'
import { mock } from 'node:test'
import { openState } from '../src/hours.js'
import { dishesHere } from '../src/plates.js'

const t = (ymd, h, m = 0) => ({ ymd, day: (new Date(ymd + 'T12:00:00Z').getUTCDay() + 6) % 7, mins: h * 60 + m, holiday: false })
const late = 'Su-Th 10:00-24:00; Fr,Sa 10:00-02:00', st = (hours, ...a) => openState({ hours }, t(...a))
assert.deepEqual(st(late, '2026-12-26', 0, 30), { known: false }) // Christmas night: nobody told us
assert.equal(st(late, '2026-12-26', 12).label, 'Open until 2am'); assert.equal(st(late, '2026-12-27', 0, 30).label, 'Open until 2am')
assert.equal(st('Mo-Su 11:00-22:00', '2026-12-26', 0, 30).label, 'Closed, opens 11am') // never open that late, so we know it
assert.equal(st('24/7', '2026-12-26', 0, 30).open, true); assert.equal(st('Mo-Su 16:00-02:00', '2027-01-02', 1).known, false)
{ // a shop that spoke about the holiday is known, that night too
  const place = { hours: late, facts: { of: late, days: [{ day: '2026-12-25', ranges: [] }] } }
  assert.equal(openState(place, t('2026-12-26', 0, 30)).label, 'Closed, opens 10am')
  assert.equal(openState(place, { ...t('2026-12-25', 12), holiday: true }).open, false)
}
{ // a shop's own page: what it said about the holiday counts the night after, and on the day itself
  const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value })
  def('localStorage', { getItem: () => null, setItem() {}, removeItem() {} }); def('document', { hidden: false, addEventListener() {}, removeEventListener() {} }); def('addEventListener', () => {}); def('removeEventListener', () => {})
  def('fetch', async () => { throw new TypeError('Failed to fetch') })
  const { shopState, withHours } = await import('../src/db/shops.js'), { arrival } = await import('../src/hours.js'), place = { hours: 'Mo-Su 11:00-23:00' }
  const on = (ymd, h, m, d) => { const now = { ...t(ymd, h, m), holiday: ymd === '2026-12-25' }, page = { week: null, days: [{ day: '2026-12-25', closed: false, ranges: null, ...d }] }; mock.timers.reset(); mock.timers.enable({ apis: ['Date'], now: Date.parse(`${ymd}T00:00:00-05:00`) + now.mins * 6e4 }); return { st: shopState(place, page, now), at: withHours(place, page, now), now } }
  for (const from of [1020, 960]) { const x = on('2026-12-26', 0, 30, { ranges: [[from, 1560]] }); assert.equal(x.st.open, true); assert.equal(x.st.label, 'Open until 2am'); assert.equal(x.st.left, 90); assert.equal(arrival(x.at, x.now, 80).ok, false) }
  const shut = on('2026-12-25', 13, 0, { closed: true }).st; assert.deepEqual([shut.known, shut.open, shut.label], [true, false, 'Closed today'])
  assert.equal(on('2026-12-25', 13, 0, { ranges: [[600, 900]] }).st.label, 'Open until 3pm'); assert.equal(on('2026-12-25', 16, 0, { ranges: [[600, 900]] }).st.open, false)
  for (const [h, m, d, ok] of [[13, 0, { closed: true }, false], [13, 0, { ranges: [[600, 900]] }, true], [14, 40, { ranges: [[600, 900]] }, false]]) { const x = on('2026-12-25', h, m, d); assert.equal(arrival(x.at, x.now, 20).ok, ok) } // no "There by" for a shop that said it is closed
  mock.timers.reset()
}
const l = dishesHere([{ dish: 'Pie', cover: 'a.jpg', as_shop: true }, { dish: 'Soup', cover: 'b.jpg', as_shop: true }, { dish: 'soup', cover: 'c.jpg' }])
assert.deepEqual(l.map(d => [d.name, d.films, d.photo]), [['Pie', 0, 'a.jpg'], ['Soup', 1, 'b.jpg']]) // the shop is not a guest
console.log('fix-knowledge ok')
process.exit(0)
