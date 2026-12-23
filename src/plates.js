// plates.js — a dish we only know by its name: which cut-out may stand for it, as an example. Only when the picture shows that food; a wrong picture is worse than none
// (steak and fries is not a cheesesteak). Without one the dish lies on an empty white plate with its name on it (shop/Dish.jsx). Plain functions: test/menu.test.mjs.
const PLATES = [
  [/hot ?dog/, ['hotdog2']], [/do(ugh)?nut/, ['donuts']], [/pretzel/, ['pretzel']], [/cheese ?steak|hoagie|\bsub\b|sandwich|panini|\bclub\b|roast pork|tomato pie|stromboli|calzone/, []],
  [/dumpling|pot ?sticker|wonton|gyoza|momo/, ['dumplings']], [/ramen/, ['ramen']], [/sushi|sashimi|nigiri|maki|(salmon|tuna|california|dragon|rainbow) roll/, ['sushi']],
  [/pepperoni|meat ?lovers?/, ['pizza_whole']], [/white (pie|pizza)|spinach/, ['p2']], [/pizza|margh?erita|\b(plain|cheese|sausage|mushroom|grandma) pie/, ['pizza_marg', 'pizza_whole']],
  [/burger|smash/, ['burger_hero', 'burger_2']], [/taco(?!.*salad)/, ['tacos']], [/burrito|\bwrap\b|shawarma|\bgyro/, ['wrap']], [/fries/, ['fries']], [/wings?\b|drumstick/, ['chicken']],
  [/penne|vodka|rigatoni|\bziti\b/, ['penne']], [/pancake|flapjack/, ['pancakes']], [/crepe/, ['crepes']], [/croissant/, ['croissant']], [/cheesecake/, ['cheesecake']], [/milkshake|\bshake\b/, ['shake']],
  [/latte|cappuccino|flat white|\bcoffee\b/, ['c2']], [/iced? tea/, ['icetea']], [/avocado toast|egg(s)? (on|and) toast/, ['toast']], [/salad/, ['salad']], [/poke|(salmon|rice|power|grain) bowl/, ['bowl']], [/steak (frites|and fries|tips)|\b(strip|ribeye|sirloin|skirt|flank)\b/, ['st']],
]
const NOT = /vegan|vegetarian|veggie|plant|impossible|beyond|gluten|sugar free|egg ?plant/
const plain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** The cut-out for this dish, or null. used = a Set of the ones already on this menu: two dishes never share a picture. */
export function plateFor(name, used = new Set()) {
  const t = plain(name), hit = PLATES.find(([re]) => re.test(t))?.[1]; if (!hit || (NOT.test(t) && hit[0] !== 'salad')) return null
  const id = hit.find(x => !used.has(x)) || null; if (id) used.add(id); return id
}
/** What people get at a place without a page of its own: the dishes they filmed there (newest first), then the ones it is known for. The same dish once. */
export function dishesHere(clips, known = [], coverOf = c => c.cover) {
  const key = t => plain(t).replace(/[^a-z0-9]+/g, ' ').trim(), id = t => key(t).replace(/ /g, '-'), m = new Map(), used = new Set()
  clips.forEach(c => { const k = key(c.dish); if (k.length < 2) return; const d = m.get(k) || { id: id(c.dish), name: c.dish.trim(), photo: null, films: 0, cents: null }; d.films++; d.photo ||= coverOf(c); m.set(k, d) })
  known.forEach(x => { const o = typeof x === 'string' ? { name: x } : x || {}, k = key(o.name), had = m.get(k); if (k.length < 2) return; const cents = centsOf(o); if (had) { if (had.cents == null) { had.cents = cents; had.from = !!o.from; had.source = o.source || null; had.at = o.at || null } had.words ||= o.words; had.known = true } else m.set(k, { id: id(o.name), name: String(o.name).trim(), photo: null, films: 0, cents, from: !!o.from, words: o.words || null, known: true, source: o.source || null, at: o.at || o.checked || null }) })
  const l = [...m.values()].filter(d => d.id).slice(0, 12); l.forEach(d => { d.cut = d.photo ? null : plateFor(d.name, used); d.example = !!d.cut }); return l
}
/** cents, or a price as people write it (14, "$14.50"). Anything else is no price. */
export function centsOf({ cents, price }) { if (Number.isFinite(cents) && cents > 0) return Math.round(cents); const m = /^\$?\s*(\d{1,3}(?:\.\d{1,2})?)$/.exec(String(price ?? '').trim()); return m ? Math.round(+m[1] * 100) : null }
