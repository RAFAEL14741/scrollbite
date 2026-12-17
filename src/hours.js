// Opening hours (sample data) and price level per place. Hours are [open, close] in decimal 24h time;
// a close past 24 means after midnight (26 = 2am). All times are Philadelphia time (America/New_York).
export const HOURS = { slice: [11, 23], griddle: [11, 22], sushilane: [12, 21.5], bowls: [8, 18], grill: [12, 22], brew: [7, 18], rowhome: [16, 26], barber: [9, 19] }
export const PRICE = { slice: 1, griddle: 1, sushilane: 2, bowls: 1, grill: 3, brew: 1, rowhome: 2, barber: 2 }
export const priceTag = id => '$'.repeat(PRICE[id] || 1)

// "Now" in minutes after midnight, New York time. `#now=14:00` in the URL overrides it (for demos and tests).
export function nowMins() {
  const m = /now=(\d{1,2}):(\d{2})/.exec(typeof location !== 'undefined' ? location.hash : '')
  if (m) return (+m[1] % 24) * 60 + Math.min(59, +m[2])
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date())
    const g = t => +(p.find(x => x.type === t)?.value || 0)
    return (g('hour') % 24) * 60 + g('minute')
  } catch { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
}

export const clock = h => {
  const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60)
  if (hh === 0 && !mm) return 'midnight'
  const ap = hh < 12 ? 'am' : 'pm', h12 = hh % 12 || 12
  return mm ? `${h12}:${String(mm).padStart(2, '0')}${ap}` : `${h12}${ap}`
}
export const hoursText = id => { const [o, c] = HOURS[id]; return `${clock(o)} – ${clock(c)}` }

// { open, label, opens } for a place at `now` (minutes). Handles places that close after midnight.
export function openState(id, now) {
  const h = HOURS[id]; if (!h) return { open: true, label: '' }
  const O = h[0] * 60, C = h[1] * 60
  const late = now + 1440 < C // still open from yesterday (e.g. 1am at a bar that closes at 2am)
  if ((now >= O && now < C) || late) {
    const left = late ? C - now - 1440 : C - now
    return { open: true, soon: left <= 45, label: left <= 45 ? `Closes soon · ${clock(h[1])}` : `Open until ${clock(h[1])}` }
  }
  return { open: false, opens: clock(h[0]), label: `Closed, opens ${clock(h[0])}` }
}
// "Open until 11pm" / "Open" (short) / "Closed · opens 11am". Used by <OpenStatus>.
export const openText = (st, short) => st.open ? (short ? 'Open' : st.label) : (short ? 'Closed' : `Closed · opens ${st.opens}`)
