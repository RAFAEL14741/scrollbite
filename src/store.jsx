import { defaultSel, missingGroup, keyOf } from './options'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { feedSeed as FEED, byId, item, dietOk, priceLines, ratingStats, TOP, PEOPLE, person } from './api'
import { nowMins } from './hours'
import { buzz, vt, tick, success } from './fx'
import * as router from './router'

export const REACTIONS = ['🔥', '😋', '🤤', '💯']
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
// Stable handle that never changes, so it does not re-render its users: act.get() = the latest app value (read at render
// time), act.anyAction(...) = calls the latest version of that action. Hot components (feed cards) use this + React.memo.
const Act = createContext(null)
export const useAct = () => useContext(Act)

// v6 adds: reviews, helpful, recent searches, and orders that keep their lines (for Reorder) + a timestamp.
const VERSION = 6
const KEY = 'scrollbite-v6'
const PREV_KEY = 'scrollbite-v5' // migrated once, then removed
const OLD_KEYS = ['scrollbite-v1', 'scrollbite-v2', 'scrollbite-v3', 'scrollbite-v4']
const INIT = { v: VERSION, liked: {}, saved: {}, picks: {}, savedPlaces: {}, follows: {}, added: {}, comments: {}, ordered: {}, posts: [], hood: 'All', cat: 'food', onboarded: false, diet: [], cart: [], ratings: {}, orders: [], gift: false, saving: 0, coachSeen: false, notif: false, name: '', reviews: {}, helpful: {}, recent: [], friends: { maria: true, tony: true }, reqs: {}, read: {}, feedMode: 'foryou', reactions: {}, outbox: [], polls: [] }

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
      orders: arr(s.orders).filter(o => o && byId[o.placeId]).map(o => { const lines = orderLines(o); return { id: Number(o.id) || Date.now(), ts: Number(o.ts) || Number(o.id) || Date.now(), placeId: o.placeId, lines, items: arr(o.items).map(t => str(t, 80)), total: Number(o.total) || 0, off: Number(o.off) || 0, status: o.status === 'picked' ? 'picked' : 'sent', picked: Number(o.picked) || 0 } }),
      reviews: Object.fromEntries(Object.entries(keepPlaces(s.reviews)).map(([p, l]) => [p, arr(l).map(cleanReview).filter(Boolean)])),
      helpful: obj(s.helpful), recent: arr(s.recent).filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 40)),
      ratings: keepPlaces(s.ratings), savedPlaces: keepPlaces(s.savedPlaces), ordered: keepPlaces(s.ordered),
      friends: obj(s.friends), reqs: obj(s.reqs), read: obj(s.read), feedMode: s.feedMode === 'friends' ? 'friends' : 'foryou',
      liked: obj(s.liked), saved: obj(s.saved), follows: obj(s.follows), added: obj(s.added), comments: obj(s.comments),
      saving: Number(s.saving) || 0, name: str(s.name, 30), notif: !!s.notif,
      reactions: Object.fromEntries(Object.entries(obj(s.reactions)).filter(([, e]) => REACTIONS.includes(e))),
      outbox: arr(s.outbox).filter(o => o && person(o.to) && byId[o.placeId]).slice(0, 30).map(o => ({ id: str(o.id, 40), to: o.to, note: str(o.note, 20), placeId: o.placeId, itemId: item(o.placeId, o.itemId) ? o.itemId : null, ts: Number(o.ts) || Date.now() })),
      polls: arr(s.polls).filter(x => x && byId[x.placeId] && item(x.placeId, x.a) && item(x.placeId, x.b)).slice(0, 10).map(x => ({ id: str(x.id, 40), placeId: x.placeId, a: x.a, b: x.b, ts: Number(x.ts) || Date.now(), votes: obj(x.votes), ordered: !!x.ordered, hidden: !!x.hidden })),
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
  // Route lives in the URL (router.js). tab = the tab under any pushed page.
  const [route, setRoute] = useState(() => { const p = router.current(); return { path: p, tab: router.parse(p).tab || 'feed' } })
  const routeRef = useRef(route); routeRef.current = route
  const heroSrc = useRef(null), heroDish = useRef({})
  const R = router.parse(route.path)
  const tab = route.tab, rest = R.rest && byId[R.rest] ? R.rest : null, swipe = !!(rest && R.swipe), creating = !!R.create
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
  const friendPlaces = new Set(PEOPLE.filter(p => s.friends[p.id]).flatMap(p => [p.most.placeId, p.goTo.placeId, ...p.recent.map(x => x[0])]))
  const feedFriendsOnly = s.feedMode === 'friends'
  const feed = shuffled(feedFriendsOnly ? base.filter(f => friendPlaces.has(f.placeId)) : base, seed)
  // Pull-to-refresh: new order, and never the same first card twice in a row when there is a choice.
  const refresh = () => setSeed(x => { let n = x + 1; const first = feed[0]?.id; while (n < x + 20 && base.length > 1 && shuffled(base, n)[0]?.id === first) n++; return n })
  const cartCount = s.cart.reduce((a, c) => a + c.qty, 0)
  const addToCart = (placeId, it, extra, quiet) => {
    const sel = extra?.sel ?? defaultSel(it.id)
    // Quick "+" on a dish whose required choice has no default (steak temperature) opens the options sheet instead.
    if (!extra && missingGroup(it.id, sel)) { setSheet({ type: 'options', placeId, itemId: it.id }); return }
    const qty = extra?.qty || 1, note = extra?.note || '', key = keyOf(it.id, sel, note), line = { placeId, itemId: it.id, key, sel, note, qty }
    setS(o => {
      let cart = extra?.replaceKey ? o.cart.filter(c => !(c.placeId === placeId && (c.key || c.itemId) === extra.replaceKey)) : o.cart
      const i = cart.findIndex(c => c.placeId === placeId && (c.key || c.itemId) === key)
      cart = i >= 0 ? cart.map((c, k) => k === i ? { ...c, qty: c.qty + qty } : c) : [...cart, line]
      return { ...o, cart }
    })
    buzz(10); if (!quiet) say(`${it.name} added to cart`)
  }
  // Batched plate -> cart: ensures every dish is in the cart (qty >= 1). Idempotent, so a second press never doubles qty.
  const addMany = (placeId, items) => {
    const uniq = [...new Map(items.map(it => [it.id, it])).values()]
    const fresh = uniq.filter(it => !s.cart.some(c => c.placeId === placeId && c.itemId === it.id)).length
    setS(o => { const have = new Set(o.cart.filter(c => c.placeId === placeId).map(c => c.itemId)); return { ...o, cart: [...o.cart, ...uniq.filter(it => !have.has(it.id)).map(it => ({ placeId, itemId: it.id, qty: 1, sel: defaultSel(it.id), key: keyOf(it.id, defaultSel(it.id), '') }))] } })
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
      orders: [{ id: t, ts: t, status: 'sent', picked: 0, placeId, lines: lines.map(l => ({ id: l.id, qty: l.qty || 1, price: l.price })), items: lines.map(l => `${l.qty > 1 ? l.qty + '× ' : ''}${l.name}`), total, off }, ...o.orders],
    }
  })
  const removePost = id => setS(o => { const p = o.posts.find(x => x.id === id); if (p?.video) URL.revokeObjectURL(p.video); return { ...o, posts: o.posts.filter(x => x.id !== id) } })
  // ---- navigation (every route change is a view transition) ----
  const apply = p => setRoute(r => { const x = router.parse(p); return { path: p, tab: x.depth === 0 ? x.tab : r.tab } })
  const pageEl = p => document.querySelector(`[data-page="${p}"]`)
  const run = (p, type, dir, commit, hero) => {
    const from = router.parse(routeRef.current.path), to = router.parse(p)
    // Pop from a place back to the screen it came from: its hero photo morphs back into the card that opened it.
    if (!hero && type === 'pop' && from.rest && !from.swipe && !to.rest) {
      const src = heroSrc.current
      if (src?.isConnected && src.dataset.heroSrc === from.rest) hero = { name: `hero-${from.rest}`, from: document.querySelector(`[data-hero="${from.rest}"]`), to: src }
    }
    const leaving = type === 'pop' && from.depth > to.depth ? pageEl(routeRef.current.path) : null
    vt(() => { commit(); apply(p); setSheet(null) }, { type, dir, hero, leaving })
  }
  useEffect(() => router.listen((p, type, dir) => run(p, type, dir, () => {})), []) // eslint-disable-line react-hooks/exhaustive-deps
  const tabDir = t => Math.sign(router.TABS.indexOf(t) - router.TABS.indexOf(routeRef.current.tab))
  const go = t => {
    const cur = routeRef.current, p = '/' + t
    if (t === 'create') { run(p, 'push', 0, () => router.push(p)); return }
    if (cur.path === p) { setSheet(null); return }
    const dir = tabDir(t)
    if (router.parse(cur.path).depth > 0) { run(p, 'pop', 0, () => router.replace(p)); return }
    if (t === 'feed' && router.previous() === '/feed' && router.back('tab', dir)) return
    run(p, 'tab', dir, () => (cur.path === '/feed' ? router.push(p) : router.replace(p)))
  }
  // opts.dish = which dish photo leads the place page; opts.from = element that morphs into its hero.
  const openRestaurant = (id, opts = {}) => {
    const p = `/r/${id}`
    if (opts.dish) heroDish.current[id] = opts.dish
    else if (!opts.keepDish) delete heroDish.current[id]
    if (routeRef.current.path === p) { setSheet(null); return }
    const from = opts.from || null
    if (from) { from.dataset.heroSrc = id; heroSrc.current = from }
    run(p, 'push', 0, () => router.push(p), from ? { name: `hero-${id}`, from, to: () => document.querySelector(`[data-hero="${id}"]`) } : null)
  }
  // Back from a pushed page. With no history under it (deep link), go to its parent instead.
  const back = () => {
    const cur = routeRef.current.path, x = router.parse(cur)
    if (router.back('pop')) return
    const parent = x.swipe ? `/r/${x.rest}` : '/' + routeRef.current.tab
    run(parent, 'pop', 0, () => router.replace(parent))
  }
  const setRest = id => { if (id) openRestaurant(id); else back() }
  const [plateWith, setPlateWith] = useState(null)
  const setSwipe = (on, who, placeId) => { setPlateWith(on && who ? who : null); const pid = placeId || rest; if (on && pid) run(`/r/${pid}/swipe`, 'push', 0, () => router.push(`/r/${pid}/swipe`)); else if (!on) back() }
  const heroFor = id => heroDish.current[id] || TOP[id]
  const reset = () => { s.posts.forEach(p => p.video && URL.revokeObjectURL(p.video)); setS(INIT); setSheet(null); setSeed(0); router.replace('/feed'); setRoute({ path: '/feed', tab: 'feed' }) }
  // ---- activity / friends / order status ----
  const markRead = ids => set('read', o => { const n = { ...o }; ids.forEach(i => { n[i] = true }); return n })
  const markPicked = id => setS(o => ({ ...o, orders: o.orders.map(x => x.id === id ? { ...x, status: 'picked', picked: Date.now() } : x) }))
  const addFriend = id => set('friends', o => ({ ...o, [id]: true }))

  // ---- quick-add stepper: how many of a dish are in the bag (all option combos), and take one away ----
  const qtyOf = (placeId, itemId) => s.cart.reduce((a, c) => a + (c.placeId === placeId && c.itemId === itemId ? c.qty : 0), 0)
  const less = (placeId, it) => setS(o => {
    const lines = o.cart.filter(c => c.placeId === placeId && c.itemId === it.id); if (!lines.length) return o
    const dk = keyOf(it.id, defaultSel(it.id), ''), t = lines.find(c => (c.key || c.itemId) === dk) || lines[lines.length - 1]
    return { ...o, cart: o.cart.map(c => c === t ? { ...c, qty: c.qty - 1 } : c).filter(c => c.qty > 0) }
  })
  // ---- reactions on feed videos (yours is stored; friends' are simulated in Friends.jsx) ----
  const react = (fid, e) => set('reactions', o => ({ ...o, [fid]: o[fid] === e ? undefined : e }))
  // ---- send a dish to a friend. SIMULATED: goes to a local outbox and shows in Activity; real version = a message via Supabase ----
  const sendTo = (to, { placeId, itemId, note }) => {
    const p = person(to); if (!p || !byId[placeId]) return
    set('outbox', o => [{ id: 'o' + Date.now(), to, note: note || '', placeId, itemId: itemId || TOP[placeId], ts: Date.now() }, ...o].slice(0, 30))
    success(); say(`Sent to ${p.name}${note ? ' ' + note : ''}`)
  }
  // ---- friend polls. Friends' votes are SIMULATED (a timer per friend) until polls live in Supabase ----
  const newPoll = (placeId, a, b) => { const id = 'p' + Date.now(); setS(o => ({ ...o, polls: [{ id, placeId, a, b, ts: Date.now(), votes: {}, ordered: false, hidden: false }, ...o.polls].slice(0, 10) })); success(); say('Poll sent to your friends'); return id }
  const votePoll = (id, who, pick) => setS(o => ({ ...o, polls: o.polls.map(x => x.id === id ? { ...x, votes: { ...x.votes, [who]: pick } } : x) }))
  const patchPoll = (id, patch) => setS(o => ({ ...o, polls: o.polls.map(x => x.id === id ? { ...x, ...patch } : x) }))
  const pollTimers = useRef({})
  useEffect(() => {
    s.polls.forEach(x => {
      if (x.ordered || x.hidden) return
      PEOPLE.filter(p => s.friends[p.id]).slice(0, 3).forEach((p, k) => {
        const tk = x.id + p.id
        if (x.votes[p.id] || pollTimers.current[tk]) return
        // Deterministic pick per friend + poll, so a reload does not change their mind.
        let h = 0; for (const c of p.id + x.a + x.b) h = (h * 31 + c.charCodeAt(0)) >>> 0
        pollTimers.current[tk] = setTimeout(() => { votePoll(x.id, p.id, (h + k) % 3 === 0 ? 'b' : 'a'); tick() }, 1000 + ((h >> 3) % 9) * 220 + k * 350)
      })
    })
  }, [s.polls, s.friends]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => Object.values(pollTimers.current).forEach(clearTimeout), [])
  // ---- long-press peek (one at a time, app-wide) ----
  const [peek, setPeek] = useState(null)

  const value = { s, set, qtyOf, less, react, sendTo, newPoll, votePoll, patchPoll, peek, setPeek, dishesFor, cartCount, addToCart, addMany, reorder, completeOrder, removePost, removeWithUndo, toggle, say, toast, setToast, sheet, setSheet, tab, go, back, rest, setRest, swipe, setSwipe, plateWith, creating, heroFor, path: route.path, markRead, markPicked, addFriend, feed, feedAll, refresh, seed, now, rating, openRestaurant, reset }
  const latest = useRef(value); latest.current = value
  const act = useMemo(() => { const fns = {}; return new Proxy({}, { get: (_, k) => k === 'get' ? () => latest.current : (fns[k] ||= (...a) => latest.current[k](...a)) }) }, [])
  return <Act.Provider value={act}><Ctx.Provider value={value}>{children}</Ctx.Provider></Act.Provider>
}
