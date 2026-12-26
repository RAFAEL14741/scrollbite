// node test/orders.standin.test.mjs : the whole life of a demo order on the phone, with a small fake storage and a fake clock.
import assert from 'node:assert/strict'
const box = new Map(); let mode = 'ok'
globalThis.localStorage = {
  getItem: k => { if (mode === 'blocked') throw new Error('SecurityError'); return box.get(k) ?? null },
  setItem: (k, v) => { if (mode !== 'ok') throw new Error('QuotaExceededError'); box.set(k, String(v)) },
}
const heard = []; globalThis.addEventListener = (k, f) => { if (k === 'storage') heard.push(f) }; globalThis.removeEventListener = (k, f) => { const i = heard.indexOf(f); if (i >= 0) heard.splice(i, 1) }
let now = Date.UTC(2026, 11, 25, 17, 3); Date.now = () => now
const MIN = 6e4, api = await import('../src/orders/api.js'), { pay } = await import('../src/orders/standin.js'), { SHOP } = await import('../src/orders/demo-shop.js'), { slots } = await import('../src/orders/rules.js')
const tab2 = await import('../src/orders/standin.js?tab=2')
let t = 0
const want = (more = {}) => ({ key: 'demo', lines: [{ dish: 'cheeseburger', n: 2, note: ' no  onion ' }, { dish: 'fries', n: 1 }], pickup: slots(now, SHOP)[2], name: 'Sam', token: 'tok' + ++t, ...more })
const make = async more => { const r = await api.place(want(more)); assert.ok(r.ok, r.say); return r.id }
const paid = async more => { const id = await make(more), r = await pay(id, true); assert.ok(r.ok, r.say); return id }
const fine = async p => { const r = await p; assert.ok(r.ok, r.say); return r.order }
const refused = async (p, words) => { const r = await p; assert.equal(r.ok, false); assert.match(r.say, words); return r }
const raw = id => JSON.parse(box.get('sb-orders')).find(o => o.id === id)
const fresh = () => box.clear()

// the shop: only the demo one
const { shop } = await api.shopInfo('demo')
assert.deepEqual([shop.demo, shop.open, shop.taxBps, shop.delivery.kind], [true, true, 800, 'phone']); assert.match(shop.delivery.value, /^215-555-01\d\d$/)
assert.equal(shop.dishes.length, 7); assert.ok(shop.dishes.every(d => d.id && d.name && Number.isInteger(d.cents) && (d.photo || d.cut)))
shop.dishes[0].cents = 1; assert.equal((await api.shopInfo('demo')).shop.dishes[0].cents, 1200) // a copy, not the shop itself
for (const k of ['node-123', 'demo-pizza', '', undefined, 'constructor']) { assert.deepEqual(await api.shopInfo(k), { ok: true, shop: null }); await refused(api.place(want({ key: k })), /does not take orders/); await refused(api.shopOrders(k), /does not take/) }

// what place() refuses
for (const [more, words] of [[{ lines: [] }, /Pick a dish/], [{ lines: [{ dish: 'nope', n: 1 }] }, /not on the menu/], [{ lines: [{ dish: 'fries', n: 0 }] }, /1 to 20/], [{ lines: [{ dish: 'fries', n: 21 }] }, /1 to 20/], [{ lines: [{ dish: 'fries', n: 1.5 }] }, /1 to 20/],
  [{ lines: [{ dish: 'fries', n: '2' }] }, /1 to 20/], [{ lines: [{ dish: 'fries', n: 1, note: 'x'.repeat(141) }] }, /140/], [{ name: '  ' }, /name/], [{ pickup: now }, /Pick a new time/], [{ pickup: slots(now, SHOP)[0] + 1 }, /Pick a new time/], [{ pickup: undefined }, /Pick a new time/], [{ token: '' }, /did not work/]]) await refused(api.place(want(more)), words)
await refused(api.place(), /does not take/)
SHOP.dishes[4].off = true; await refused(api.place(want()), /Fries just sold out/); SHOP.dishes[4].off = false
assert.equal(box.size, 0)

// prices are the shop's; the same token is the same order; a changed cart takes the unpaid one's place
const w = want({ total: 1, fee: 0, lines: [{ dish: 'cheeseburger', n: 2, note: ' no  onion ', cents: 1, name: 'x' }, { dish: 'fries', n: 1 }] }), [a, b] = await Promise.all([api.place(w), api.place(w)])
assert.equal(a.id, b.id); assert.match(a.id, /^[a-z0-9]{32}$/); assert.equal(a.pay, `/order/demo/pay/${a.id}`)
let o = await fine(api.order(a.id))
assert.deepEqual([o.food, o.tax, o.total, o.state, o.code, o.answerBy, o.test, o.lines[0].note, o.lines[1].note], [2900, 232, 3132, 'unpaid', null, null, true, 'no onion', ''])
const c = await api.place({ ...w, name: 'Alex' }); assert.notEqual(c.id, a.id); assert.equal((await fine(api.order(a.id))).state, 'canceled')
assert.deepEqual((await api.shopOrders('demo')).orders, []) // the shop never hears of what was not paid
await refused(api.act(c.id, 'accept'), /can't find/)

// pay, accept, ready, code, refund
await refused(pay(c.id, false), /declined. You were not charged/); assert.equal((await fine(api.order(c.id))).state, 'unpaid')
o = await fine(pay(c.id, true)); assert.equal(o.state, 'waiting'); assert.equal(o.answerBy, now + 15 * MIN); assert.match(o.code, /^\d{4}$/)
assert.equal((await fine(pay(c.id, true))).state, 'waiting') // twice
assert.equal((await api.place({ ...w, name: 'Alex' })).pay, `/order/demo/${c.id}`); await refused(api.place(w), /already paid/)
for (const x of ['paid', 'expire', 'cancel', 'nope', 'toString', undefined]) await refused(api.act(c.id, x), /did not work/)
const customer = JSON.stringify(await api.order(c.id)), list = JSON.stringify(await api.shopOrders('demo'))
assert.ok(!/"(fee|first|token|tries|paidAt|rev)"/.test(customer)); assert.ok(!/"(code|token|tries|paidAt|rev)"/.test(list)); assert.match(list, /"fee":290,"first":true/)
await refused(api.act(c.id, 'refund'), /Decline it instead/); await refused(api.act(c.id, 'ready'), /Accept/)
o = await fine(api.act(c.id, 'accept')); assert.deepEqual([o.state, o.fee, o.first, 'code' in o], ['accepted', 290, true, false])
await fine(api.act(c.id, 'accept')); await refused(api.act(c.id, 'decline'), /Refund it/); await refused(api.cancel(c.id), /already accepted/); await refused(api.act(c.id, 'pickup', { code: raw(c.id).code }), /ready first/)
await fine(api.act(c.id, 'ready'))
const right = raw(c.id).code, wrong = right === '0000' ? '1111' : '0000'
await refused(api.act(c.id, 'pickup'), /4 numbers/)
for (const left of [/4 tries/, /3 tries/, /2 tries/, /1 try /, /15 min/]) await refused(api.act(c.id, 'pickup', { code: wrong }), left)
await refused(api.act(c.id, 'pickup', { code: right }), /Too many/); now += 15 * MIN
assert.equal((await fine(api.act(c.id, 'pickup', { code: ` ${right} ` }))).state, 'done')

// the second order costs no fee; after a full refund of the first, the next one is first again
const d = await paid(); assert.equal((await fine(api.act(d, 'accept'))).fee, 0)
assert.equal((await fine(api.act(c.id, 'refund', { why: 'Cold' }))).state, 'refunded'); await fine(api.act(c.id, 'refund')); await fine(api.act(d, 'refund'))
assert.equal((await fine(api.order(c.id))).why, 'Cold'); assert.equal((await fine(api.order(c.id))).code, null)
// two first orders at once: one pays 10%, the other nothing
const [e, f] = [await paid(), await paid()]; assert.deepEqual([raw(e).first, raw(f).first], [true, true])
const both = await Promise.all([fine(api.act(e, 'accept')), fine(tab2.act(f, 'accept'))]); assert.deepEqual(both.map(x => x.fee).sort((x, y) => x - y), [0, 290])

// accept and cancel together: one wins. Declined and canceled do not use up "first".
fresh()
const g = await paid(), race = await Promise.all([api.cancel(g), tab2.act(g, 'accept')]); assert.equal(race.filter(r => r.ok).length, 1)
fresh()
const h = await paid(); assert.equal((await fine(api.act(h, 'decline', { why: 'Out of buns' }))).state, 'declined'); await refused(api.act(h, 'accept'), /Nobody was charged/)
await fine(api.cancel(await paid()))
// no answer: 14:59 still counts, 15:00 does not
const i = await paid(), j = await paid(); now += 15 * MIN - 1; assert.equal((await fine(api.act(i, 'accept'))).first, true); now += 1
await refused(api.act(j, 'accept'), /No answer in 15 minutes/); assert.equal((await fine(api.order(j))).state, 'expired')
// never paid: given up after 30 minutes. Paid too late for the time that was picked: let go, and the shop never sees it.
const k = await make(); now += 30 * MIN; await refused(pay(k, true), /not charged/); assert.equal((await fine(api.order(k))).state, 'canceled')
const m = await make({ pickup: slots(now, SHOP)[0] }); now += 25 * MIN; await refused(pay(m, true), /Pick a new time/); assert.equal((await fine(api.order(m))).state, 'declined'); assert.ok(!(await api.shopOrders('demo')).orders.some(x => x.id === m)); await refused(api.act(m, 'accept'), /can't find/)
// a time that left the list while somebody was typing still works
const slow = want({ pickup: slots(now, SHOP)[0] }); now = slow.pickup - SHOP.prepMin * MIN + 2 * MIN; assert.ok(!slots(now, SHOP).includes(slow.pickup)); const late = await api.place(slow); assert.ok(late.ok)
for (const x of ['nope', undefined, 'constructor']) { await refused(api.order(x), /can't find/); await refused(api.cancel(x), /can't find/); await refused(api.act(x, 'accept'), /can't find/); await refused(pay(x, true), /can't find/) }
await paid(); await paid(); await refused(api.place(want()), /not paid/); await fine(api.cancel(late.id)) // not paid and not answered count together, so paying later can not pass three
await paid(); await refused(api.place(want()), /wait for an answer/)
// the way back to the code: what is under way, newest first, without the fee
fresh(); const u1 = await paid(); now += MIN; const u2 = await paid(); await make(); await fine(api.act(u2, 'accept'))
const under = await api.myOrders('demo'); assert.deepEqual(under.orders.map(x => [x.id, x.state]), [[u2, 'accepted'], [u1, 'waiting']]); assert.equal(under.orders[0].code, raw(u2).code); assert.ok(!/"(fee|first|acceptedAt)"/.test(JSON.stringify(under))); assert.deepEqual((await api.myOrders('other')).orders, [])
await fine(api.act(u2, 'ready')); await fine(api.act(u2, 'pickup', { code: raw(u2).code })); assert.equal((await api.myOrders('demo')).orders.length, 1)
// a yes that comes too late for the picked time says when the food is really ready; the shop's day counts the moment of the yes
fresh(); const v = await paid({ pickup: slots(now, SHOP)[0] }), v2 = await paid({ pickup: slots(now, SHOP)[8] }), real = now; now += 14 * MIN; await fine(api.act(v, 'accept')); await fine(api.act(v2, 'accept'))
o = await fine(api.order(v)); assert.equal(o.readyBy, now + SHOP.prepMin * MIN > o.pickup ? Math.ceil((now + SHOP.prepMin * MIN) / (5 * MIN)) * 5 * MIN : null); assert.ok(o.pickup - real > 34 * MIN || o.readyBy > o.pickup)
assert.equal((await fine(api.order(v2))).readyBy, null); assert.equal((await api.shopOrders('demo')).orders.find(x => x.id === v).acceptedAt, now)

// watch: this tab, another tab, and time
fresh()
const n1 = await paid(); let hits = 0, shopHits = 0, elsewhere = 0
const tick = (ms = 5) => new Promise(r => setTimeout(r, ms)), stop = api.watch(n1, () => hits++), stopShop = api.watch('demo', () => shopHits++), stopOther = api.watch('other', () => elsewhere++); await tick()
await fine(api.act(n1, 'accept')); await tick(); assert.deepEqual([hits, shopHits, elsewhere], [1, 1, 0])
await fine(tab2.act(n1, 'ready')); heard.slice().forEach(x => x({ key: 'sb-orders' })); await tick(); assert.deepEqual([hits, shopHits], [2, 2])
const n2 = await paid(); await tick(); assert.deepEqual([hits, shopHits], [2, 4]) // placed, paid
now += 15 * MIN - 100; stopShop(); const stopTime = api.watch(n2, () => hits++); await tick(); now += 100; await tick(400); assert.equal(hits, 3); assert.equal(raw(n2).state, 'expired')
stop(); stopOther(); stopTime(); await fine(api.act(n1, 'refund')); await tick(); assert.equal(hits, 3); assert.equal(heard.length, 0)

// storage full, blocked, broken: the order lives on in this tab, and goes back to the phone when there is room
for (const how of ['full', 'blocked']) {
  mode = 'ok'; fresh(); const before = await paid(); mode = how
  const q = await paid(); assert.equal((await fine(api.act(q, 'accept'))).state, 'accepted'); assert.equal((await fine(api.act(before, 'decline'))).state, 'declined'); assert.equal((await fine(api.order(q))).state, 'accepted')
  mode = 'ok'; await fine(api.act(q, 'ready')); assert.equal(raw(q).state, 'ready'); assert.equal(raw(before).state, 'declined')
}
for (const junk of ['{', '5', 'null', '[1,null,{"id":1}]']) { box.set('sb-orders', junk); assert.ok((await api.place(want())).ok, junk) }
// many orders: the list stays short, and the one that used up "first" stays
fresh(); const first = await paid(); await fine(api.act(first, 'accept')); await fine(api.act(first, 'ready')); await fine(api.act(first, 'pickup', { code: raw(first).code }))
for (let x = 0; x < 70; x++) await fine(api.cancel(await make()))
assert.ok(JSON.parse(box.get('sb-orders')).length <= 60); const z = await paid(); assert.equal((await fine(api.act(z, 'accept'))).first, false)
console.log('orders stand-in: ok')
