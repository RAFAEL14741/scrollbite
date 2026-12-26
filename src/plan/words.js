// words.js — how a plan talks: the time in words, the message your friends get, the times you can choose, a calendar file. Everything in
// Philadelphia time, from a moment in ms. No server, no screen: test/people.test.mjs runs it.
import { clock } from '../hours.js'
const PARTS = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], HOUR = 36e5
/** A moment as { day: 0..6 Monday first, name: 'Friday', mins, date: days since 1970, holiday }. Fits openState() in hours.js. */
export function phl(ms) {
  const p = Object.fromEntries(PARTS.formatToParts(ms).map(x => [x.type, x.value])), day = DAYS.indexOf(p.weekday), md = `${p.month}/${p.day}`
  return { day, name: p.weekday, mins: (+p.hour % 24) * 60 + +p.minute, date: Date.UTC(+p.year, +p.month - 1, +p.day) / 864e5, holiday: ['1/1', '7/4', '12/24', '12/25', '12/31'].includes(md) || (+p.month === 11 && day === 3 && +p.day >= 22 && +p.day <= 28) }
}
const soon = (at, now) => at - now < 25 * 6e4
/** 'now' | 'tonight' | 'today' | 'tomorrow' | 'Friday'. After midnight it is still tonight until 5. */
export function dayOf(at, now = Date.now()) {
  if (soon(at, now)) return 'now'
  const a = phl(at), n = phl(now), late = x => (x.mins < 300 ? x.date - 1 : x.date), d = late(a) - late(n)
  return d <= 0 ? (a.mins >= 1020 || a.mins < 300 ? 'tonight' : 'today') : d === 1 ? 'tomorrow' : a.name
}
/** "7pm", "7:30pm" */
const say = mins => (mins === 720 ? 'noon' : clock(mins))
export const timeOf = at => say(phl(at).mins)
/** The time the way you type it to a friend: 7 for 7pm, 7:30, but 1pm, 9am, midnight. */
export const typed = at => { const { mins } = phl(at), t = say(mins); return mins >= 1020 && mins <= 1350 ? t.replace('pm', '') : t }
const up = t => t.charAt(0).toUpperCase() + t.slice(1)
/** "Tonight at 7pm", "Friday at 7pm", "Right now" */
export const whenLine = (at, now = Date.now()) => { const d = dayOf(at, now); return d === 'now' ? 'Right now' : `${up(d)} at ${timeOf(at)}` }
/** "tonight at 7pm" inside a sentence. */
export const whenIn = (at, now = Date.now()) => { const d = dayOf(at, now); return d === 'now' ? 'now' : `${d === 'tonight' || d === 'today' || d === 'tomorrow' ? d : 'on ' + d} at ${timeOf(at)}` }
/** What goes out with the link. One place asks, more places vote. It has to sound like a person. */
export function friendText({ names, at, now = Date.now() }) {
  const d = dayOf(at, now), t = typed(at), one = names.length === 1 && names[0]
  if (one) return d === 'now' ? `${one} right now? You in?` : /^(tonight|today|tomorrow)$/.test(d) ? `${one} ${d} at ${t}? You in?` : `${one} on ${d} at ${t}? You in?`
  return d === 'now' ? 'I\u2019m hungry. Where are we eating? Vote:' : /^(tonight|today|tomorrow)$/.test(d) ? `Food ${d} at ${t}? Vote:` : `${d} ${t}? Vote:`
}
/** When? [{ id, label, at }] real moments only: now, the next full hours at least an hour away and dinner at 7 (nothing after 10pm), tomorrow at 7. The first full hour is the usual answer, after 9pm it is now. */
export function whenChips(now = Date.now()) {
  const p = phl(now), out = [{ id: 'now', label: 'Now', at: now }], at = mins => now + (mins - p.mins) * 6e4 - (now % 6e4)
  const hours = []; for (let h = Math.max(7, Math.ceil((p.mins + 60) / 60)); h <= 22; h++) hours.push(h)
  const dinner = hours.indexOf(19) > 2 ? [...hours.slice(0, 2), 19] : hours.slice(0, 3); dinner.forEach(h => out.push({ id: String(h), label: say(h * 60), at: at(h * 60) }))
  out.push({ id: 'tomorrow', label: 'Tomorrow, 7pm', at: at(1440 + 1140) })
  return { chips: out, first: p.mins >= 1260 || p.mins < 300 ? 'now' : out[1].id }
}
/** The latest you can plan: 7 days, minus a little. */
export const LAST = 7 * 24 * HOUR - 10 * 6e4
const p2 = n => String(n).padStart(2, '0')
/** For <input type="datetime-local">, in the phone's own time. */
export const localInput = ms => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}` }
/** "Kayla", "Kayla and Dev", "Kayla, Dev and 3 more" */
export const list = (names, max = 4) => (names.length <= 1 ? names[0] || '' : names.length <= max ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : `${names.slice(0, max - 1).join(', ')} and ${names.length - max + 1} more`)
/** The line about who eats. names = everybody who is in, with you as "You". yours = you asked. */
export const whoIn = (names, yours) => (!names.length ? 'Nobody is in yet.' : names.length > 1 ? `${list(names)} are in.` : names[0] !== 'You' ? `${names[0]} is in.` : yours ? 'Nobody else yet.' : 'You are in.')
/** A calendar file for dinner, as an address you can put on a link. */
export function calendar({ name, street, at, url }) {
  const z = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''), e = t => String(t || '').replace(/([\\;,])/g, '\\$1')
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ScrollBite//EN', 'BEGIN:VEVENT', `UID:${at}-${name.length}@scrollbite`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(at)}`, `DTEND:${z(at + 90 * 6e4)}`, `SUMMARY:${e(name)}`, `LOCATION:${e([name, street].filter(Boolean).join(', '))}`, `URL:${url}`, 'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', `DESCRIPTION:${e(name)}`, 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'))
}
/** The places of a plan the way the server counts: most votes, then the closer one. -> [{ o, pos, n }] */
export const byVotes = p => { const n = o => p.votes.filter(v => v.answer === 'vote' && v.picks.includes(o.place_id)).length; return p.options.map((o, pos) => ({ o, pos, n: n(o) })).sort((a, b) => b.n - a.n || a.o.meters - b.o.meters || a.pos - b.pos) }
/** The first name: "Ana" of "Ana Maria". */
export const first = n => String(n || '').trim().split(/\s+/)[0]
