// What the order screens call. It only picks who answers: the stand-in on this phone, or the server once the demo shop is on test Stripe.
// Everything is async and answers { ok: true, ... } or { ok: false, say }. Nothing here throws, and a failing server never falls back to the stand-in.
import { PAY_BY } from './demo-shop.js'
import * as standin from './standin.js'

const who = async () => (PAY_BY === 'stripe' ? import('./server.js') : standin)
const run = name => async (...args) => { try { return await (await who())[name](...args) } catch { return { ok: false, say: 'That did not work. Try again.' } } }

export const shopInfo = run('shopInfo') // (key) -> { shop } , shop: null = takes no orders
export const place = run('place') // ({ key, lines: [{ dish, n, note }], pickup, name, token }) -> { id, pay, total } , pay = where to go next: a path in the app, or an https address
export const order = run('order') // (id) -> { order } , as the customer sees it
export const myOrders = run('myOrders') // (key) -> { orders } , this customer's own that wait, are made or are ready, newest first
export const cancel = run('cancel') // (id) -> { order }
export const shopOrders = run('shopOrders') // (key) -> { orders } , as the shop sees them, newest first
export const act = run('act') // (id, 'accept' | 'decline' | 'ready' | 'pickup' | 'refund', { code, why }) -> { order }
/** fn() runs when something changed, in any tab: ask again then. Takes the shop's key or an order's id. -> stop */
export function watch(what, fn) {
  let stop = null, over = false
  who().then(w => { if (!over) stop = w.watch(what, fn) }).catch(() => {})
  return () => { over = true; stop?.() }
}
