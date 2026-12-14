import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { FEED, byId } from './data'
import { dietOk, DEALS } from './meta'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const KEY = 'scrollbite-v4'
const INIT = { liked: {}, saved: {}, picks: {}, savedPlaces: {}, follows: {}, added: {}, comments: {}, ordered: {}, posts: [], hood: 'All', cat: 'food', onboarded: false, diet: [], cart: [], ratings: {}, orders: [], gift: false, saving: 0, coachSeen: false }
const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s ? { ...INIT, ...s, posts: (s.posts || []).map(p => ({ ...p, video: null })) } : INIT } catch { return INIT } }

export function Provider({ children }) {
  const [s, setS] = useState(load)
  const [toast, setToast] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [tab, setTab] = useState('feed')
  const [rest, setRest] = useState(null)
  const [swipe, setSwipe] = useState(false)
  const tref = useRef()

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, posts: s.posts.map(p => ({ ...p, video: null })) })) } catch {} }, [s])

  const say = m => { setToast(m); clearTimeout(tref.current); tref.current = setTimeout(() => setToast(null), 2000) }
  const set = (k, v) => setS(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const toggle = (k, id) => set(k, o => ({ ...o, [id]: !o[id] }))
  const feedAll = [...s.posts, ...FEED]
  const dishesFor = f => { const r = byId[f.placeId]; const ok = r.menu.filter(i => dietOk(i.id, s.diet)); const first = ok.find(i => i.id === f.itemId); return first ? [first, ...ok.filter(i => i !== first)] : ok }
  const feed = feedAll.filter(f => byId[f.placeId].category === s.cat && dishesFor(f).length > 0).sort((a, b) => (s.hood === 'All' ? 0 : (byId[b.placeId].hood === s.hood) - (byId[a.placeId].hood === s.hood)))
  const cartCount = s.cart.reduce((a, c) => a + c.qty, 0)
  const addToCart = (placeId, it) => { setS(o => { const i = o.cart.findIndex(c => c.placeId === placeId && c.itemId === it.id); const cart = i >= 0 ? o.cart.map((c, k) => k === i ? { ...c, qty: c.qty + 1 } : c) : [...o.cart, { placeId, itemId: it.id, qty: 1 }]; return { ...o, cart } }); say(`${it.name} added to cart`) }
  // Batched plate -> cart: ensures every dish is in the cart (qty >= 1). Idempotent, so a second press never doubles qty.
  const addMany = (placeId, items) => {
    const uniq = [...new Map(items.map(it => [it.id, it])).values()]
    const fresh = uniq.filter(it => !s.cart.some(c => c.placeId === placeId && c.itemId === it.id)).length
    setS(o => { const have = new Set(o.cart.filter(c => c.placeId === placeId).map(c => c.itemId)); return { ...o, cart: [...o.cart, ...uniq.filter(it => !have.has(it.id)).map(it => ({ placeId, itemId: it.id, qty: 1 }))] } })
    say(fresh ? `${fresh} dish${fresh > 1 ? 'es' : ''} added to cart` : 'Already in your cart')
  }
  const completeOrder = (placeId, lines) => { // lines: [{name, price, qty}]
    const sub = lines.reduce((a, l) => a + l.price * l.qty, 0), d = DEALS[placeId], off = d ? Math.min(d.off, sub) : 0
    setS(o => ({ ...o, ordered: { ...o.ordered, [placeId]: true }, saving: o.saving + off, cart: o.cart.filter(c => c.placeId !== placeId), orders: [{ id: Date.now(), placeId, items: lines.map(l => `${l.qty > 1 ? l.qty + '× ' : ''}${l.name}`), total: sub - off, off }, ...o.orders] }))
  }
  const openRestaurant = id => { setRest(id); setSwipe(false); setSheet(null) }
  const go = t => { setTab(t); setRest(null); setSwipe(false); setSheet(null) }
  const reset = () => { setS(INIT); setSheet(null); setRest(null); setSwipe(false) }

  return <Ctx.Provider value={{ s, set, dishesFor, cartCount, addToCart, addMany, completeOrder, toggle, say, toast, sheet, setSheet, tab, go, rest, setRest, swipe, setSwipe, feed, feedAll, openRestaurant, reset }}>{children}</Ctx.Provider>
}
