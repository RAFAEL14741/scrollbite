// The same answers from the server: the edge function "orders" (test Stripe). Loaded only when PAY_BY is 'stripe'.
// It sends what was tapped and nothing about money: prices, tax and fee are the server's business.
import * as db from '../db.js'
import { SHOP } from './demo-shop.js'

async function ask(action, body) {
  let r, j
  try { r = await db.fn('orders', { action, ...body }); j = await r.json() } catch (e) { return { ok: false, say: db.why(e, 'That did not work. Try again.') } }
  if (r.ok && j?.ok) return j
  return { ok: false, say: typeof j?.say === 'string' ? j.say : r.status === 401 ? 'Sign in first.' : 'That did not work. Try again.' }
}
// The pictures are files of this app: the server only knows the dish.
export async function shopInfo(key) {
  const r = await ask('shopInfo', { key })
  if (r.ok && r.shop) r.shop.dishes = r.shop.dishes.map(d => { const own = SHOP.dishes.find(x => x.id === d.id); return { ...d, photo: d.photo || own?.photo || null, cut: d.cut || own?.cut, section: d.section || own?.section } })
  return r
}
export const place = ({ key, lines, pickup, name, token }) => ask('place', { key, lines: lines.map(({ dish, n, note }) => ({ dish, n, note })), pickup, name, token })
export const order = id => ask('order', { id })
export const myOrders = key => ask('myOrders', { key })
export const cancel = id => ask('cancel', { id })
export const shopOrders = key => ask('shopOrders', { key })
export const act = (id, what, { code, why } = {}) => ask('act', { id, what, code, why })

// No live line to the server: ask every 5 seconds while somebody looks.
const EVERY = 5000
export function watch(what, fn) {
  let over = false, last = null, t = 0
  const look = async () => {
    clearTimeout(t)
    if (over) return
    if (!document.hidden) {
      const r = await (/^[a-z0-9-]{30,}$/.test(what) ? order(what) : shopOrders(what))
      if (over) return
      if (r.ok) { const now = JSON.stringify(r.order || r.orders); if (last !== null && now !== last) fn(); last = now }
    }
    clearTimeout(t); t = setTimeout(look, EVERY)
  }
  document.addEventListener('visibilitychange', look); look()
  return () => { over = true; clearTimeout(t); document.removeEventListener('visibilitychange', look) }
}
