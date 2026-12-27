// words.js — small rules /sell shares: days, hours, what each step needs, and the server's reasons in plain words.
import { KINDS, needs, PAPERS } from '../db/sellers.js'

const PHL = 'America/New_York'
/** Today in Philadelphia, n days from now: '2026-12-27'. */
export const day = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: PHL })
/** '2027-03-01' -> 'Mar 1, 2027' */
export const nice = d => (d ? new Date(d.slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '')
export const clock = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
/** "8:00 PM", "8:00 PM tomorrow", "8:00 PM on Mar 3" */
export const when = t => { const d = new Date(t).toLocaleDateString('en-CA'), now = new Date(), at = n => new Date(+now + n * 864e5).toLocaleDateString('en-CA'); return d === at(0) ? clock(t) : d === at(1) ? `${clock(t)} tomorrow` : `${clock(t)} on ${new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` }
export const kindOf = id => KINDS.find(k => k.id === id)
export const hasPaper = (s, kind) => !!s?.papers?.some(p => p.kind === kind)

export const STEPS = [
  { id: 'who', title: 'What do you run?', label: 'You and your food', fields: ['kind', 'name', 'food', 'area'] },
  { id: 'license', title: 'Your license', label: 'Food license', fields: ['legal_name', 'license_no', 'license_until'], paper: 'license' },
  { id: 'inspection', title: 'Last inspection', label: 'Health inspection', fields: ['inspected_on'], paper: 'inspection' },
  { id: 'kitchen', title: 'Your kitchen', label: 'Your kitchen', fields: ['kitchen_name', 'kitchen_phone'], paper: 'kitchen' },
  { id: 'insurance', title: 'Your insurance', label: 'Insurance', fields: ['insured_until'], paper: 'insurance' },
  { id: 'contact', title: 'Last things', label: 'Phone and allergens', fields: ['phone', 'instagram', 'allergens'] },
  { id: 'send', title: 'Look it over', fields: [] },
]
/** The steps this kind of seller walks: the kitchen one only for a rented kitchen. */
export const stepsFor = kind => STEPS.filter(s => s.id !== 'kitchen' || needs(PAPERS.find(p => p.id === 'kitchen'), kind))

const digits = v => String(v || '').replace(/\D/g, '')
// The server takes no phone numbers or web addresses in the words people read.
const LINK = /(https?:|www\.|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4})/i
const CHECK = {
  kind: v => !kindOf(v) && 'Pick the one that fits best.',
  name: v => (String(v || '').trim().length < 2 ? 'Type the name people know you by.' : LINK.test(v) ? 'Just the name, no phone number or web address.' : /(scrollbite|official|support)/i.test(v) && 'Leave out words like official, support or ScrollBite.'),
  food: v => (String(v || '').trim().length < 2 ? 'A few words: tacos, jerk chicken, cakes.' : LINK.test(v) && 'Just the food, no phone number or web address.'),
  area: v => !String(v || '').trim() && 'Pick where you usually are.',
  instagram: v => !!String(v || '').trim() && !/^@?[A-Za-z0-9._]+$/.test(String(v).trim()) && 'Just your name on Instagram, like @yourname.',
  legal_name: v => String(v || '').trim().length < 2 && 'Type the name exactly as the license shows it.',
  license_no: v => String(v || '').trim().length < 2 && 'Type the number on the license.',
  license_until: v => (!v ? 'Pick the date on the license.' : v < day() && 'That date has passed. We need a license that is good today.'),
  inspected_on: v => (!v ? 'Pick the date of the inspection.' : v > day() && 'That date is not here yet.'),
  insured_until: v => (!v ? 'Pick the date your insurance ends.' : v < day() && 'That date has passed. We need insurance that is good today.'),
  kitchen_name: v => String(v || '').trim().length < 2 && 'Type the name of the kitchen.',
  kitchen_phone: v => digits(v).length < 10 && 'A 10 digit number, so we can call them.',
  phone: v => digits(v).length < 10 && 'A 10 digit number.',
  allergens: v => String(v || '').trim().length < 2 && 'Say what is in your food: nuts, milk, wheat. Or write none.',
}
/** What is wrong in this step, { field: words }. Empty = fine. */
export function wrong(step, f, s) {
  const out = {}
  step.fields.forEach(k => { const w = CHECK[k]?.(f[k]); if (w) out[k] = w })
  if (step.paper && !hasPaper(s, step.paper)) out.paper = 'Add a photo or PDF of it.'
  return out
}
/** Rafael writes one plain line. Its words say where to open the form; 'send' (everything) when they say nothing. */
export const stepInNote = note => [['kitchen', /kitchen|letter/i], ['insurance', /insur/i], ['inspection', /inspect/i], ['license', /licen[sc]|permit/i], ['contact', /allerg|phone|instagram/i], ['who', /\bname\b|food you|what you sell/i]].find(x => x[1].test(note || ''))?.[0] || 'send'
/** The step that asks for a field or a paper the server says is missing. */
export const stepOf = k => STEPS.find(s => s.fields.includes(k) || s.paper === k)

export const SAY = {
  network: 'No connection. Nothing was saved. Try again.', signin: 'You are signed out. Sign in and try again.', off: 'This is not open yet.',
  adult: 'Sellers have to be 18 or older.', birthday: 'Tell us your birthday first.', locked: 'This cannot be changed right now.', slow: 'Too many tries. Give it a minute.',
}
export const say = r => SAY[r?.reason] || 'That did not go through. Try again.'
