// The stand-in for the server and for Stripe: orders of the demo shop, kept on this phone. No money moves here, ever.
// Every change goes through change(): one tab at a time, read again inside the lock, so two taps or two tabs can never both win.
import { ANSWER_MIN } from './config.js'
import { MAX_N, MAX_NOTE, MAX_OPEN, next, totals, feeOf, slots, readyBy, code as newCode } from './rules.js'
import { SHOP, PAY_BY } from './demo-shop.js'

const K = 'sb-orders', MIN = 6e4
const UNPAID_MIN = 30 // a payment page left open this long is given up, like Stripe's own
const SLOW_MIN = 5 // choosing and typing takes a moment: a time that was on the list 5 minutes ago can still be ordered, and paid 5 minutes after that
const TRIES = 5, LOCK_MIN = 15, KEEP = 60, MAX_LINES = 30
const COMING = ['waiting', 'accepted', 'ready']
const USED = ['accepted', 'ready', 'done'] // these use up "first order"; declined, expired, canceled and refunded do not
const GONE = ['declined', 'expired', 'canceled', 'refunded']
const no = say => ({ ok: false, say })
const LOST = "We can't find that order."

// ---- the storage. Full or blocked: this tab goes on from memory, and the higher rev of an order wins.
let mem = [], stuck = false
const good = o => o && typeof o.id === 'string' && Array.isArray(o.lines)
function read() {
  let disk
  try { const l = JSON.parse(localStorage.getItem(K) || '[]'); disk = Array.isArray(l) ? l.filter(good) : [] } catch (e) { disk = e instanceof SyntaxError ? [] : null }
  if (!disk) return structuredClone(mem)
  if (!stuck) return disk
  const by = new Map(disk.map(o => [o.id, o]))
  for (const o of mem) if (!(by.get(o.id)?.rev >= o.rev)) by.set(o.id, structuredClone(o))
  return [...by.values()].sort((a, b) => a.madeAt - b.madeAt)
}
// Oldest first out: closed ones, then picked up ones, but one picked up order stays, else the next order would count as the first again.
function trim(list, keep) {
  const out = [...list]
  while (out.length > keep) {
    let i = out.findIndex(o => GONE.includes(o.state))
    if (i < 0 && out.filter(o => o.state === 'done').length > 1) i = out.findIndex(o => o.state === 'done')
    if (i < 0) break
    out.splice(i, 1)
  }
  return out
}
function write(list) {
  for (const keep of [KEEP, 10, 1]) { const l = trim(list, keep); try { localStorage.setItem(K, JSON.stringify(l)); mem = structuredClone(l); stuck = false; return } catch { /* full: try with fewer old ones */ } }
  mem = structuredClone(trim(list, KEEP)); stuck = true
}
/** Sign out: the orders are not for the next person on this phone. */
export function forget() { mem = []; stuck = false; try { localStorage.removeItem(K) } catch { /* blocked */ } queueMicrotask(tell) }

// ---- one door
const ears = new Set()
const tell = () => ears.forEach(f => f())
const move = (o, act) => { const to = next(o.state, act); if (!to) return false; o.state = to; o.rev++; return true }
/** What time does by itself. */
function age(list, now) {
  for (const o of list) {
    if (o.state === 'waiting' && now >= o.answerBy) move(o, 'expire')
    else if (o.state === 'unpaid' && now >= o.madeAt + UNPAID_MIN * MIN) move(o, 'cancel')
  }
}
const revs = l => l.map(o => o.id + o.rev).join()
async function change(fn) {
  let done = false, out
  const job = () => {
    done = true
    const list = read(), was = revs(list), now = Date.now()
    age(list, now); out = fn(list, now)
    if (revs(list) !== was) { write(list); queueMicrotask(tell) }
  }
  try { await globalThis.navigator.locks.request(K, job) } catch (e) { if (done) throw e; job() } // no locks here (old phone, blocked storage): the job itself never waits, so one tab is still safe
  return out
}
const find = (list, id) => list.find(o => o.id === id)

// ---- who sees what: a list of what goes out, never the whole order
const pick = (o, keys) => structuredClone(Object.fromEntries(keys.map(k => [k, o[k]])))
const BOTH = ['id', 'key', 'shopName', 'lines', 'food', 'tax', 'total', 'pickup', 'name', 'state', 'madeAt', 'answerBy', 'why', 'test']
const forCustomer = o => ({ ...pick(o, BOTH), readyBy: o.readyBy ?? null, code: ['waiting', ...USED].includes(o.state) ? o.code : null })
const forShop = o => ({ ...pick(o, [...BOTH, 'fee', 'first']), acceptedAt: o.acceptedAt ?? null })
const fresh = (list, o) => { if (o.state !== 'waiting') return o; const first = isFirst(list, o); return { ...o, first, fee: feeOf(o.food, first) } } // before the yes the shop reads the fee as it is now: another order may have been refunded since

// ---- the shop
const shopOf = key => (key === SHOP.key ? SHOP : null)
const line = (x, max) => (typeof x === 'string' ? x : '').replace(/\s+/g, ' ').trim().slice(0, max) // one line of plain text
export async function shopInfo(key) {
  const s = shopOf(key)
  return { ok: true, shop: s && { ...structuredClone(s), open: slots(Date.now(), s).length > 0 } }
}

// ---- the customer. Everybody on this phone is one customer here, so "first order" means the first one on this phone.
const isFirst = (list, o) => !list.some(x => x.id !== o.id && x.key === o.key && USED.includes(x.state))
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')
const nextStep = o => ({ ok: true, id: o.id, pay: `/order/${o.key}${o.state === 'unpaid' ? '/pay' : ''}/${o.id}`, total: o.total })

export async function place(want) {
  const { key, lines, pickup, token } = want || {}, shop = shopOf(key), name = line(want?.name, 40)
  if (!shop) return no('This place does not take orders.')
  if (typeof token !== 'string' || !token || token.length > 100) return no('That did not work. Try again.')
  if (!Array.isArray(lines) || !lines.length) return no('Pick a dish first.')
  if (lines.length > MAX_LINES) return no('That is too much for one order.')
  const own = []
  for (const l of lines) {
    const d = shop.dishes.find(x => x.id === l?.dish), note = (typeof l?.note === 'string' ? l.note : '').trim()
    if (!d) return no('A dish is not on the menu anymore. Take it off to go on.')
    if (d.off) return no(`${d.name} just sold out. Take it off to go on.`)
    if (!Number.isInteger(l.n) || l.n < 1 || l.n > MAX_N) return no(`Pick 1 to ${MAX_N} of ${d.name}.`)
    if (note.length > MAX_NOTE) return no(`Keep the note under ${MAX_NOTE} letters.`)
    own.push({ dish: d.id, name: d.name, n: l.n, cents: d.cents, note: line(note, MAX_NOTE) }) // name and price are the shop's, whatever came in
  }
  if (!name) return no('Add a name for the pickup.')
  const same = JSON.stringify([own.map(l => [l.dish, l.n, l.note]), pickup, name])
  return change((list, now) => {
    const old = list.find(o => o.token === token && !['canceled', 'declined', 'expired'].includes(o.state))
    if (old && old.same === same) return nextStep(old)
    if (old && old.state !== 'unpaid') return no('That order is already paid. Start a new one.')
    const times = slots(now, shop)
    if (!times.length) return no('The shop is closed now.')
    if (!times.includes(pickup) && !slots(now - SLOW_MIN * MIN, shop).includes(pickup)) return no('That time has passed. Pick a new time.')
    const open = list.filter(o => o !== old && o.key === key && ['unpaid', 'waiting'].includes(o.state))
    if (open.length >= MAX_OPEN) return no(open.filter(o => o.state === 'waiting').length >= MAX_OPEN ? `${MAX_OPEN} of your orders wait for an answer. Try again after that.` : 'You have too many orders that are not paid. Try again in half an hour.')
    if (old) move(old, 'cancel') // went back from the payment page and changed the order: the unpaid one makes room
    const o = { id: newId(), rev: 1, token, same, key, shopName: shop.name, lines: own, ...totals(own, shop.taxBps), pickup, code: newCode(), name, state: 'unpaid', madeAt: now, answerBy: null, why: '', test: true, paidAt: null, acceptedAt: null, readyBy: null, late: false, tries: 0, lockedUntil: 0 }
    o.first = isFirst(list, o); o.fee = feeOf(o.food, o.first) // for now; settled for good when the shop accepts
    list.push(o)
    return nextStep(o)
  })
}
export const order = id => change(list => { const o = find(list, id); return o ? { ok: true, order: forCustomer(o) } : no(LOST) })
/** The way back to the code: what is under way at this shop, newest first. */
export const myOrders = key => change(list => ({ ok: true, orders: list.filter(o => o.key === key && COMING.includes(o.state)).sort((a, b) => b.madeAt - a.madeAt).slice(0, 10).map(forCustomer) }))
export const cancel = id => change(list => {
  const o = find(list, id)
  if (!o) return no(LOST)
  if (o.state === 'canceled' || move(o, 'cancel')) return { ok: true, order: forCustomer(o) }
  return no(USED.includes(o.state) ? 'The shop already accepted. Ask them to change it.' : o.state === 'refunded' ? 'This order was refunded.' : 'This order is already closed. You were not charged.')
})

/** The buttons of the test payment page, and nothing else, may call this. works = the card holds. -> { order } */
export const pay = (id, works) => change((list, now) => {
  const o = find(list, id), shop = o && shopOf(o.key)
  if (!o || !shop || PAY_BY !== 'standin') return no(LOST)
  if (USED.includes(o.state) || o.state === 'waiting') return { ok: true, order: forCustomer(o) } // tapped twice
  if (o.state !== 'unpaid') return no('This order is closed. You were not charged.')
  if (!works) return no('The card was declined. You were not charged.')
  move(o, 'paid'); o.paidAt = now; o.answerBy = now + ANSWER_MIN * MIN
  if (o.pickup < now + (shop.prepMin - 2 * SLOW_MIN) * MIN) { // too long on the payment page: let go of the card at once, the shop never hears of it
    move(o, 'decline'); o.late = true; o.why = 'The pickup time had passed.'
    return no('That time has passed. You were not charged. Pick a new time.')
  }
  return { ok: true, order: forCustomer(o) }
})

// ---- the shop's side
export const shopOrders = key => change(list => (shopOf(key) ? { ok: true, orders: list.filter(o => o.key === key && o.paidAt && !o.late).sort((a, b) => b.paidAt - a.paidAt).map(o => forShop(fresh(list, o))) } : no('This place does not take orders.')))

const ACTS = { accept: 'accepted', decline: 'declined', ready: 'ready', pickup: 'done', refund: 'refunded' }
const CLOSED = { canceled: 'The customer canceled this order. Nobody was charged.', expired: `No answer in ${ANSWER_MIN} minutes, so the order closed. Nobody was charged.`, declined: 'You declined this order. Nobody was charged.', refunded: 'This order was refunded.' }
const NOT_YET = { accept: 'You already accepted this order.', decline: 'You already accepted this order. Refund it instead.', ready: 'Accept the order first.', pickup: 'Mark it ready first.', refund: 'Nothing was charged yet. Decline it instead.' }
export const act = (id, what, { code, why } = {}) => change((list, now) => {
  const o = find(list, id)
  if (!o || !o.paidAt || o.late || !shopOf(o.key)) return no(LOST)
  if (!Object.hasOwn(ACTS, what)) return no('That did not work. Try again.')
  if (o.state === ACTS[what]) return { ok: true, order: forShop(o) } // tapped twice: done once
  if (!next(o.state, what)) return no(CLOSED[o.state] || (o.state === 'done' ? 'This order was picked up.' : NOT_YET[what]))
  if (what === 'pickup') {
    if (now < o.lockedUntil) return no(`Too many wrong codes. Try again in ${Math.ceil((o.lockedUntil - now) / MIN)} min.`)
    const said = String(code ?? '').trim()
    if (!/^\d{4}$/.test(said)) return no('Type the 4 numbers the customer tells you.')
    if (said !== o.code) {
      o.rev++
      if (++o.tries >= TRIES) { o.tries = 0; o.lockedUntil = now + LOCK_MIN * MIN; return no(`Wrong code. Try again in ${LOCK_MIN} min.`) }
      return no(`Wrong code. ${TRIES - o.tries} ${TRIES - o.tries === 1 ? 'try' : 'tries'} left.`)
    }
  }
  if (what === 'accept') { o.first = isFirst(list, o); o.fee = feeOf(o.food, o.first); o.acceptedAt = now; o.readyBy = readyBy(now, o.pickup, shopOf(o.key).prepMin) }
  if (what === 'decline' || what === 'refund') o.why = line(why, MAX_NOTE)
  move(o, what)
  return { ok: true, order: forShop(o) }
})

/** fn() when an order of this shop, or this one order, changed: here, in another tab, or because 15 minutes went by. -> stop */
export function watch(what, fn) {
  const mine = () => read().filter(o => o.id === what || o.key === what)
  let last = revs(mine()), t = 0, over = false
  const look = () => {
    clearTimeout(t); if (over) return
    const l = mine(), now = revs(l), at = Math.min(...l.map(o => (o.state === 'waiting' ? o.answerBy : o.state === 'unpaid' ? o.madeAt + UNPAID_MIN * MIN : Infinity)))
    if (Number.isFinite(at)) t = setTimeout(() => change(() => {}).then(look, look), Math.max(250, at - Date.now()))
    if (now !== last) { last = now; fn() }
  }
  const other = e => { if (e.key === K || e.key === null) look() }, seen = () => { if (!document.hidden) look() }
  ears.add(look); globalThis.addEventListener?.('storage', other); globalThis.document?.addEventListener('visibilitychange', seen); look()
  return () => { over = true; clearTimeout(t); ears.delete(look); globalThis.removeEventListener?.('storage', other); globalThis.document?.removeEventListener('visibilitychange', seen) }
}
