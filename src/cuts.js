// cuts.js — the cut-out food: which picture stands for which place, and the colour it sits on.
// These are examples of a kind of food, never a place's own dish. Files come from scripts/cuts.py.
// NEEDS PHOTOS (clean edges, free licence): cheesesteak, gyro, curry, hoagie. Until then the closest honest one stands in:
// steak and fries for a cheesesteak, a wrap for gyros and hoagies, a stew with rice for curry. Chicken could use a pile of wings.
import SHAPE from './assets/cuts/sizes.json'

const files = import.meta.glob('./assets/cuts/*.webp', { eager: true, query: '?url', import: 'default' })
const INK = '#22130C', PLATE = '#FFFBF2'
/** Every colour a screen can wear: [fill, text on it, the same colour as text on the plate, lighter circle behind food]. */
export const TONES = {
  orange: ['#FFB81C', INK, '#A84B08', '#FFC94A'], red: ['#D92D23', PLATE, '#C1261D', '#E5402F'], salmon: ['#FF8A73', INK, '#B0371F', '#FF9C87'],
  steak: ['#A31D2D', PLATE, '#A31D2D', '#B52B3C'], coffee: ['#7D4526', PLATE, '#7D4526', '#93583A'], purple: ['#6E2C8F', PLATE, '#6E2C8F', '#803AA3'], butter: ['#FFD98A', INK, '#A84B08', '#FFE3A6'],
}
const ON = {
  burger_2: 'orange', burger_hero: 'orange', half_top: 'orange', half_bot: 'orange', hotdog2: 'orange', fries: 'orange', pretzel: 'orange', pancakes: 'orange', wrap: 'orange', tacos: 'orange', toast: 'orange', tomato: 'orange',
  pizza_whole: 'red', pizza_marg: 'red', p2: 'red', penne: 'red', sushi: 'salmon', ramen: 'salmon', dumplings: 'salmon', shake: 'salmon', x1: 'salmon', crepes: 'salmon',
  st: 'steak', c2: 'coffee', croissant: 'coffee', bowl: 'purple', salad: 'purple', donuts: 'purple', cheesecake: 'purple', icetea: 'butter', chicken: 'butter',
}
// First match on name + cuisine wins, so the order matters: "Shake Shack" is a burger place, "Pizza and Steaks" a pizza place.
const RULES = [
  [/hot ?dogs?\b/i, 'hotdog2'], [/donut|doughnut/i, 'donuts'], [/pretzel/i, 'pretzel'], [/ramen|noodle|\bpho\b|vietnam|\bthai\b|udon/i, 'ramen'], [/dumpling|chinese|dim sum|\bwok\b/i, 'dumplings'], [/sushi|sashimi|hibachi|japan|\bpoke\b/i, 'sushi'],
  [/pizz/i, 'pizza_marg'], [/burger|smash|five guys|shack|wendy|mcdonald/i, 'burger_2'], [/taco|taquer|mexic/i, 'tacos'], [/steak|grill|\bbbq\b|barbe[cq]ue|chophouse/i, 'st'], [/italian|pasta/i, 'penne'],
  [/burrito|\bwrap|halal|gyro|kebab|shawarma|falafel|hoagie|\bdeli\b|delicatessen|sandwich/i, 'wrap'], [/seafood|cajun|creole|\bindian\b|curry|tandoor/i, 'x1'], [/pancake|waffle/i, 'pancakes'], [/diner\b|breakfast|brunch/i, 'toast'], [/cr[eê]pe/i, 'crepes'],
  [/ice cream|milkshake|creamery/i, 'shake'], [/bakery|pastr/i, 'croissant'], [/dessert|cake/i, 'cheesecake'], [/coffee|\bcaf[eé]|espresso|dunkin|starbucks/i, 'c2'], [/salad|vegan/i, 'salad'], [/a[cç]a[ií]|\bbowls?\b|juice|smoothie/i, 'bowl'], [/\bwings?\b|chicken|popeyes|\bkfc\b/i, 'chicken'], [/fast food|quick bites/i, 'fries'],
]
const odd = k => [...String(k || '')].reduce((n, c) => n + c.charCodeAt(0), 0) % 2
/** Address of one cut-out. size: 's' (up to 80px), 'm' (tiles and heroes), 'l' (the foods of Pick, burger_hero, half_top, half_bot). */
export const cut = (id, size = 'm') => files[`./assets/cuts/${id}-${size}.webp`] || files[`./assets/cuts/${id}-m.webp`] || files[`./assets/cuts/${id}-l.webp`]
/** Its shape as [width, height], longest side 168. */
export const shape = id => SHAPE[id] || [168, 168]
export const toneFor = id => TONES[ON[id]] || TONES.orange
/** The food that stands for a place: { id, s, m, tone, known }. known = false: we do not know what they make, so it is an ingredient, not a dish. */
export function cutOf(place) {
  const t = `${place?.name || ''} ${place?.cuisine || ''}`, hit = RULES.find(([re]) => re.test(t))?.[1] || (place?.kind === 'bars' ? 'icetea' : null)
  const id = hit === 'pizza_marg' && odd(place.key || place.name) ? 'p2' : hit || 'tomato'
  return { id, s: cut(id, 's'), m: cut(id, 'm'), tone: toneFor(id), known: !!hit }
}
