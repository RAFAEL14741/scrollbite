// node test/pick.test.mjs : the rules of "Help me pick". Every way through the taps, at every hour, ends at one place you can really get.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FOODS, foodsNow, foodsOf, pair, tap, start, choose, rank, reason, canPick, widen, learn, liking, score, goGet, firstOpen, howWePick, passes } from '../src/pick.js'
import { parseHours } from '../src/hours.js'
const P = (key, name, cuisine, mins, kind = 'open', k = 'food', diet) => ({ place: { key, name, cuisine, kind: k, diet }, mi: mins / 25, leg: { mins, mode: 'walk' }, kind })
const rows = [P('a', "Gino's Pizza", 'Pizza', 7), P('b', 'Domino\'s', 'Pizza', 3), P('c', 'Taqueria Sol', 'Mexican', 9), P('d', 'Golden Wok', 'Chinese', 5), P('e', 'Sakura', 'Sushi', 11), P('f', 'Corner Grill', 'Grill', 10), P('g', 'Night Bar', 'Bar', 4, 'open', 'bars'), P('h', 'Closed Pizza', 'Pizza', 2, 'closed'), P('i', 'Maybe Pizza', 'Pizza', 4, 'unknown'), P('j', 'Al Noor Halal', 'Kebab', 8, 'open', 'food', ['halal'])]
const facts = { a: {}, c: { friend: { name: 'Maya', when: 'Friday' } }, e: { stars: 4.6, votes: 8 } }, extra = k => facts[k] || {}
const ctx = { mins: 1110, adult: false, day: '2026-12-22', me: 'x', member: true, extra, passed: new Set() }, food = id => FOODS.find(f => f.id === id)
const t0 = 1.8e12, ok = canPick(rows, ctx), keys = l => l.map(r => r.place.key).join('')

// ---- who may be picked
assert.ok(!keys(ok).includes('g'), 'no bars unless we know you are an adult'); assert.ok(!keys(ok).includes('h'), 'never a closed place')
assert.ok(keys(ok).includes('i') && !keys(canPick(rows, { ...ctx, mins: 1300 })).includes('i') && !keys(canPick(rows, { ...ctx, mins: 100 })).includes('i'), 'hours unknown: not after 9pm')
{ const h = [{ ...P('q', 'Eve Pizza', 'Pizza', 4, 'unknown') }]; h[0].place.hours = 'Mo-Su 11:00-23:00'; assert.equal(canPick(h, { ...ctx, mins: 1300 }).length, 0); assert.equal(canPick(h, { ...ctx, mins: 1300, holiday: true }).length, 1, 'a holiday evening: offered, with Call first') }
assert.equal(keys(canPick(rows, { ...ctx, skip: ['nothalal'] })), 'j', 'halal only where the map or the name says so'); assert.ok(!keys(canPick(rows, { ...ctx, gone: new Set(['a']), shut: new Set(['c']) })).match(/a|c/), 'gone and shut')
assert.ok(!passes({ name: 'Green House', cuisine: 'Salad' }, ['meat']) && passes({ name: 'Vegan Tree', cuisine: '' }, ['meat']) && passes({ name: 'X', cuisine: '', diet: ['vegetarian'] }, ['meat']) && passes({ name: 'X' }, undefined), 'a place that says nothing about it does not count')
assert.ok(!canPick([P('demo-pizza', 'Demo Pizza', 'Pizza', 1)], ctx).length, 'nothing made up')
{ const drive = { ...P('z', 'Far Pizza', 'Pizza', 6), leg: { mins: 6, mode: 'drive' } }; assert.equal(canPick([drive], ctx).length, 0, 'a six minute drive is not close'); assert.equal(widen([drive], ctx).length, 1, 'but it is offered when there is nothing else'); assert.ok(score(drive, ctx) < score(P('y', 'Near', 'Pizza', 25), ctx)) }

// ---- every way through the taps
const tones = f => f.cut, foods = foodsNow(ok, ctx, {}, t0); assert.ok(foods.length >= 5)
let ends = 0, most = 0
const walk = (s, n, l = foods, r = ok) => {
  const q = pair(s, l, tones)
  if (!q) { ends++; most = Math.max(most, n); const no = { ...ctx, no: s.nos }, a = choose(FOODS.find(f => f.id === s.win) || null, r, no); if (s.win || l.some(x => !s.nos.includes(x.f.id))) assert.ok(a.length, 'always a place'); assert.ok(a.every(x => x.kind !== 'closed')); if (!s.win && a[0]) assert.ok(!foodsOf(a[0].place).length || foodsOf(a[0].place).some(f => !s.nos.includes(f.id)), 'never a food they said no to'); return }
  assert.notEqual(q[0].id, q[1].id); assert.notEqual(q[0].cut, q[1].cut, 'never the same picture twice'); for (const id of [q[0].id, q[1].id, null]) walk(tap(s, q, id), n + 1, l, r)
}
walk(start(), 0); assert.ok(most <= 5, 'at most 5 screens even with Neither')
{ let s = start(), n = 0, q; while ((q = pair(s, foods, tones))) { s = tap(s, q, q[0].id); n++ } assert.equal(n, 3, 'three taps when you always choose') }
{ const q = pair(start(), foods, tones); assert.notEqual(q[0].group, q[1].group, 'two ways of eating') }
{ const s = tap(start(), pair(start(), foods, tones), null); assert.equal(s.nos.length, 2) }
{ const only = foods.slice(0, 3), s = tap(start(), pair(start(), only, tones), null); assert.equal(pair(s, only, tones), null); assert.ok(foodsOf(choose(null, ok, { ...ctx, no: s.nos })[0].place).every(f => !s.nos.includes(f.id)), 'neither of two, one left: the third') }
{ const q = pair(start(['pizza'], 2), foods, tones); assert.ok(q && !q.some(f => f.id === 'pizza'), '"Not pizza" asks once more, without pizza'); const s = tap(start(['pizza'], 2), q, q[0].id); assert.equal(pair(s, foods, tones), null) }
// 24 hours, 20 random towns: nothing closed, nothing that stops
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, NAMES = [["Tony's Pizza", 'Pizza'], ['Pho 75', 'Vietnamese'], ['El Sol', 'Mexican'], ['Steak House', ''], ['Dunkin', 'Coffee'], ['Diner 1', 'Diner'], ['Curry Hut', 'Indian'], ['Wok In', 'Chinese'], ['Juice Bar', 'Juice'], ['Plain Name', 'American'], ['Cake Shop', 'Bakery'], ['Kabob House', 'Turkish']]
for (let i = 0; i < 480; i++) {
  const c = { ...ctx, mins: (i % 24) * 60, day: 'd' + i }, town = Array.from({ length: 1 + Math.floor(rnd() * 14) }, (_, n) => { const [a, b] = NAMES[Math.floor(rnd() * NAMES.length)]; return P('p' + n, a, b, 1 + Math.floor(rnd() * 40), ['open', 'open', 'closed', 'unknown'][Math.floor(rnd() * 4)]) }), r = widen(town, c), l = foodsNow(r, c, {}, t0)
  assert.ok(r.every(x => x.kind !== 'closed' && !((c.mins >= 1260 || c.mins < 300) && x.kind === 'unknown'))); walk(start(), 0, l, r)
}

// ---- the place
assert.equal(choose(food('pizza'), ok, ctx)[0].place.key, 'b', 'equal by default: the closer one, chain or not')
{ const L = { ...ctx, localFirst: true }; assert.equal(choose(food('pizza'), ok, L)[0].place.key, 'a', "Local places first: Gino's before the big chain"); assert.equal(choose(food('pizza'), ok, { ...L, passed: new Set(['a']) })[0].place.key, 'b', 'the chain when nothing else is left') }
assert.ok(!/chain.*(last|after)/i.test(howWePick(false)) && /come after/.test(howWePick(true)) && /Nobody can pay/.test(howWePick(false)), '"How we pick" says what it does')
assert.equal(choose(food('pizza'), ok, { ...ctx, lastMins: 7 }, 'closer')[0].place.key, 'b', 'closer'); assert.ok(rank(food('pizza'), ok, ctx).every(r => r.kind === 'open'), 'known to be open before hours unknown')
assert.equal(reason(ok.find(r => r.place.key === 'c'), ctx), 'Maya went Friday.'); assert.equal(reason(ok.find(r => r.place.key === 'e'), ctx), '4.6 from 8 people who went.'); assert.equal(reason(ok.find(r => r.place.key === 'a'), { ...ctx, first: 'a' }, food('pizza')), 'The closest pizza that is open.')
assert.equal(reason(ok.find(r => r.place.key === 'd'), { ...ctx, member: false, first: 'b' }), '', 'nothing true to add: say nothing'); assert.equal(reason({ ...ok[0], kind: 'unknown' }, { ...ctx, member: false, first: 'a' }, food('pizza')), '', 'no "open" when we do not know')
{ const x = { ...ctx, member: false, extra: () => ({ stars: 5, votes: 2 }) }; assert.equal(reason(ok[0], x), '', 'two ratings are not an average') }
assert.equal(goGet(food('halal'), { name: 'Beirut', cuisine: 'Lebanese' }), 'Lebanese food'); assert.equal(goGet(food('steak'), { name: 'Corner Grill', cuisine: 'American' }), 'something grilled'); assert.equal(goGet(food('halal'), { name: 'Al Noor Halal', cuisine: 'Kebab' }), 'a kebab'); assert.equal(goGet(food('cheesesteak'), { name: 'Hoagie Hut', cuisine: '' }), 'a hoagie')

// ---- memory
assert.equal(foodsNow(ok, { ...ctx }, learn({}, 'sushi', 4, t0), t0)[0].f.id, 'sushi', 'it learns'); assert.ok(Math.abs(liking(learn({}, 'sushi', 3, t0), 'sushi', t0 + 2592e6) - 1.5) < 0.01, 'and forgets')
assert.equal(score(ok[0], ctx), score(ok[0], ctx), 'same answer all evening'); assert.equal(widen([P('z', 'Far Pizza', 'Pizza', 26)], ctx).length, 1, 'reach grows'); assert.equal(foodsNow([], ctx).length, 0)
{ const firsts = new Set(Array.from({ length: 14 }, (_, d) => foodsNow(ok, { ...ctx, day: 'day' + d }, {}, t0)[0].f.id)); assert.ok(firsts.size >= 3, 'not the same two foods every day') }

// ---- all closed: who opens first, counting the walk
{ const at = (key, name, hours, mins) => ({ ...P(key, name, 'Diner', mins, 'closed'), place: { key, name, cuisine: 'Diner', kind: 'food', hours } }), night = { day: 2, mins: 120, holiday: false }, l = [at('k', 'Penns Diner', 'Mo-Su 06:00-15:00', 9), at('l', 'Late Lunch', 'Mo-Su 11:00-15:00', 2), at('m', 'No Hours', null, 1), at('n', 'Weekend', 'Sa 05:00-10:00', 1)]
  const x = firstOpen(l, ctx, night, parseHours); assert.deepEqual([x.place.key, x.day, x.at], ['k', 0, 360]); assert.equal(firstOpen(l, ctx, { ...night, mins: 1400 }, parseHours).day, 1); assert.equal(firstOpen([l[2]], ctx, night, parseHours), null) }
assert.ok(!/\b(plan|paying|sponsor|promot|boost|shop_plan|price_cents)\b\s*[.:=]/i.test(readFileSync(new URL('../src/pick.js', import.meta.url), 'utf8')), 'money is not in the order')
console.log(`pick ok: ${ends} ways through, never more than ${most} screens`)
