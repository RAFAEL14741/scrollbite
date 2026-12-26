// The order rules: states, money, pickup times, code. Pure, no screen, no network. Money is always whole cents.
import { FEE_BPS } from './config.js'

export const MAX_N = 20, MAX_NOTE = 140
export const MAX_OPEN = 3 // orders of one customer at one shop that are not paid or not answered yet, counted together
export const STATES = ['unpaid', 'waiting', 'accepted', 'ready', 'done', 'declined', 'expired', 'canceled', 'refunded']

const MOVES = {
  unpaid: { paid: 'waiting', cancel: 'canceled' },
  waiting: { accept: 'accepted', decline: 'declined', expire: 'expired', cancel: 'canceled' },
  accepted: { ready: 'ready', refund: 'refunded' },
  ready: { pickup: 'done', refund: 'refunded' },
  done: { refund: 'refunded' },
}
export const next = (state, act) => (Object.hasOwn(MOVES, state) && Object.hasOwn(MOVES[state], act) ? MOVES[state][act] : null)

const whole = (x, what, max = Number.MAX_SAFE_INTEGER) => { if (!Number.isSafeInteger(x) || x < 0 || x > max) throw new RangeError(`${what} must be a whole number from 0 to ${max}`); return x }
const share = (cents, bps) => Math.floor((cents * bps + 5000) / 10000) // half a cent goes up; whole numbers only, so no float slips

// Tax is rounded once, on the food sum, never line by line.
export function totals(lines, taxBps) {
  const food = lines.reduce((sum, l) => sum + whole(l.cents, 'cents') * whole(l.n, 'n', MAX_N), 0), tax = share(food, whole(taxBps, 'taxBps', 10000))
  return { food, tax, total: food + tax }
}
export const feeOf = (food, first, bps = FEE_BPS) => (first ? share(whole(food, 'food'), whole(bps, 'bps', 10000)) : 0)
export const money = cents => `${cents < 0 ? '-' : ''}$${Math.floor(Math.abs(cents) / 100)}.${String(Math.abs(cents) % 100).padStart(2, '0')}`

export function code() {
  const a = new Uint16Array(1)
  do crypto.getRandomValues(a); while (a[0] >= 60000) // 60000 splits evenly into 10000 codes
  return String(a[0] % 10000).padStart(4, '0')
}

// Shop hours are Philadelphia clock time, whatever the phone is set to.
const MIN = 6e4, DAY = 1440
const PHILLY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
const parts = ms => Object.fromEntries(PHILLY.formatToParts(ms).map(p => [p.type, Number(p.value)]))
const shift = ms => { const p = parts(ms); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000 }
const wall = (p, day, mins) => { const w = Date.UTC(p.year, p.month - 1, p.day + day, 0, mins); return w - shift(w - shift(w)) }
const mins = x => { const m = typeof x === 'string' && /^(\d{1,2}):(\d\d)$/.exec(x); return m ? m[1] * 60 + +m[2] : x }

// Said yes too late for the picked time: when the food is really there, to the next 5 minutes. null = it is on time.
export const readyBy = (now, pickup, prepMin) => (now + prepMin * MIN > pickup ? Math.ceil((now + prepMin * MIN) / (5 * MIN)) * 5 * MIN : null)

// Pickup times (ms) left in the opening the shop is in right now, closing time included. Closed now = none, because nobody is there to answer.
// opens and closes: minutes after midnight (660) or '11:00'. closes at or before opens runs past midnight; the same time twice is open all day.
export function slots(now, { opens, closes, prepMin, stepMin = 15 }) {
  const o = mins(opens), c = mins(closes), step = stepMin * MIN
  if (![now, o, c, prepMin].every(Number.isFinite) || !(step > 0) || prepMin < 0 || o < 0 || o > DAY || c < 0 || c > 2 * DAY) return []
  const p = parts(now), end = c <= o ? c + DAY : c
  let shut = end - o >= DAY ? now + DAY * MIN : 0
  for (const day of [-1, 0]) if (now >= wall(p, day, o) && now < wall(p, day, end)) shut = Math.max(shut, wall(p, day, end))
  const out = []
  for (let t = Math.ceil((now + prepMin * MIN) / step) * step; t <= shut; t += step) out.push(t)
  return out
}
