import { TONES, cutOf } from '../cuts'
const nameOf = t => Object.keys(TONES).find(k => TONES[k] === t) || 'orange'
/** The colour a shop wears: the one they picked, else the one of its food. */
export const shopTone = (place, page) => (TONES[page?.tone] ? page.tone : nameOf(cutOf(place).tone))
