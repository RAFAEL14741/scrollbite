// plates.js — a dish we only know by its name: which cut-out may stand for it, as an example. Only when the picture shows that food; a wrong picture is worse than none
// (steak and fries is not a cheesesteak). Without one the dish lies on an empty white plate with its name on it (shop/Dish.jsx). Plain functions: test/menu.test.mjs.
const PLATES = [ // whole words only: "The Tacony" is a hoagie, not a taco
  [/\bhot ?dogs?\b/, ['hotdog2']], [/\bdo(ugh)?nuts?\b/, ['donuts']], [/\bpretzels?\b(?! (bun|bites|roll))/, ['pretzel']],
  [/cheese ?steak|hoagie|\bsubs?\b|sandwich|panini|\bclub\b|roast pork|tomato pie|stromboli|calzone|pizza (bagel|fries|roll|steak)/, []],
  [/\b(dumplings?|pot ?stickers?|gyoza)\b/, ['dumplings']], [/\bramen\b/, ['ramen']], [/\b(sushi|nigiri)\b|\bsalmon (roll|maki)\b/, ['sushi']],
  [/\b(pepperoni|meat ?lovers?'?s?)\b.*\b(pizza|pie|slice)\b/, ['pizza_whole']], [/\b(white|spinach)\b.*\bpizza\b/, ['p2']], [/^pizzas?$|\bmargh?erita\b(?! (salt|rim))|\b(plain|cheese|regular)( cheese)? (pizza|pie|slice)\b/, ['pizza_marg']],
  [/\b(cheese|ham|smash ?)?burgers?\b(?!.*(salad|bowl))/, ['burger_hero', 'burger_2']], [/\btacos?\b(?!.*(salad|bowl))/, ['tacos']], [/\b(burritos?|wraps?|shawarma|gyros?)\b(?!.*(bowl|platter|plate|over|salad))/, ['wrap']], [/fries\b/, ['fries']], [/(?<!boneless )\bwings?\b/, ['chicken']],
  [/\bpenne\b/, ['penne']], [/(?<!(potato|scallion|kimchi|corn) )\bpancakes?\b/, ['pancakes']], [/\bcrepes?\b/, ['crepes']], [/\bcroissants?\b(?! sandwich)/, ['croissant']], [/\bcheesecake\b/, ['cheesecake']], [/\b(milk)?shakes?\b/, ['shake']],
  [/\b(latte|cappuccino|flat white)\b|(?<!iced )\bcoffee\b(?! cake)/, ['c2']], [/\biced? tea\b/, ['icetea']], [/\b(avocado toast|eggs? on toast)\b/, ['toast']], [/^salads?$|\b(green|garden|house|side|vegan|avocado) salad\b/, ['salad']], [/\b(poke|salmon)( rice)? bowl\b/, ['bowl']], [/\bsteak (frites|and fries)\b/, ['st']],
]
const NOT = /vegan|vegetarian|veggie|plant|impossible|beyond|gluten|sugar free|egg ?plant/
const plain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
/** The cut-out for this dish, or null. used = a Set of the ones already on this menu: two dishes never share a picture. */
export function plateFor(name, used = new Set()) {
  const t = plain(name), hit = PLATES.find(([re]) => re.test(t))?.[1]; if (!hit || (NOT.test(t) && hit[0] !== 'salad')) return null
  const id = hit.find(x => !used.has(x)) || null; if (id) used.add(id); return id
}
/** What people get at a place without a page of its own: the dishes filmed there (newest first; films counts guests only), then the ones it is known for. The same dish once. */
export function dishesHere(clips, known = [], coverOf = c => c.cover) {
  const key = t => plain(t).replace(/[^a-z0-9]+/g, ' ').trim(), id = t => key(t).replace(/ /g, '-'), m = new Map(), used = new Set()
  clips.forEach(c => { const k = key(c.dish); if (k.length < 2) return; const d = m.get(k) || { id: id(c.dish), name: c.dish.trim(), photo: null, films: 0, cents: null }; if (!c.as_shop) d.films++; d.photo ||= coverOf(c); m.set(k, d) })
  known.forEach(x => { const o = typeof x === 'string' ? { name: x } : x || {}, k = key(o.name), had = m.get(k); if (k.length < 2) return; const cents = centsOf(o); if (had) { if (had.cents == null) { had.cents = cents; had.from = !!o.from; had.source = o.source || null; had.at = o.at || null } had.words ||= o.words; had.known = true } else m.set(k, { id: id(o.name), name: String(o.name).trim(), photo: null, films: 0, cents, from: !!o.from, words: o.words || null, known: true, source: o.source || null, at: o.at || o.checked || null }) })
  const l = [...m.values()].filter(d => d.id).slice(0, 12); l.forEach(d => { d.cut = d.photo ? null : plateFor(d.name, used); d.example = !!d.cut }); const see = d => (d.photo ? 0 : d.cut ? 1 : 2); return l.sort((a, b) => see(a) - see(b)) // food first, plates with a name after it
}
/** cents, or a price as people write it (14, "$14.50"). Anything else is no price. */
export function centsOf({ cents, price }) { if (Number.isFinite(cents) && cents > 0) return Math.round(cents); const m = /^\$?\s*(\d{1,3}(?:\.\d{1,2})?)$/.exec(String(price ?? '').trim()); return m ? Math.round(+m[1] * 100) : null }
