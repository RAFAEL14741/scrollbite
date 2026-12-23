// fit.js — makes a name as big as its space allows, without measuring the page. We know how wide every capital of Anton is.
import { useSyncExternalStore } from 'react'

const W = {}, SIDE = {} // hundredths of the font size: width, and the empty space before the letter
'49 48 47 49 41 40 48 50 23 47 47 40 75 50 49 47 49 48 46 40 47 47 71 48 45 41'.split(' ').forEach((n, i) => { W[String.fromCharCode(65 + i)] = +n })
'1.5 3.8 3.1 3.8 3.8 3.8 3.1 3.8 3 1.9 3.8 3.8 3.8 3.8 3.1 3.8 2.6 3.8 2.1 1 2.8 1.1 1.3 1.3 .5 1.6'.split(' ').forEach((n, i) => { SIDE[String.fromCharCode(65 + i)] = +n })
Object.assign(W, { ' ': 23, '!': 23, '&': 52, "'": 21, '\u2019': 24, '.': 23, ',': 24, '-': 31, '?': 49, 1: 33 })
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
/** Width of a text in Anton capitals, in ems. */
export const ems = s => [...plain(String(s))].reduce((n, c) => n + (W[c] ?? 49), 0) / 100
/** How far to pull a line left (in em) so its first letter stands exactly on the margin. */
export const hang = s => -(SIDE[plain(String(s))[0]] ?? 2) / 100
const rows = (words, room) => { let n = 1, at = 0; for (const w of words) { const x = ems(w); if (at && at + 0.23 + x > room) { n++; at = x } else at += (at ? 0.23 : 0) + x } return n }
/** Font size in px for a name in `width` px: at most `max`, on at most `lines` lines, never under 30. At 30 a third line is fine. */
export function fitName(name, width, max, lines = 2) {
  const words = String(name || '').trim().split(/\s+/), long = Math.max(...words.map(ems), 0.1)
  for (let s = max; s > 30; s--) { const room = (width - 2) / s; if (long <= room && rows(words, room) <= lines) return s }
  return Math.min(max, 30)
}
// The width of the phone column, followed when the phone turns.
const read = () => (typeof innerWidth === 'number' ? Math.min(innerWidth, 480) : 390)
// Kept between turns of the phone: reading innerWidth makes the browser lay the whole page out, and every name on every screen asks for it.
let wide = read(); const frame = () => wide
if (typeof addEventListener === 'function') addEventListener('resize', () => { wide = read() })
const sub = f => { addEventListener('resize', f); return () => removeEventListener('resize', f) }
export const useFrame = () => useSyncExternalStore(sub, frame, () => 390)
