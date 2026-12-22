// hours.js — opening hours from OpenStreetMap ("Mo-Fr 11:00-22:00; Sa 12:00-23:00"), Philadelphia time.
// Rule: if we do not fully understand the text, we know nothing and the app says nothing. A wrong "Open" sends
// someone to a locked door, so unknown is always the safer answer.
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const SIT = 20 // minutes you need there before closing for the trip to be worth it

// "Mo-Fr,Su" -> [0,1,2,3,4,6], or null when it is something else (months, weeks, sunrise...).
function days(txt) {
  const out = []
  for (const part of txt.split(',')) {
    const m = /^(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?$/.exec(part.trim()); if (!m) return null
    let i = DAYS.indexOf(m[1]); const end = m[2] ? DAYS.indexOf(m[2]) : i
    for (let n = 0; n < 7; n++) { out.push(i); if (i === end) break; i = (i + 1) % 7 }
  }
  return out
}
// "11:00-14:00,17:00-22:00" -> [[660,840],[1020,1320]] (a close after midnight goes past 1440), or null.
function times(txt) {
  const out = []
  for (const part of txt.split(',')) {
    const m = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(part.trim()); if (!m) return null
    const a = +m[1] * 60 + +m[2]; let b = +m[3] * 60 + +m[4]
    if (a >= 1440 || b > 2880 || +m[2] > 59 || +m[4] > 59) return null
    if (b <= a) b += 1440
    out.push([a, b])
  }
  return out
}
const cache = new Map()
/** -> [7 lists of [open, close] minutes, Monday first] or null when unknown. */
export function parseHours(raw) {
  if (!raw || typeof raw !== 'string') return null
  if (cache.has(raw)) return cache.get(raw)
  const out = read(raw.trim()); cache.set(raw, out); return out
}
function read(raw) {
  if (/^(24\/7|00:00-24:00|Mo-Su 00:00-24:00)$/.test(raw)) return DAYS.map(() => [[0, 1440]])
  // A comma between two full rules means "also": "Mo-Fr 11:00-22:00, Sa 12:00-23:00".
  const rules = raw.replace(/(\d{2}|off|closed)\s*,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)\b)/g, '$1;+').split(';').map(x => x.trim()).filter(Boolean)
  const week = DAYS.map(() => null)
  for (let r of rules) {
    const add = r.startsWith('+'); if (add) r = r.slice(1).trim()
    if (/^PH\b/.test(r)) { if (/^PH\s+(off|closed|[\d:,\s-]+)$/.test(r)) continue; return null } // holidays: see openState
    const m = /^([A-Z][A-Za-z,\s-]*?)\s+(\d.*|off|closed)$/.exec(r)
    const ds = m ? days(m[1].replace(/\s/g, '').replace(/,PH$|^PH,/, '')) : /^\d/.test(r) ? [0, 1, 2, 3, 4, 5, 6] : null
    if (!ds) return null
    const t = m ? m[2] : r, ts = /^(off|closed)$/.test(t) ? [] : times(t)
    if (!ts) return null
    ds.forEach(d => { week[d] = add && week[d] ? [...week[d], ...ts] : ts })
  }
  return week.some(Boolean) ? week.map(x => x || []) : null
}

// Now in Philadelphia: { day: 0..6 (Monday first), mins, holiday }. `#now=18:30` in the URL overrides the clock (tests).
export function nowPhl() {
  const d = new Date(), out = { day: (d.getDay() + 6) % 7, mins: d.getHours() * 60 + d.getMinutes(), holiday: false }
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]))
    out.day = DAYS.indexOf(p.weekday.slice(0, 2)); out.mins = (+p.hour % 24) * 60 + +p.minute
    const md = `${p.month}/${p.day}`
    out.holiday = ['1/1', '7/4', '12/24', '12/25', '12/31'].includes(md) || (+p.month === 11 && out.day === 3 && +p.day >= 22 && +p.day <= 28)
  } catch { /* device time */ }
  const m = /now=(\d{1,2}):(\d{2})/.exec(typeof location !== 'undefined' ? location.hash : '')
  if (m) { out.mins = (+m[1] % 24) * 60 + +m[2]; out.holiday = false }
  return out
}
export const clock = mins => {
  const all = ((Math.round(mins) % 1440) + 1440) % 1440, hh = Math.floor(all / 60), mm = all % 60
  if (!all) return 'midnight'
  return `${hh % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''}${hh < 12 ? 'am' : 'pm'}`
}
const DAY_NAME = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const PHL = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
/** "8:10pm" in Philadelphia for a moment in ms. */
export const clockAt = ms => { const [h, m] = PHL.format(ms).split(':').map(Number); return clock((h % 24) * 60 + m) }
export const SHUT = 3 * 36e5 // how long "it was closed when I got there" counts
/** { known:false } or { known:true, open, left (minutes until it closes), since (minutes it has been open), label }.
 *  On big holidays posted hours are often wrong: { known:false, holiday:true }, say "Holiday, call first".
 *  place.shut = when somebody stood at a closed door (db/truth.js). That beats the posted hours for 3 hours, or until the next opening on the sign: { ..., open:false, told:true }. */
export function openState(place, now) {
  const st = posted(place, now), ago = place?.shut ? Date.now() - place.shut : -1
  return ago >= 0 && ago < SHUT && !(st.open && st.since < ago / 6e4) ? { known: true, open: false, left: 0, told: true, label: `Someone found it closed at ${clockAt(place.shut)}` } : st
}
function posted(place, now) {
  if (now.holiday) return { known: false, holiday: true }
  const week = parseHours(place?.hours); if (!week) return { known: false }
  const spans = []
  for (let o = -1; o < 8; o++) week[(now.day + o + 7) % 7].forEach(([a, b]) => spans.push([a + o * 1440, b + o * 1440]))
  spans.sort((x, y) => x[0] - y[0])
  const joined = []; spans.forEach(s => { const l = joined[joined.length - 1]; if (l && s[0] <= l[1]) l[1] = Math.max(l[1], s[1]); else joined.push([...s]) })
  const cur = joined.find(([a, b]) => now.mins >= a && now.mins < b)
  if (cur) {
    const left = cur[1] - now.mins
    return { known: true, open: true, left, since: now.mins - cur[0], label: left > 1440 ? 'Open now' : left <= 45 ? `Closes soon, ${clock(cur[1])}` : `Open until ${clock(cur[1])}` }
  }
  const next = joined.find(([a]) => a > now.mins); if (!next) return { known: true, open: false, left: 0, label: 'Closed' }
  const inDays = Math.floor(next[0] / 1440)
  return { known: true, open: false, left: 0, label: `Closed, opens ${clock(next[0])}${inDays === 0 ? '' : inDays === 1 ? ' tomorrow' : ` ${DAY_NAME[(now.day + inDays) % 7]}`}` }
}
/** If you leave now: { ok, text }. ok is false when it is closed or too tight. */
export function arrival(place, now, mins) {
  const st = openState(place, now)
  if (st.known && !st.open) return { ok: false, text: st.label }
  if (st.known && st.left < mins + SIT) return { ok: false, text: `Closes at ${clock(now.mins + st.left)}, too tight to make it` }
  return { ok: true, at: clock(now.mins + mins), text: `There by ${clock(now.mins + mins)}` }
}
/** 'open' | 'unknown' | 'closed'. With mins (the way there), open but too tight to make it counts as closed. */
export const openKind = (place, now, mins = 0) => { const st = openState(place, now); return !st.known ? 'unknown' : st.open && (!mins || st.left >= mins + SIT) ? 'open' : 'closed' }
/** For sorting: 0 open, 1 unknown, 2 open but too tight, 3 closed. */
export const openRank = (place, now, mins = 0) => { const k = openKind(place, now, mins); return k === 'open' ? 0 : k === 'unknown' ? 1 : openState(place, now).open ? 2 : 3 }
/** Rows for the place page: [["Mon to Fri", "11am to 10pm"], ...] or null. */
export function weekRows(place) {
  const w = parseHours(place?.hours); if (!w) return null
  const txt = d => (w[d].length ? w[d].map(([a, b]) => (b - a >= 1440 ? 'All day' : `${clock(a)} to ${clock(b)}`)).join(', ') : 'Closed'), out = []
  for (let d = 0; d < 7; d++) { const t = txt(d), l = out[out.length - 1]; if (l && l.t === t) l.b = d; else out.push({ a: d, b: d, t }) }
  const s = d => DAY_NAME[d].slice(0, 3)
  return out.map(x => [x.a === 0 && x.b === 6 ? 'Every day' : x.a === x.b ? DAY_NAME[x.a] : `${s(x.a)} to ${s(x.b)}`, x.t])
}
