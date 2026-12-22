// crave.js — "what are you craving?": food to look at before anyone has filmed near you, always tied to real places.
// The clips are stock (Pexels) and the cut-outs too (Unsplash). They are always labelled as examples and never shown as a place's own.
import { cut, cutOf, toneFor, TONES } from './cuts'
import { FOODS } from './pick'
const v = import.meta.glob('./parked/videos/{g1,s1,a1,v1,b1,t1}.{mp4,jpg}', { eager: true, query: '?url', import: 'default' })
const clip = id => ({ video: v[`./parked/videos/${id}.mp4`], poster: v[`./parked/videos/${id}.jpg`] })
const C = (id, title, many, re, vid, food, short) => ({ id, title, many, re, tone: toneFor(food), cut: food, short: short || title, ...clip(vid) })
export const CRAVES = [
  C('burger', 'Burger', 'Burgers', /burger|five guys|shake shack|wendy|mcdonald|smash|diner/i, 'g1', 'burger_2'),
  C('pizza', 'Pizza', 'Pizza', /pizz/i, 's1', 'pizza_marg'),
  C('sushi', 'Sushi', 'Sushi', /sushi|japan|hibachi|ramen|sashimi|\bpoke\b/i, 'a1', 'sushi'),
  C('steak', 'Steak', 'Steaks and grills', /steak|grill|\bbbq\b|barbe[cq]ue|chophouse/i, 'v1', 'st'),
  C('coffee', 'Coffee', 'Coffee', /coffee|caf[eé]|espresso|dunkin|starbucks/i, 'b1', 'c2'),
  C('bowl', 'Something fresh', 'Bowls and smoothies', /a[cç]a[ií]|bowls?\b|smoothie|juice|salad/i, 't1', 'bowl', 'Fresh'),
]
/** The other foods of Pick, without a clip: tiles on Discover only. */
export const MORE = FOODS.filter(f => !['pizza', 'burger', 'sushi', 'steak', 'coffee', 'fresh'].includes(f.id)).map(f => ({ id: f.id, title: f.many, many: f.many, re: f.re, best: f.best, tone: toneFor(f.cut), cut: f.cut, short: f.big, search: f.id === 'halal' ? 'gyro' : f.id === 'sweet' ? 'donut' : f.big }))
export const craveOf = id => CRAVES.find(c => c.id === id) || MORE.find(c => c.id === id) || null
export const fits = (c, p) => c.re.test(p.name) || c.re.test(p.cuisine || '')
/** What people want first depends on the clock: coffee in the morning, dinner at night. */
export const craveOrder = mins => { const first = mins >= 300 && mins < 660 ? ['coffee', 'bowl'] : []; return [...CRAVES].sort((a, b) => first.includes(b.id) - first.includes(a.id)) }
/** The food a place is about, for its colour: always the same one as on its tile. */
export const foodOf = p => { const { id } = cutOf(p); return foodById(/^(p2|pizza_whole)$/.test(id) ? 'pizza' : CRAVES.find(c => c.cut === id)?.id || id) }
/** Back from an id kept in the store: a craving, or any other cut-out. */
export const foodById = id => craveOf(id) || (id && cut(id) ? { id, cut: id, tone: toneFor(id) } : null)
/** The colour a tab wears when no food is picked. */
export const PAGE = { friends: { tone: TONES.salmon }, you: { tone: TONES.butter }, saved: { tone: TONES.butter } }
/** Colour of a food as CSS variables. Over video the text colour stays put (text = false), only fills change. */
export const tone = (c, text = true) => { const [a, on, t, o] = c?.tone || TONES.orange; return { '--color-gold': a, '--color-on-gold': on, '--color-circle': o, ...(text && { '--color-accent': t }) } }
/** Every food as a tile, the ones people want at this hour first. */
export const craveAll = mins => { const now = c => { const f = FOODS.find(x => x.id === (c.id === 'bowl' ? 'fresh' : c.id)); return f && !f.best.some(([a, b]) => (mins >= a && mins < b) || (mins + 1440 >= a && mins + 1440 < b)) ? 1 : 0 }; return [...craveOrder(mins), ...MORE].map((c, i) => [c, i, now(c)]).sort((a, b) => a[2] - b[2] || a[1] - b[1]).map(x => x[0]) }
