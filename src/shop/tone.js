// tone.js — the colour a shop wears (same rule as Hero.jsx), without the shop's own file: guests on /ask need it too.
import { TONES, cutOf } from '../cuts'
const nameOf = t => Object.keys(TONES).find(k => TONES[k] === t) || 'orange'
export const shopTone = (place, page) => (TONES[page?.tone] ? page.tone : nameOf(cutOf(place).tone))
