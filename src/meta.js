// Extra sample data: diet flags (ESTIMATES, not real allergen info), where "you" are, and distances.
import { RESTAURANTS, byId } from './data'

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

// Where "you" are in the sample (a Mayfair rowhome). The real app uses the phone's location.
export const HOME = { lat: 40.0362, lng: -75.0465, label: 'Mayfair' }
// One sample spot per neighborhood, so changing the area moves you on the map and changes every distance.
const HOMES = {
  Mayfair: HOME,
  Tacony: { lat: 40.0262, lng: -75.0392, label: 'Tacony' }, Holmesburg: { lat: 40.0421, lng: -75.0318, label: 'Holmesburg' },
  Rhawnhurst: { lat: 40.0437, lng: -75.0528, label: 'Rhawnhurst' }, Lawncrest: { lat: 40.0262, lng: -75.0592, label: 'Lawncrest' },
}
export const homeOf = hood => HOMES[hood] || HOME
// Straight-line miles between two { lat, lng } points.
export function milesBetween(a, b) {
  const R = 3958.8, rad = x => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
// Distance from your spot to each place, rounded to 0.1 mi. ONE source for every "0.4 mi" on screen.
export const MILES = {}
let at = null
// Called by the store on every render: refills MILES in place when the neighborhood changes (a no-op otherwise).
export function setHood(hood, here = null) {
  const h = here || homeOf(hood); if (h === at) return
  at = h; RESTAURANTS.forEach(r => { MILES[r.id] = Math.max(0.1, Math.round(milesBetween(h, r) * 10) / 10) })
}
/** The spot every distance counts from right now (your real location if you shared it, else the neighborhood). */
export const spotNow = () => at || HOME
setHood('Mayfair')

export const CUISINES = [
  { id: 'all', label: 'All', iid: null },
  { id: 'Pizza', label: 'Pizza', iid: 's2' }, { id: 'Burgers', label: 'Burgers', iid: 'g1' }, { id: 'Sushi', label: 'Sushi', iid: 'a2' },
  { id: 'Bowls', label: 'Bowls', iid: 't1' }, { id: 'American grill', label: 'Grill', iid: 'v1' }, { id: 'Coffee', label: 'Coffee', iid: 'b1' }, { id: 'Cocktails', label: 'Cocktails', iid: 'r1' }, { id: 'Barber', label: 'Barber', iid: 'f1' },
]
// Every dish as a flat list for search.
export const ALL_DISHES = RESTAURANTS.flatMap(r => r.menu.map(it => ({ ...it, placeId: r.id })))
export const placeName = id => byId[id]?.name || ''
