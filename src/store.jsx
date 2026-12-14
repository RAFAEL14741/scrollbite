import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { FEED, byId, item } from './data'
import { dietOk, priceLines } from './meta'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

const VERSION = 5
const KEY = 'scrollbite-v5'
const OLD_KEYS = ['scrollbite-v1', 'scrollbite-v2', 'scrollbite-v3', 'scrollbite-v4']
const INIT = { v: VERSION, liked: {}, saved: {}, picks: {}, savedPlaces: {}, follows: {}, added: {}, comments: {}, ordered: {}, posts: [], hood: 'All', cat: 'food', onboarded: false, diet: [], cart: [], ratings: {}, orders: [], gift: false, saving: 0, coachSeen: false, notif: false, name: '' }

const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})
const arr = x => (Array.isArray(x) ? x : [])
const keepPlaces = o => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => byId[k]))
// Read saved state and drop anything that no longer exists (old place / dish ids, bad shapes).
function load() {
  try {
    OLD_KEYS.forEach(k => localStorage.removeItem(k))
    const raw = JSON.parse(localStorage.getItem(KEY))
    if (!raw || raw.v !== VERSION) return INIT
    const s = { ...INIT, ...raw }
    return {
      ...s,
      diet: arr(s.diet).filter(d => typeof d === 'string'),
      hood: typeof s.hood === 'string' ? s.hood : 'All',
      cart: arr(s.cart).filter(c => c && item(c.placeId, c.itemId) && c.qty > 0),
      picks: Object.fromEntries(Object.entries(keepPlaces(s.picks)).map(([p, ids]) => [p, arr(ids).filter(i => item(p, i))])),
      posts: arr(s.posts).filter(p => p && item(p.placeId, p.itemId)).map(p => ({ ...p, video: null, lost: true })),
      orders: arr(s.orders).filter(o => o && byId[o.placeId]),
      ratings: keepPlaces(s.ratings), savedPlaces: keepPlaces(s.savedPlaces), ordered: keepPlaces(s.ordered),
      liked: obj(s.liked), saved: obj(s.saved), follows: obj(s.follows), added: obj(s.added), comments: obj(s.comments),
      saving: Number(s.saving) || 0, name: typeof s.name === 'string' ? s.name : '',
    }
  } catch { return INIT }
}

export function Provider({ children }) {
  const [s, setS] = useState(load)
  const [toast, setToast] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [tab, setTab] = useState('feed')
  const [rest, setRest] = useState(null)
  const [swipe, setSwipe] = useState(false)
  const tref = useRef()

  // Uploaded clips are blob: URLs that die on reload, so they are never written to storage.
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, posts: s.posts.map(p => ({ ...p, video: null })) })) } catch { /* storage full or blocked */ } }, [s])

  const say = m => { setToast({ m, k: Date.now() }); clearTimeout(tref.current); tref.current = setTimeout(() => setToast(null), 2000) }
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
  // lines: [{ id, name, price, qty }]. source 'cart' clears that place's cart; 'picks' leaves the cart alone.
  // Either way, picks that were just ordered are cleared.
  const completeOrder = (placeId, lines, source) => setS(o => {
    const { off, total } = priceLines(placeId, lines, o), ids = new Set(lines.map(l => l.id))
    return {
      ...o,
      ordered: { ...o.ordered, [placeId]: true }, saving: o.saving + off,
      cart: source === 'cart' ? o.cart.filter(c => c.placeId !== placeId) : o.cart,
      picks: { ...o.picks, [placeId]: (o.picks[placeId] || []).filter(i => !ids.has(i)) },
      orders: [{ id: Date.now(), placeId, items: lines.map(l => `${l.qty > 1 ? l.qty + '× ' : ''}${l.name}`), total, off }, ...o.orders],
    }
  })
  const removePost = id => setS(o => { const p = o.posts.find(x => x.id === id); if (p?.video) URL.revokeObjectURL(p.video); return { ...o, posts: o.posts.filter(x => x.id !== id) } })
  const openRestaurant = id => { setRest(id); setSwipe(false); setSheet(null) }
  const go = t => { setTab(t); setRest(null); setSwipe(false); setSheet(null) }
  const reset = () => { s.posts.forEach(p => p.video && URL.revokeObjectURL(p.video)); setS(INIT); setSheet(null); setRest(null); setSwipe(false) }

  return <Ctx.Provider value={{ s, set, dishesFor, cartCount, addToCart, addMany, completeOrder, removePost, toggle, say, toast, sheet, setSheet, tab, go, rest, setRest, swipe, setSwipe, feed, feedAll, openRestaurant, reset }}>{children}</Ctx.Provider>
}
