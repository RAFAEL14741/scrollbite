import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { FEED, byId, item } from './data'
import { dietOk, priceLines } from './meta'
import { nowMins } from './hours'
import { ratingStats } from './reviews'
import { buzz } from './fx'

const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)

// v6 adds: reviews, helpful, recent searches, and orders that keep their lines (for Reorder) + a timestamp.
const VERSION = 6
const KEY = 'scrollbite-v6'
const PREV_KEY = 'scrollbite-v5' // migrated once, then removed
const OLD_KEYS = ['scrollbite-v1', 'scrollbite-v2', 'scrollbite-v3', 'scrollbite-v4']
const INIT = { v: VERSION, liked: {}, saved: {}, picks: {}, savedPlaces: {}, follows: {}, added: {}, comments: {}, ordered: {}, posts: [], hood: 'All', cat: 'food', onboarded: false, diet: [], cart: [], ratings: {}, orders: [], gift: false, saving: 0, coachSeen: false, notif: false, name: '', reviews: {}, helpful: {}, recent: [] }

const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})
const arr = x => (Array.isArray(x) ? x : [])
const str = (x, max = 500) => (typeof x === 'string' ? x.slice(0, max) : '')
const keepPlaces = o => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => byId[k]))

// Old (v5) orders stored item names like "2× Margherita". Turn them back into dish lines so Reorder works.
function orderLines(o) {
  if (Array.isArray(o.lines)) return o.lines.filter(l => l && item(o.placeId, l.id) && l.qty > 0).map(l => ({ id: l.id, qty: Math.min(20, Math.floor(l.qty)), price: Number(l.price) || item(o.placeId, l.id).price }))
  return arr(o.items).map(t => {
    const m = /^(\d+)× (.*)$/.exec(t), qty = m ? +m[1] : 1, name = m ? m[2] : t
    const it = byId[o.placeId].menu.find(i => i.name === name)
    return it && { id: it.id, qty, price: it.price }
  }).filter(Boolean)
}
const cleanReview = r => r && r.stars >= 1 && r.stars <= 5 && typeof r.text === 'string'
  ? { id: str(r.id, 40) || String(Date.now()), stars: Math.round(r.stars), text: str(r.text), ts: Number(r.ts) || Date.now(), ordered: !!r.ordered, photo: typeof r.photo === 'string' && r.photo.startsWith('data:image/') ? r.photo : null }
  : null

// Read saved state and drop anything that no longer exists (old place / dish ids, bad shapes).
function load() {
  try {
    OLD_KEYS.forEach(k => localStorage.removeItem(k))
    let raw = JSON.parse(localStorage.getItem(KEY))
    if (!raw) { const prev = JSON.parse(localStorage.getItem(PREV_KEY)); if (prev && prev.v === 5) raw = { ...prev, v: VERSION } }
    localStorage.removeItem(PREV_KEY)
    if (!raw || raw.v !== VERSION) return INIT
    const s = { ...INIT, ...raw }
    return {
      ...s,
      diet: arr(s.diet).filter(d => typeof d === 'string'),
      hood: typeof s.hood === 'string' ? s.hood : 'All',
      cart: arr(s.cart).filter(c => c && item(c.placeId, c.itemId) && c.qty > 0),
      picks: Object.fromEntries(Object.entries(keepPlaces(s.picks)).map(([p, ids]) => [p, arr(ids).filter(i => item(p, i))])),
      posts: arr(s.posts).filter(p => p && item(p.placeId, p.itemId)).map(p => ({ ...p, video: null, lost: true })),
      orders: arr(s.orders).filter(o => o && byId[o.placeId]).map(o => { const lines = orderLines(o); return { id: Number(o.id) || Date.now(), ts: Number(o.ts) || Number(o.id) || Date.now(), placeId: o.placeId, lines, items: arr(o.items).map(t => str(t, 80)), total: Number(o.total) || 0, off: Number(o.off) || 0 } }),
      reviews: Object.fromEntries(Object.entries(keepPlaces(s.reviews)).map(([p, l]) => [p, arr(l).map(cleanReview).filter(Boolean)])),
      helpful: obj(s.helpful), recent: arr(s.recent).filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 40)),
      ratings: keepPlaces(s.ratings), savedPlaces: keepPlaces(s.savedPlaces), ordered: keepPlaces(s.ordered),
      liked: obj(s.liked), saved: obj(s.saved), follows: obj(s.follows), added: obj(s.added), comments: obj(s.comments),
      saving: Number(s.saving) || 0, name: str(s.name, 30), notif: !!s.notif,
    }
  } catch { return INIT }
}

// Deterministic shuffle so a refresh reorders the feed but the first load is always the curated order.
function shuffled(list, seed) {
  if (!seed) return list
  const a = [...list]; let x = seed * 9301 + 49297
  for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

export function Provider({ children }) {
  const [s, setS] = useState(load)
  const [toast, setToast] = useState(null)
  const [sheet, setSheet] = useState(null)
  const [tab, setTab] = useState('feed')
  const [rest, setRest] = useState(null)
  const [swipe, setSwipe] = useState(false)
  const [seed, setSeed] = useState(0)
  const [now, setNow] = useState(nowMins)
  const tref = useRef()

  // Uploaded clips are blob: URLs that die on reload, so they are never written to storage.
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, posts: s.posts.map(p => ({ ...p, video: null })) })) } catch { /* storage full or blocked */ } }, [s])
  // Open/closed labels follow the clock (and the #now=HH:MM override).
  useEffect(() => {
    const tick = () => setNow(nowMins()), t = setInterval(tick, 30000)
    window.addEventListener('hashchange', tick)
    return () => { clearInterval(t); window.removeEventListener('hashchange', tick) }
  }, [])

  // undo: optional function that puts things back. Toasts with Undo stay up longer.
  const say = (m, undo) => { setToast({ m, k: Date.now(), undo }); clearTimeout(tref.current); tref.current = setTimeout(() => setToast(null), undo ? 4500 : 2000) }
  const set = (k, v) => setS(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const toggle = (k, id) => set(k, o => ({ ...o, [id]: !o[id] }))
  // Remove something and offer Undo: restores just that key to what it was.
  const removeWithUndo = (k, next, msg) => { const prev = s[k]; set(k, next); buzz(6); say(msg, () => { set(k, prev); setToast(null) }) }
  const rating = id => ratingStats(id, s.reviews[id]).avg
  const feedAll = [...s.posts, ...FEED]
  const dishesFor = f => { const r = byId[f.placeId]; const ok = r.menu.filter(i => dietOk(i.id, s.diet)); const first = ok.find(i => i.id === f.itemId); return first ? [first, ...ok.filter(i => i !== first)] : ok }
  const base = feedAll.filter(f => byId[f.placeId].category === s.cat && dishesFor(f).length > 0).sort((a, b) => (s.hood === 'All' ? 0 : (byId[b.placeId].hood === s.hood) - (byId[a.placeId].hood === s.hood)))
  const feed = shuffled(base, seed)
  // Pull-to-refresh: new order, and never the same first card twice in a row when there is a choice.
  const refresh = () => setSeed(x => { let n = x + 1; const first = feed[0]?.id; while (n < x + 20 && base.length > 1 && shuffled(base, n)[0]?.id === first) n++; return n })
  const cartCount = s.cart.reduce((a, c) => a + c.qty, 0)
  const addToCart = (placeId, it) => { setS(o => { const i = o.cart.findIndex(c => c.placeId === placeId && c.itemId === it.id); const cart = i >= 0 ? o.cart.map((c, k) => k === i ? { ...c, qty: c.qty + 1 } : c) : [...o.cart, { placeId, itemId: it.id, qty: 1 }]; return { ...o, cart } }); buzz(10); say(`${it.name} added to cart`) }
  // Batched plate -> cart: ensures every dish is in the cart (qty >= 1). Idempotent, so a second press never doubles qty.
  const addMany = (placeId, items) => {
    const uniq = [...new Map(items.map(it => [it.id, it])).values()]
    const fresh = uniq.filter(it => !s.cart.some(c => c.placeId === placeId && c.itemId === it.id)).length
    setS(o => { const have = new Set(o.cart.filter(c => c.placeId === placeId).map(c => c.itemId)); return { ...o, cart: [...o.cart, ...uniq.filter(it => !have.has(it.id)).map(it => ({ placeId, itemId: it.id, qty: 1 }))] } })
    buzz([10, 40, 14]); say(fresh ? `${fresh} dish${fresh > 1 ? 'es' : ''} added to cart` : 'Already in your cart')
  }
  // Reorder: put an old order's dishes back in the cart at the same quantities (on top of what is there).
  const reorder = o => {
    const lines = o.lines.filter(l => item(o.placeId, l.id)); if (!lines.length) { say('Those dishes are no longer on the menu'); return }
    setS(st => { let cart = [...st.cart]; lines.forEach(l => { const i = cart.findIndex(c => c.placeId === o.placeId && c.itemId === l.id); cart = i >= 0 ? cart.map((c, k) => k === i ? { ...c, qty: c.qty + l.qty } : c) : [...cart, { placeId: o.placeId, itemId: l.id, qty: l.qty }] }); return { ...st, cart } })
    const n = lines.reduce((a, l) => a + l.qty, 0); buzz([10, 40, 14]); say(`${n} item${n > 1 ? 's' : ''} back in your cart`)
  }
  // lines: [{ id, name, price, qty }]. source 'cart' clears that place's cart; 'picks' leaves the cart alone.
  // Either way, picks that were just ordered are cleared.
  const completeOrder = (placeId, lines, source) => setS(o => {
    const { off, total } = priceLines(placeId, lines, o), ids = new Set(lines.map(l => l.id)), t = Date.now()
    return {
      ...o,
      ordered: { ...o.ordered, [placeId]: true }, saving: o.saving + off,
      cart: source === 'cart' ? o.cart.filter(c => c.placeId !== placeId) : o.cart,
      picks: { ...o.picks, [placeId]: (o.picks[placeId] || []).filter(i => !ids.has(i)) },
      orders: [{ id: t, ts: t, placeId, lines: lines.map(l => ({ id: l.id, qty: l.qty || 1, price: l.price })), items: lines.map(l => `${l.qty > 1 ? l.qty + '× ' : ''}${l.name}`), total, off }, ...o.orders],
    }
  })
  const removePost = id => setS(o => { const p = o.posts.find(x => x.id === id); if (p?.video) URL.revokeObjectURL(p.video); return { ...o, posts: o.posts.filter(x => x.id !== id) } })
  const openRestaurant = id => { setRest(id); setSwipe(false); setSheet(null) }
  const go = t => { setTab(t); setRest(null); setSwipe(false); setSheet(null) }
  const reset = () => { s.posts.forEach(p => p.video && URL.revokeObjectURL(p.video)); setS(INIT); setSheet(null); setRest(null); setSwipe(false); setSeed(0) }

  return <Ctx.Provider value={{ s, set, dishesFor, cartCount, addToCart, addMany, reorder, completeOrder, removePost, removeWithUndo, toggle, say, toast, setToast, sheet, setSheet, tab, go, rest, setRest, swipe, setSwipe, feed, feedAll, refresh, seed, now, rating, openRestaurant, reset }}>{children}</Ctx.Provider>
}
