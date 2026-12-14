// Extra demo data: diet flags (ESTIMATES, not real allergen info), travel time, distance, deals, friend activity.
import { RESTAURANTS } from './data'

const F = (...a) => a
// What each dish CONTAINS. Services (barber) have no entry = always allowed.
const FLAGS = {
  s1: F('meat', 'pork', 'dairy', 'gluten'), s2: F('dairy', 'gluten'), s3: F('dairy', 'gluten'), s4: F('gluten'), s5: F('dairy', 'gluten'), s6: F(),
  g1: F('meat', 'beef', 'dairy', 'gluten'), g2: F('meat', 'beef', 'dairy', 'gluten'), g3: F('meat', 'beef', 'dairy', 'gluten'), g4: F(), g6: F('dairy', 'gluten'),
  a1: F('fish'), a2: F('fish'), a3: F('fish'), a4: F(), a5: F('meat', 'pork', 'gluten'), a6: F(),
  t1: F('gluten'), t2: F('gluten'), t3: F(),
  v1: F('meat', 'beef'), v2: F('meat', 'dairy'), v3: F('meat', 'beef'), v4: F('meat', 'beef', 'gluten'), v7: F('meat', 'gluten', 'dairy'), v5: F(), v6: F(),
  b1: F('dairy'), b2: F(), b3: F(), b4: F('gluten', 'dairy'), b5: F('dairy'),
  r1: F(), r2: F(), r3: F(), r4: F('meat', 'dairy'), r5: F('gluten'),
}
export const DIETS = [
  { id: 'vegetarian', label: 'Vegetarian', no: ['meat', 'pork', 'beef', 'fish', 'shellfish'] },
  { id: 'vegan', label: 'Vegan', no: ['meat', 'pork', 'beef', 'fish', 'shellfish', 'dairy'] },
  { id: 'gluten', label: 'Gluten-free', no: ['gluten'] },
  { id: 'lactose', label: 'Lactose-free', no: ['dairy'] },
  { id: 'nopork', label: 'No pork', no: ['pork'] },
  { id: 'nobeef', label: 'No beef', no: ['beef'] },
  { id: 'nonuts', label: 'No tree nuts', no: ['nuts'] },
  { id: 'noshell', label: 'No shellfish', no: ['shellfish'] },
]
export const dietOk = (itemId, diet = []) => {
  const fl = FLAGS[itemId]; if (!fl) return true
  return diet.every(d => !DIETS.find(x => x.id === d)?.no.some(n => fl.includes(n)))
}
export const HEALTHY = new Set(['t1', 't2', 't3', 'a1', 'a2', 'a4', 'a6', 'b2'])

export const ETA = { slice: 22, griddle: 28, sushilane: 35, bowls: 18, grill: 40, brew: 12, rowhome: 30, barber: null }
export const MILES = { slice: 1.2, griddle: 2.4, sushilane: 0.8, bowls: 1.9, grill: 1.5, brew: 1.1, rowhome: 2.6, barber: 0.9 }
// Deals take `off` dollars when the order at that place is at least `min`.
const DEALS = {
  slice: { label: '$6 off $15+', off: 6, min: 15 },
  griddle: { label: '$3 off $20+', off: 3, min: 20 },
  sushilane: { label: '$5 off $25+', off: 5, min: 25 },
  brew: { label: '$1 off $8+', off: 1, min: 8 },
}
// Welcome offer from Discover: $5 off the first order at one place, once claimed.
export const GIFT = { placeId: 'bowls', off: 5, label: '$5 off first order' }

// The one place deal math lives. `s` = app state (for the welcome offer).
export const dealFor = (placeId, s) => {
  if (s?.gift && placeId === GIFT.placeId && !s.ordered?.[placeId]) return { label: GIFT.label, off: GIFT.off, min: 0 }
  return DEALS[placeId] || null
}
const dealOff = (deal, sub) => (deal && sub >= (deal.min || 0) ? Math.min(deal.off, sub) : 0)
export const priceLines = (placeId, lines, s) => {
  const sub = lines.reduce((a, l) => a + l.price * (l.qty || 1), 0), deal = dealFor(placeId, s), off = dealOff(deal, sub)
  return { sub, deal, off, total: sub - off }
}

// Demo friend activity (friends are made up). Ratings use the same 5-star scale as places.
export const ACTIVITY = [
  { who: 'Maria', color: '#e0532b', kind: 'ordered', placeId: 'slice', when: 'Today' },
  { who: 'Keisha', color: '#8a3bb8', kind: 'saved', placeId: 'bowls', itemId: 't1', when: 'Today' },
  { who: 'Tony', color: '#148a7d', kind: 'rated', placeId: 'grill', score: 4.7, quote: 'Steak came out medium rare like I asked. Go early, it fills up.', when: 'Yesterday' },
  { who: 'Dev', color: '#b9650f', kind: 'ordered', placeId: 'griddle', when: 'Yesterday' },
  { who: 'Maria', color: '#e0532b', kind: 'saved', placeId: 'brew', itemId: 'b1', when: '3d ago' },
  { who: 'Keisha', color: '#8a3bb8', kind: 'rated', placeId: 'bowls', score: 4.9, quote: 'Thickest acai base I have had around here. Granola stays crunchy.', when: '4d ago' },
  { who: 'Tony', color: '#148a7d', kind: 'ordered', placeId: 'sushilane', when: '5d ago' },
]
export const CUISINES = [
  { id: 'all', label: 'All', iid: null },
  { id: 'Pizza', label: 'Pizza', iid: 's2' }, { id: 'Burgers', label: 'Burgers', iid: 'g1' }, { id: 'Sushi', label: 'Sushi', iid: 'a2' },
  { id: 'Bowls', label: 'Bowls', iid: 't1' }, { id: 'American grill', label: 'Grill', iid: 'v1' }, { id: 'Coffee', label: 'Coffee', iid: 'b1' }, { id: 'Cocktails', label: 'Cocktails', iid: 'r1' }, { id: 'Barber', label: 'Barber', iid: 'f1' },
]
// Every dish as a flat list for search / discover.
export const ALL_DISHES = RESTAURANTS.flatMap(r => r.menu.map(it => ({ ...it, placeId: r.id })))
