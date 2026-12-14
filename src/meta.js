// Extra demo data: diet flags (ESTIMATES, not real allergen info), travel time, distance, deals, friend activity.
import { byId, RESTAURANTS } from './data'

const F = (...a) => a
// what each dish CONTAINS. Services (salon) have no entry = always allowed.
export const FLAGS = {
  s1: F('meat','pork','dairy','gluten'), s2: F('dairy','gluten'), s3: F('dairy','gluten'), s4: F('dairy','gluten'), s5: F('dairy','gluten'), s6: F(),
  g1: F('meat','beef','dairy','gluten'), g2: F('meat','gluten'), g3: F('dairy','gluten'), g4: F('dairy'), g5: F('meat','pork','dairy'), g6: F('dairy'),
  a1: F('fish'), a2: F('fish'), a3: F('fish','shellfish'), a4: F(), a5: F('meat','pork','gluten'), a6: F(),
  t1: F('gluten','nuts'), t2: F(), t3: F('dairy'), t4: F('meat','gluten','dairy'), t5: F('dairy'), t6: F(),
  v1: F('meat','beef'), v2: F('meat'), v3: F('meat','pork','beef'), v4: F('meat','gluten','dairy'), v5: F(), v6: F(),
  b1: F(), b2: F(), b3: F(), b4: F('gluten','dairy'), b5: F('gluten','dairy'),
  r1: F(), r2: F(), r3: F(), r4: F('meat'), r5: F('gluten','dairy'),
}
export const DIETS = [
  { id: 'vegetarian', label: 'Vegetarian', no: ['meat','pork','beef','fish','shellfish'] },
  { id: 'vegan', label: 'Vegan', no: ['meat','pork','beef','fish','shellfish','dairy'] },
  { id: 'gluten', label: 'Gluten-free', no: ['gluten'] },
  { id: 'lactose', label: 'Lactose-free', no: ['dairy'] },
  { id: 'nopork', label: 'No pork', no: ['pork'] },
  { id: 'nobeef', label: 'No beef', no: ['beef'] },
  { id: 'nonuts', label: 'No tree nuts', no: ['nuts'] },
  { id: 'noshell', label: 'No shellfish', no: ['shellfish'] },
]
export const dietOk = (itemId, diet = []) => {
  const fl = FLAGS[itemId]; if (!fl) return true
  return diet.every(d => !DIETS.find(x => x.id === d).no.some(n => fl.includes(n)))
}
export const HEALTHY = new Set(['t1','t2','t3','a1','a2','a3','a4','a6','t6','b2','b3'])

export const ETA = { slice: 22, griddle: 28, sa: 35, tropical: 18, vila: 40, brew: 12, rowhome: 30, fade: null }
export const MILES = { slice: 1.2, griddle: 2.4, sa: 0.8, tropical: 1.9, vila: 1.5, brew: 1.1, rowhome: 2.6, fade: 0.9 }
export const DEALS = {
  slice: { label: 'BOGO slices', off: 6 }, brew: { label: '$1 off any latte', off: 1 },
  tropical: { label: '$2 off your bowl', off: 2 }, sa: { label: 'Free edamame', off: 5 }, griddle: { label: '$3 off two burgers', off: 3 },
}
export const score = r => (Math.round(r.rating * 20) / 10).toFixed(1)   // 4.8 -> 9.6 out of 10

// Demo friend activity (friends are fake for now)
export const ACTIVITY = [
  { who: 'Maria', color: '#ff5a2c', kind: 'ordered', placeId: 'slice', when: 'Today' },
  { who: 'Larissa', color: '#a23bd1', kind: 'saved', placeId: 'tropical', itemId: 't1', when: 'Today' },
  { who: 'João', color: '#18a999', kind: 'rated', placeId: 'vila', score: 9.4, quote: 'Picanha was perfect. Go early, it sells out.', when: 'Yesterday' },
  { who: 'Dev', color: '#e8891a', kind: 'ordered', placeId: 'griddle', when: 'Yesterday' },
  { who: 'Maria', color: '#ff5a2c', kind: 'saved', placeId: 'brew', itemId: 'b1', when: '3d ago' },
  { who: 'Larissa', color: '#a23bd1', kind: 'rated', placeId: 'tropical', score: 9.8, quote: 'Best açaí in the Northeast, no contest.', when: '4d ago' },
  { who: 'João', color: '#18a999', kind: 'ordered', placeId: 'sa', when: '5d ago' },
]
export const CUISINES = [
  { id: 'all', label: 'All', iid: null },
  { id: 'Pizza', label: 'Pizza', iid: 's1' }, { id: 'Burgers', label: 'Burgers', iid: 'g1' }, { id: 'Sushi', label: 'Sushi', iid: 'a1' },
  { id: 'Brazilian', label: 'Brazilian', iid: 't1' }, { id: 'Coffee', label: 'Coffee', iid: 'b1' }, { id: 'Cocktails', label: 'Cocktails', iid: 'r2' }, { id: 'Barber', label: 'Barber', iid: 'f1' },
]
// every dish as a flat list for search / discover
export const ALL_DISHES = RESTAURANTS.flatMap(r => r.menu.map(it => ({ ...it, placeId: r.id })))
export const place = id => byId[id]
