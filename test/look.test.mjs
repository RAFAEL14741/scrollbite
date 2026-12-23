// node test/look.test.mjs — the order of the cards on Watch.
import assert from 'node:assert'
import { order, keepSeen, inOrder, stopSays, REAL_FIRST, STOP_AT } from '../src/order.js'
const L = (p, foods) => foods.split(' ').map((food, i) => ({ k: `${p}-${food}-${i}`, food })), kinds = l => l.map(x => x.k.split('-')[0]).join(' ')
const craves = L('crave', 'burger pizza sushi steak coffee'), demos = L('demo', 'pizza tacos burger noodles sushi chicken coffee toast steak curry'), rows = L('row', 'pizza sushi taco burger')
let n = 0; const ok = (c, m) => { n++; assert(c, m) }

let l = order({ craves, demos, duel: true, fresh: true })
ok(l[0].k === 'crave-burger-0', 'a new person starts with a food'); ok(l[1].k === 'duel', 'then the first this or that')
ok(kinds(l.slice(2, 5)) === 'crave crave crave' && l[5].k.startsWith('demo'), 'demo only after four real cards')
ok(l[STOP_AT].k === 'stop' && l.filter(x => x.k === 'stop').length === 1, 'the stop card after twelve')
ok(new Set(l.map(x => x.k)).size === l.length && l.length === 5 + 10 + 2, 'every card once, none lost')
for (const o of [{ craves, demos }, { rows, craves, demos }, { rows, craves }, { craves, demos, duel: true, fresh: true }, { lead: L('own', 'pizza'), craves, demos }]) { const q = order(o); q.forEach((x, i) => i && x.food && ok(x.food !== q[i - 1].food, `same food twice: ${q[i - 1].k} ${x.k}`)) }
ok(order({ rows, craves, demos })[0].k === 'row-pizza-0', 'a real clip opens the app once people here have filmed'); ok(order({ rows, craves, fresh: true })[0].k.startsWith('crave'), 'except on the first visit')
ok(order({ lead: L('own', 'pizza'), rows, craves })[0].k === 'own-pizza-0', 'your own new clip plays first'); ok(order({}).length === 0 && order({ tail: L('first', 'x') }).length === 1, 'nothing at all is fine')
ok(order({ rows: L('row', 'a b'), demos: L('demo', 'c d') }).map(x => x.k[0]).join('') === 'rrdd', 'fewer than four real ones: demo comes after them')
const a = order({ craves }), b = keepSeen(a, 1, order({ rows, craves: craves.slice(1) })); ok(b[0].k === a[0].k && b[1].k === a[1].k && b.length === 1 + 4 + 4, 'cards you passed stay, also when the map says there is no burger here')
{ const L = s => [...s].map(k => ({ k })), says = (was, now, k) => inOrder([...was], L(now), k).map(x => x.k).join('')
  ok(says('abcdZ', 'abcdZ', 'b') === 'abcdZ' && says('abcdZ', 'dcbaZ', 'b') === 'abcdZ', 'a restart: the same cards in the order they had'); ok(says('abcdZ', 'nabcdZ', 'b') === 'abcndZ', 'a clip you just posted comes soon after your card, not above it and not right under it'); ok(says('abcdZ', 'abcdnZ', 'a') === 'abcdnZ', 'never behind the last card'); ok(says('abcdZ', 'nmabcdZ', 'a') === 'abnmcdZ', 'two new ones keep their order'); ok(says('abZ', 'an', 'b') === 'an', 'your card is not here yet: nothing is lost') }
ok(stopSays(1261) === 'Still looking?' && stopSays(120) === 'Still looking?' && stopSays(1100) === 'Hungry yet?', 'no "Hungry yet?" after nine'); ok(REAL_FIRST === 4, 'four')
console.log(n + ' checks ok')
