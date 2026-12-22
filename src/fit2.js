// fit2.js — how a name breaks into lines at one size, without measuring the page.
import { ems } from './fit'
/** -> { lines: [widths in em], width: the px they need }. A label around it can then be as wide as the words. */
export function breakName(name, size, width) {
  const words = String(name || '').trim().split(/\s+/), wrap = room => { const l = []; for (const w of words) { const x = l.length ? l[l.length - 1] + 0.23 + ems(w) : 0; if (l.length && x <= room) l[l.length - 1] = x; else l.push(ems(w)) } return l }
  const max = width / size, n = wrap(max).length; let room = max; while (room > 0.6 && wrap(room - 0.05).length === n && Math.max(...words.map(ems)) <= room - 0.05) room -= 0.05
  const lines = wrap(room); return { lines, width: Math.ceil(Math.max(...lines) * size) + 3 }
}
