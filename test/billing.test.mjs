// node test/billing.test.mjs : the $49 with a card, on the phone: off looks like always, what is said in every state, and that the practice shop asks nobody.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }), kept = {}
def('localStorage', { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] } })
let asked = 0, answer = () => new Response('{}', { status: 404 }); def('fetch', async u => { asked++; return answer(String(u)) })
const B = await import('../src/db/billing.js'), { standing } = await import('../src/db/month.js'), place = { id: '11111111-1111-4111-8111-111111111111' }, json = (x, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })

// off, missing, no signal
answer = () => json({ on: false }); assert.equal(await B.shopBilling(place), null); answer = () => json({ on: true, state: 'free', bills: [] }); assert.equal((await B.shopBilling(place)).state, 'free')
answer = () => json({ message: 'no', code: '42501' }, 403); assert.equal(await B.shopBilling(place), null)
answer = () => json({ code: 'PGRST202', message: 'none' }, 404); assert.equal(await B.shopBilling(place), null); assert.equal(await B.ownerBilling(), null); const n = asked; await B.shopBilling(place); assert.equal(asked, n, 'a server without it is asked once')
assert.equal(await B.shopBilling({ id: 'demo-practice', demo: true }), null); assert.equal((await B.startCard({ id: 'demo-practice', demo: true }, 'x')).ok, false); assert.equal(asked, n, 'the practice shop asks nobody')

// the words
const now = new Date('2027-01-15T12:00:00Z'), base = { state: 'paid', card: { brand: 'visa', last4: '4242' }, first_month: '2027-02-01', mine: true, bills: [] }, c = x => B.costs({ ...base, ...x }, now)
for (const b of [null, undefined, { ...base, state: 'free', card: null }, { ...base, state: 'stopped', card: null }]) assert.equal(B.costs(b, now), null, 'says what it always said')
assert.deepEqual([c({ state: 'asked', card: null }).words, c({ state: 'asked', card: null }).yes], [B.TERMS, 'Say yes and add a card']); assert.ok(!c({ state: 'asked', card: null }).stop); assert.match(c({ card: null }).words, /Without a card you pay nothing/)
assert.match(c({}).words, /first month that can cost something is February/); assert.ok(!/February/.test(B.costs(base, new Date('2027-02-15T12:00:00Z')).words)); assert.equal(c({}).card, 'Visa ending in 4242'); assert.equal(c({ mine: false }).open, false); assert.equal(c({}).bad, '')
assert.match(c({ bills: [{ month: '2027-02-01', state: 'failed' }] }).bad, /did not work for February/); assert.match(standing({ new_ever: 3, state: 'free' })[1], /pay nothing/)

// stopped, or no card any more, with a bill that is still open: never "you pay nothing"
const jan = { month: '2027-01-01', state: 'failed' }, feb = { month: '2027-02-01', state: 'open' }, off = { state: 'stopped', card: null }
assert.deepEqual(c({ ...off, bills: [jan] }), { head: 'You stopped.', words: 'No new bills. The bill for January is still open and can still be charged.', open: true }); assert.match(c({ ...off, bills: [feb, jan] }).words, /bills for January and February are still open/)
assert.equal(c({ ...off, mine: false, bills: [feb] }).open, false); assert.equal(c({ ...off, bills: [{ ...jan, state: 'paid' }, { ...feb, state: 'void' }] }), null)
for (const state of ['asked', 'paid']) { const x = c({ state, card: null, bills: [jan] }); assert.match(x.words, /January is still open/); assert.ok(!/pay nothing/.test(x.words + (x.no || ''))); assert.ok(x.yes && x.open) }

// nothing secret and no live key in the public files; the yes comes before the card page
for (const f of ['db/billing.js', 'shop/Month.jsx', 'quiet/DeskShops.jsx']) assert.ok(!/[sr]k_(live|test)_|whsec_/.test(readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')), f)
console.log('billing: all good'); process.exit(0)
