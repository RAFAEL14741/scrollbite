// The practice shop (src/practice/shop.js) in plain node: the clock, the questions, the hours, and that it cannot reach anything.
// With `--print` it prints its answers as JSON: test/try_shop.py holds their shapes next to what the real SQL answers.
import { mock } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert'
const kept = {}; let sent = 0
globalThis.localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] } }
globalThis.fetch = () => { sent++; throw new Error('no') }
const P = await import('../src/practice/shop.js'), id = 'demo-practice', a = { p_place: id }, go = (n, x) => P.call(n, { ...a, ...x }), bad = async (f, code, re) => { try { await f() } catch (e) { assert.equal(e.code, code); if (re) assert.match(e.message, re); return } assert.fail('it was not refused') }
if (process.argv.includes('--print')) {
  await go('shop_tonight'); mock.timers.enable({ apis: ['Date'], now: Date.now() + 6000 }); const q = (await go('shop_asks'))[0]; await go('special_set', { p_title: 'Clam pie', p_ends: new Date(Date.now() + 36e5).toISOString() }); await P.call('ask_answer', { p_ask: q.id, p_ready: 't_yes' })
  const out = {}; for (const n of ['shop_page', 'shop_tonight', 'shop_month', 'shop_builder', 'shop_asks', 'shop_team']) out[n] = await go(n); console.log(JSON.stringify(out)); process.exit(0)
}
const T = s => mock.timers.setTime(Date.parse(s)); mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-22T23:30:00Z') }) // 6:30 in the evening in Philadelphia, a Tuesday
const week = Array(7).fill([[660, 1560]]) // 11am to 2am
let t = await go('shop_tonight'); assert.deepEqual([t.open, t.live, t.way.length, t.today], [null, false, 1, 2]); assert.equal((await go('shop_asks')).length, 0)
T('2026-12-22T23:30:05Z'); let [q] = await go('shop_asks'); assert.equal(q.lines[0].body, 'Table for 4 at 7:30pm, name Maya'); assert.equal(q.state, 'open')
let r = await P.call('ask_answer', { p_ask: q.id, p_ready: 't_yes', p_n: null }); assert.deepEqual(r, { ok: true, body: 'Yes, come in' }); t = await go('shop_tonight'); assert.deepEqual(t.way, ['2026-12-22T23:40:00.000Z', '2026-12-23T00:30:00.000Z'], 'the answer brings them')
r = await P.call('ask_answer', { p_ask: q.id, p_ready: 't_full' }); assert.ok(r.ok); assert.equal((await go('shop_tonight')).way.length, 1, 'changed to full: they do not come'); assert.equal((await P.call('ask_answer', { p_ask: q.id, p_ready: 't_yes' })).reason, 'closed', 'put right once, not twice')
assert.equal((await go('shop_asks')).length, 1); T('2026-12-22T23:30:25Z'); q = (await go('shop_asks'))[0]; assert.equal(q.lines[0].body, 'Do you have Margherita pie today?'); await P.call('ask_answer', { p_ask: q.id, p_ready: 'd_out' }); assert.equal((await go('shop_page')).dishes[0].off, true, 'sold out takes it off')
await go('shop_ask', { p_what: 'tonight' }); T('2026-12-22T23:31:25Z'); assert.equal((await go('shop_asks')).length, 2, 'switched off: no more questions'); await go('shop_ask', { p_what: 'on' }); assert.equal((await go('shop_asks'))[0].kind, 'wait'); await P.call('ask_block', { p_ask: (await go('shop_asks'))[0].id }); assert.equal((await go('shop_asks')).length, 2, 'a guest who is stopped is gone')
// hours, closing and the night after midnight
await go('shop_save', { p_patch: { week } }); t = await go('shop_tonight'); assert.deepEqual([t.open, t.closes], [true, '2026-12-23T07:00:00.000Z']); await go('shop_close', { p_how: 'kitchen', p_at: null }); t = await go('shop_tonight'); assert.deepEqual([t.open, t.early.why], [false, 'kitchen']); assert.equal((await go('shop_page')).days[0].why, 'kitchen')
await go('shop_close', { p_how: null }); assert.equal((await go('shop_tonight')).open, true); assert.equal((await go('shop_page')).days.length, 0); T('2026-12-23T06:00:00Z'); t = await go('shop_tonight'); assert.deepEqual([t.open, t.closes], [true, '2026-12-23T07:00:00.000Z'], 'one at night is still the evening before')
T('2026-12-23T11:30:00Z'); t = await go('shop_tonight'); assert.deepEqual([t.open, t.opens], [false, '2026-12-23T16:00:00.000Z']); assert.equal((await go('shop_page')).dishes[0].off, false, 'back on at six'); await go('shop_day', { p_day: '2026-12-23', p_closed: true }); assert.equal((await go('shop_tonight')).opens, null)
await go('shop_save', { p_patch: { week: null } }); await go('shop_day', { p_day: '2026-12-23', p_closed: null }); await go('shop_close', { p_how: 'sold' }); assert.equal((await go('shop_tonight')).early.why, 'sold', 'closing works before the hours are known')
// what the server refuses
await bad(() => go('shop_save', { p_patch: { line: 'Nut free since 1998' } }), '22023', /in person/); await bad(() => go('shop_save', { p_patch: { website: 'x.com' } }), '22023', /website/); await bad(() => go('special_set', { p_title: 'x', p_ends: '2026-12-29T00:00:00Z' }), '22023'); await bad(() => go('place_link', { p_role: 'helper' }), '22023', /practice/); await bad(() => go('trip_start'), 'off')
for (let i = 0; i < 28; i++) await go('dish_save', { p_name: 'Dish ' + i, p_cents: 100 }); await bad(() => go('dish_save', { p_name: 'One more' }), '22023', /30 dishes/)
// the month says the same everywhere, on any day
for (const d of ['2026-12-31', '2027-01-04', '2027-02-28', '2027-03-01', '2027-06-01', '2027-11-30']) { T(d + 'T23:00:00Z'); const m = await go('shop_month'), n = m.weeks.reduce((x, w) => x + w.came, 0), t2 = await go('shop_tonight'); assert.ok(m.guests <= n && m.guests >= n - 1 && m.new <= m.guests && m.new_ever >= m.new && m.new_ever < 12, d); assert.equal(m.weeks.at(-1).came, t2.week, d); assert.ok(t2.today <= t2.week && t2.today_new <= m.weeks.at(-1).new, d); const o = await go('shop_month', { p_month: m.first_month }); assert.ok(o.guests >= 1 && o.new <= o.guests, d) }
// start over, and back
const undo = P.startOver(); assert.equal((await go('shop_page')).dishes.length, 2); undo(); assert.equal((await go('shop_page')).dishes.length, 30); kept['sb-practice-shop'] = '{"v":1}'; assert.equal((await go('shop_page')).dishes.length, 2, 'broken storage starts fresh')
const src = readFileSync(new URL('../src/practice/shop.js', import.meta.url), 'utf8'); assert.deepEqual([...src.matchAll(/from '([^']+)'/g)].map(m => m[1]), ['../demo.js', '../demo/data.js', '../shop/words.js']); assert.doesNotMatch(src, /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b|https?:\/\/[a-z]/); assert.equal(sent, 0); console.log('practice shop ok')
