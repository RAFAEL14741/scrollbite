// node test/menu.test.mjs : the made-up menus and the rules for a dish we only know by name.
import assert from 'node:assert'
import { existsSync, readdirSync } from 'node:fs'
const { MENUS, demoMenu, fileOf, slug } = await import('../src/demo/menu.js'), { PLACES, CLIPS } = await import('../src/demo/data.js'), { plateFor, dishesHere, centsOf } = await import('../src/plates.js')
const here = f => new URL(f, import.meta.url), cuts = new Set(readdirSync(here('../src/assets/cuts')).map(f => f.replace(/-[sml]\.webp$/, '')))

// ---- every demo place cooks 6 to 8 dishes, and no menu shows one picture twice, also not the same photo cut out
const SAME = { donuts: 'demo_donuts', ramen: 'demo_ramen_egg', tacos: 'demo_tacos_plate', pizza_whole: 'pizza_meat', pancakes: 'demo_pancakes', icetea: 'iced_tea', shake: 'shake_cookies', fries: 'fries_basket', chicken: 'wings_buffalo', croissant: 'croissant', pretzel: 'pretzel_soft' }
assert.deepEqual(Object.keys(MENUS).map(k => `demo-${k}`), PLACES.map(p => p.id))
PLACES.forEach(p => {
  const l = demoMenu(p), pics = MENUS[p.id.slice(5)].map(r => (r[3].startsWith('cut:') ? SAME[r[3].slice(4)] || r[3] : r[3]))
  assert.ok(l.length >= 6 && l.length <= 8, `${p.name}: ${l.length} dishes`); assert.equal(new Set(pics).size, l.length, `${p.name} shows a picture twice`); assert.equal(new Set(l.map(d => d.id)).size, l.length)
  l.forEach(d => { assert.match(d.id, /^[a-z0-9-]+$/); assert.ok(d.cents >= 300 && d.cents <= 4000 && d.words && d.section, d.name); assert.ok(d.photo || cuts.has(d.cut), d.name); assert.ok(d.words.length < 48 && !/[\u2013\u2014]/.test(d.name + d.words), d.words) })
  CLIPS.filter(c => c.place_id === p.id).forEach(c => assert.ok(l.some(d => d.name === c.dish), `${c.dish} was filmed at ${p.name} and is not on its menu`))
  assert.doesNotMatch(l.map(d => d.name + d.words).join(), /beer|wine|margarita|cocktail|whiskey|tequila|old fashioned|paloma/i, 'testers can be 13')
})
Object.values(MENUS).flat().forEach(r => { const f = fileOf(r[3]); if (f) assert.ok(existsSync(new URL(f, here('../src/demo/'))), f) })
assert.deepEqual(demoMenu({ id: 'node-1' }), []); assert.deepEqual(demoMenu(null), []); assert.equal(slug('Phở Bò, big'), 'pho-bo-big')

// ---- a name, and the example picture that may stand for it. A wrong picture is worse than none.
for (const [n, id] of [['Pepperoni pie', 'pizza_whole'], ['White pizza', 'p2'], ['Spinach white pizza', 'p2'], ['Margherita', 'pizza_marg'], ['Crab fries', 'fries'], ['Buffalo wings', 'chicken'], ['Penne vodka', 'penne'], ['Crabfries', 'fries'], ['Buffalo Wings (10)', 'chicken'], ['Cheeseburger deluxe', 'burger_hero'], ['Three pancakes', 'pancakes'], ['Supreme pizza', null], ['House special pizza', null], ['The Tacony', null], ['Tacony hoagie', null], ['Scallion pancake', null], ['Taco salad', null], ['Burrito bowl', null], ['Coffee cake', null], ['Iced coffee', null], ['Tuna salad', null], ['Pepperoni bread', null], ['Spinach pie', null], ['Pizza steak', null], ['Vodka rigatoni', null], ['Swing dance', null], ['Birria tacos', 'tacos'], ['Crêpes', 'crepes'], ['Iced tea', 'icetea'],
  ['Cheesesteak', null], ['Roast pork sandwich', null], ['Italian hoagie', null], ['Tomato pie', null], ['Pierogi', null], ['Apple pie', null], ['Veggie burger', null], ['Impossible burger', null], ['Water ice', null], ['Vegan salad', 'salad'], ['', null]]) assert.equal(plateFor(n), id, n)
{ const used = new Set(), l = ['Plain pizza', 'Cheese pizza', 'Pepperoni pizza'].map(n => plateFor(n, used)); assert.deepEqual(l, ['pizza_marg', null, 'pizza_whole'], 'the second plain pizza gets the plate with its name') }

// ---- what a real place has: filmed first, then known for, each dish once, nothing made up
const l = dishesHere([{ dish: 'Tomato pie ', cover: null }, { dish: 'tomato  PIE', cover: 'b.jpg' }, { dish: '', cover: 'c.jpg' }, { dish: null }], ['Tomato Pie', { name: 'Cannoli', price: '$4.50', source: 'menu' }, { name: '' }, null], c => c.cover)
assert.deepEqual(l.map(d => [d.name, d.films, d.photo, d.cents, d.cut]), [['Tomato pie', 2, 'b.jpg', null, null], ['Cannoli', 0, null, 450, null]])
assert.deepEqual(dishesHere([], []), []); assert.deepEqual([centsOf({ price: 14 }), centsOf({ price: '14.5' }), centsOf({ cents: 850 }), centsOf({ price: '$12 to 15' }), centsOf({ price: 'market' }), centsOf({})], [1400, 1450, 850, null, null, null])
console.log('menu ok')
