import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { feedSeed as FEED, HOODS, homeOf, RESTAURANTS, milesBetween, byId, item, dietOk, ratingStats, TOP, PEOPLE, person, MILES, setHood, checkIn as apiCheckIn, DEAL_MS, friendsWhoWent } from './api'
import { nowMins, openState } from './hours'
import { useWeather, locate } from './live'
import { buzz, vt, tick, success } from './fx'
import { setSounds, tock } from './sound'
import * as router from './router'

export const RADII = [0.5, 1, 2]
export const REACTIONS = ['🔥', '😋', '🤤', '💯']
const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
// Stable handle that never changes, so it does not re-render its users: act.get() = the latest app value (read at render
// time), act.anyAction(...) = calls the latest version of that action. Hot components (feed cards) use this + React.memo.
const Act = createContext(null)
export const useAct = () => useContext(Act)

// New key for the check-in version of the app: old (ordering) saved state is never read, so it cannot crash anything.
const VERSION = 1
const KEY = 'scrollbite-fw-v1'
const OLD_KEYS = ['scrollbite-v1', 'scrollbite-v2', 'scrollbite-v3', 'scrollbite-v4', 'scrollbite-v5', 'scrollbite-v6']
const DAY = 864e5
const TRIP_MS = 6 * 36e5 // a trip you started quietly ends after 6 hours

// A believable starting point so nothing looks empty: you have been to Brew Brothers and Griddle & Co,
// you follow Maria, Tony and Keisha, and you want to try two dishes.
function seed() {
  const t = Date.now()
  const checkins = [{ placeId: 'brew', at: t - 3 * DAY - 2 * 36e5 }, { placeId: 'griddle', at: t - 9 * DAY - 5 * 36e5 }]
  return {
    v: VERSION,
    checkins,                                   // [{ placeId, at }] newest first
    deals: Object.fromEntries(checkins.map(c => [c.placeId, { startedAt: c.at }])), // first-visit deal windows
    wantToTry: { slice: ['s1'], sushilane: ['a1'] }, // { placeId: [itemId] } dishes you swiped right on
    savedPlaces: { bowls: true, sushilane: true, grill: true }, liked: { 1: true, 5: true, 6: true }, reactions: {}, // a liked clip lands in Saved > Clips
    friends: { maria: true, tony: true, keisha: true }, follows: {}, reqs: {}, read: {},
    comments: {}, posts: [], reviews: {}, helpful: {}, recent: [], outbox: [], polls: [], answers: {},
    hood: 'Mayfair', radius: 1, diet: [], feedMode: 'foryou', openOnly: false, sound: true, fxSound: true, trip: null, wxMode: 'auto', onboarded: false, coachSeen: false, notif: false, name: '', handle: '', photo: null,
  }
}

const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {})
const arr = x => (Array.isArray(x) ? x : [])
const str = (x, max = 500) => (typeof x === 'string' ? x.slice(0, max) : '')
const keepPlaces = o => Object.fromEntries(Object.entries(obj(o)).filter(([k]) => byId[k]))
const cleanReview = r => r && r.stars >= 1 && r.stars <= 5 && typeof r.text === 'string'
  ? { id: str(r.id, 40) || String(Date.now()), stars: Math.round(r.stars), text: str(r.text), ts: Number(r.ts) || Date.now(), photo: typeof r.photo === 'string' && r.photo.startsWith('data:image/') ? r.photo : null }
  : null

// Read saved state and drop anything that no longer exists (old place / dish ids, bad shapes).
function load() {
  const INIT = seed()
  try {
    OLD_KEYS.forEach(k => localStorage.removeItem(k))
    const raw = JSON.parse(localStorage.getItem(KEY))
    if (!raw || raw.v !== VERSION) return INIT
    const s = { ...INIT, ...raw }
    return {
      ...s,
      checkins: arr(s.checkins).filter(c => c && byId[c.placeId] && Number(c.at)).map(c => ({ placeId: c.placeId, at: Number(c.at) })).sort((a, b) => b.at - a.at),
      deals: Object.fromEntries(Object.entries(keepPlaces(s.deals)).filter(([, d]) => d && Number(d.startedAt)).map(([k, d]) => [k, { startedAt: Number(d.startedAt) }])),
      wantToTry: Object.fromEntries(Object.entries(keepPlaces(s.wantToTry)).map(([p, ids]) => [p, arr(ids).filter(i => item(p, i))])),
      diet: arr(s.diet).filter(d => typeof d === 'string'),
      hood: HOODS.includes(s.hood) ? s.hood : 'Mayfair',
      radius: RADII.includes(Number(s.radius)) ? Number(s.radius) : 1,
      posts: arr(s.posts).filter(p => p && item(p.placeId, p.itemId)).map(p => ({ ...p, video: null, image: null, lost: true })),
      reviews: Object.fromEntries(Object.entries(keepPlaces(s.reviews)).map(([p, l]) => [p, arr(l).map(cleanReview).filter(Boolean)])),
      helpful: obj(s.helpful), recent: arr(s.recent).filter(x => typeof x === 'string').slice(0, 6).map(x => x.slice(0, 40)),
      savedPlaces: keepPlaces(s.savedPlaces),
      friends: obj(s.friends), reqs: obj(s.reqs), read: obj(s.read), feedMode: ['friends', 'following'].includes(s.feedMode) ? s.feedMode : 'foryou', openOnly: !!s.openOnly, fxSound: s.fxSound !== false, trip: s.trip && byId[s.trip.placeId] && Date.now() - Number(s.trip.at) < TRIP_MS ? { placeId: s.trip.placeId, at: Number(s.trip.at) } : null, sound: s.sound !== false, wxMode: ['auto', 'on', 'off'].includes(s.wxMode) ? s.wxMode : 'auto',
      liked: obj(s.liked), follows: obj(s.follows), comments: obj(s.comments), answers: Object.fromEntries(Object.entries(obj(s.answers)).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, v.slice(0, 20)])),
      name: str(s.name, 30), notif: !!s.notif, handle: str(s.handle, 24).toLowerCase().replace(/[^a-z0-9._]/g, ''),
      photo: typeof s.photo === 'string' && s.photo.startsWith('data:image/') && s.photo.length < 400000 ? s.photo : null,
      reactions: Object.fromEntries(Object.entries(obj(s.reactions)).filter(([, e]) => REACTIONS.includes(e))),
      outbox: arr(s.outbox).filter(o => o && person(o.to) && byId[o.placeId]).slice(0, 30).map(o => ({ id: str(o.id, 40), to: o.to, note: str(o.note, 20), placeId: o.placeId, itemId: item(o.placeId, o.itemId) ? o.itemId : null, ts: Number(o.ts) || Date.now() })),
      polls: arr(s.polls).filter(x => x && byId[x.a] && byId[x.b] && x.a !== x.b).slice(0, 10).map(x => ({ id: str(x.id, 40), a: x.a, b: x.b, ts: Number(x.ts) || Date.now(), votes: obj(x.votes), hidden: !!x.hidden })),
    }
  } catch { return INIT }
}

// Deterministic shuffle: a refresh mixes places that are about as far away (see feed below), the first load is nearest first.
function shuffled(list, seedN) {
  if (!seedN) return list
  const a = [...list]; let x = seedN * 9301 + 49297
  for (let i = a.length - 1; i > 0; i--) { x = (x * 9301 + 49297) % 233280; const j = Math.floor((x / 233280) * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

export function Provider({ children }) {
  const [s, setS] = useState(load)
  // Your real spot (only for this visit, never saved): set by "Use my location". Otherwise the neighborhood spot.
  const [here, setHere] = useState(null)
  setHood(s.hood, here)
  setSounds(s.fxSound)
  const spot = here || homeOf(s.hood)
  // Bad weather (rain, snow, under 40F) puts the places a short walk away first. Settings can force it on or off.
  const weather = useWeather(spot)
  const cozy = s.wxMode === 'on' || (s.wxMode === 'auto' && weather.bad)
  const [toast, setToast] = useState(null)
  const [sheet, setSheetRaw] = useState(null)
  // Route lives in the URL (router.js). tab = the tab under any pushed page.
  const [route, setRoute] = useState(() => { const p = router.current(); return { path: p, tab: router.parse(p).tab || 'watch' } })
  const routeRef = useRef(route); routeRef.current = route
  const heroSrc = useRef(null), heroDish = useRef({})
  const R = router.parse(route.path)
  const tab = route.tab
  const [seedN, setSeed] = useState(0)
  const [now, setNow] = useState(nowMins)
  const tref = useRef()

  // Uploaded clips are blob: URLs that die on reload, so they are never written to storage.
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ ...s, posts: s.posts.map(p => ({ ...p, video: null, image: null })) })) } catch { /* storage full or blocked */ } }, [s])
  // Open/closed labels follow the clock (and the #now=HH:MM override).
  useEffect(() => {
    const t = () => setNow(nowMins()), i = setInterval(t, 30000)
    window.addEventListener('hashchange', t)
    return () => { clearInterval(i); window.removeEventListener('hashchange', t) }
  }, [])

  // ---- toasts + sheets ----
  // undo: optional function that puts things back. Toasts with Undo stay up longer.
  const say = (m, undo) => { setToast({ m, k: Date.now(), undo }); clearTimeout(tref.current); tref.current = setTimeout(() => setToast(null), undo ? 4500 : 2200) }
  // setSheet({ type, ...props }) opens a sheet (see sheets.jsx for the names), setSheet(null) closes it.
  // An open sheet owns one history entry, so the phone's Back button closes it instead of the page.
  const setSheet = x => { setSheetRaw(x); if (x) router.pushLayer(); else router.popLayer() }
  useEffect(() => router.onLayerBack(() => setSheetRaw(null)), [])

  const set = (k, v) => setS(o => ({ ...o, [k]: typeof v === 'function' ? v(o[k]) : v }))
  const toggle = (k, id) => set(k, o => ({ ...o, [id]: !o[id] }))
  // Remove something and offer Undo: restores just that key to what it was.
  const removeWithUndo = (k, next, msg) => { const prev = s[k]; set(k, next); buzz(6); say(msg, () => { set(k, prev); setToast(null) }) }

  // ---- places, ratings, check-ins ----
  const ratingOf = id => ratingStats(id, s.reviews[id])
  // Hidden gem: loved by the people who checked in (4.7+) but still few of them (under 120 ratings).
  const isGem = id => { const r = ratingOf(id); return r.n > 0 && r.n < 120 && r.avg >= 4.7 }
  const rating = id => ratingOf(id).avg
  const visited = id => s.checkins.some(c => c.placeId === id)
  const lastVisit = id => s.checkins.find(c => c.placeId === id)?.at || null
  // The first-visit deal while its 15 minute window is running: { text, itemId, startedAt, endsAt, left } or null.
  const activeDeal = id => {
    const d = s.deals[id], p = byId[id]; if (!d || !p?.firstVisit) return null
    const endsAt = d.startedAt + DEAL_MS, left = endsAt - Date.now()
    return left > 0 ? { ...p.firstVisit, startedAt: d.startedAt, endsAt, left } : null
  }
  // Check in at a place (after the QR is read). Resolves { ok, reason?, message?, first?, checkin? }.
  // First ever check-in there starts the first-visit deal window. One check-in per place per day.
  const checkIn = async placeId => {
    const res = await apiCheckIn(placeId, { checkins: s.checkins })
    if (!res.ok) return res
    const c = res.checkin
    setS(o => ({ ...o, checkins: [c, ...o.checkins], trip: null, deals: res.first && byId[placeId].firstVisit ? { ...o.deals, [placeId]: { startedAt: c.at } } : o.deals }))
    success()
    return res
  }
  // The place you are on your way to: { placeId, at } or null. Starts when you open directions (or say "I'm in"),
  // shows as one bar above the tabs, ends when you check in, when you close it, or by itself after 6 hours.
  const trip = s.trip && Date.now() - s.trip.at < TRIP_MS ? s.trip : null
  const startTrip = placeId => { if (byId[placeId] && s.trip?.placeId !== placeId) set('trip', { placeId, at: Date.now() }) }
  const endTrip = () => removeWithUndo('trip', () => null, 'Trip closed')
  // "Want to try" dishes (menu swipe right, double-tap a dish).
  const wants = (placeId, itemId) => (s.wantToTry[placeId] || []).includes(itemId)
  const toggleWant = (placeId, itemId, on) => { if (on ?? !wants(placeId, itemId)) tock(); setWant(placeId, itemId, on) }
  const setWant = (placeId, itemId, on) => set('wantToTry', w => {
    const cur = w[placeId] || [], has = cur.includes(itemId), next = on ?? !has
    return { ...w, [placeId]: next ? [...new Set([...cur, itemId])] : cur.filter(x => x !== itemId) }
  })

  // ---- feed: one clip per place, nearest first. Friends mode = places your friends checked in at ----
  const feedAll = [...s.posts, ...FEED]
  const dishesFor = f => { const r = byId[f.placeId]; const ok = r.menu.filter(i => dietOk(i.id, s.diet)); const first = ok.find(i => i.id === f.itemId); return first ? [first, ...ok.filter(i => i !== first)] : ok }
  const base = feedAll.filter((f, i, all) => dishesFor(f).length > 0 && all.findIndex(g => g.id === f.id) === i).sort((a, b) => (b.by === '@you') - (a.by === '@you') || MILES[a.placeId] - MILES[b.placeId])
  const friendPlaces = new Set(Object.keys(byId).filter(id => friendsWhoWent(id, s.friends).length))
  // "How far" holds here too, same as the Map. Your own clips always show to you.
  // Following = the places you saved (TikTok's Following, for shops).
  const pool0 = s.feedMode === 'friends' ? base.filter(f => friendPlaces.has(f.placeId)) : s.feedMode === 'following' ? base.filter(f => s.savedPlaces[f.placeId]) : base
  const pool = s.openOnly ? pool0.filter(f => f.by === '@you' || openState(f.placeId, now).open) : pool0
  const inRange = pool.filter(f => f.by === '@you' || MILES[f.placeId] <= s.radius)
  // Refresh never puts a farther ring (each half mile) above a nearer one: near first is the promise of the app.
  // In bad weather the first ring is a 5 minute walk (a quarter mile), so the closest spots lead.
  const ring = f => (f.by === '@you' ? -1 : cozy && MILES[f.placeId] <= 0.25 ? 0 : Math.ceil(MILES[f.placeId] / 0.5))
  // Several posts per place: inside each ring, take turns between places so one shop never fills the screen twice in a row.
  const spread = list => { const out = []; let ringNow = null, group = []
    const flush = () => { const by = {}; group.forEach(f => (by[f.placeId] ||= []).push(f)); const qs = Object.values(by); while (qs.some(q => q.length)) qs.forEach(q => q.length && out.push(q.shift())); group = [] }
    list.forEach(f => { const k = ring(f); if (k !== ringNow) { flush(); ringNow = k } group.push(f) }); flush(); return out }
  // Then if a shop still lands twice in a row (a ring with one shop), pull the next different shop up one slot.
  const noRepeat = list => { const a = [...list]; for (let i = 1; i < a.length; i++) if (a[i].placeId === a[i - 1].placeId) { const j = a.findIndex((x, k) => k > i && x.placeId !== a[i - 1].placeId); if (j > 0) a.splice(i, 0, a.splice(j, 1)[0]) } return a }
  const feed = noRepeat(spread(shuffled(inRange, seedN).sort((a, b) => ring(a) - ring(b))))
  // The next distance that would show something, or null (used by the empty feed).
  const widerTo = inRange.length ? null : RADII.find(r => r > s.radius && pool.some(f => MILES[f.placeId] <= r)) || null
  const refresh = () => setSeed(x => { let n = x + 1; const first = feed[0]?.id; while (n < x + 20 && inRange.length > 1 && shuffled(inRange, n).sort((a, b) => ring(a) - ring(b))[0]?.id === first) n++; return n })
  const removePost = id => setS(o => { const p = o.posts.find(x => x.id === id); if (p?.video) URL.revokeObjectURL(p.video); if (p?.image) URL.revokeObjectURL(p.image); return { ...o, posts: o.posts.filter(x => x.id !== id) } })

  // ---- navigation (every route change runs a page transition, fx.js vt) ----
  const apply = p => setRoute(r => { const x = router.parse(p); return { path: p, tab: x.depth === 0 ? x.tab : r.tab } })
  const pageEl = p => document.querySelector(`[data-page="${CSS.escape(p)}"]`)
  const run = (p, type, dir, commit, hero) => {
    const from = router.parse(routeRef.current.path), to = router.parse(p)
    // Pop from a place back to the screen it came from: its hero photo morphs back into the card that opened it.
    if (!hero && type === 'pop' && from.page === 'place' && to.depth === 0) {
      const src = heroSrc.current
      if (src?.isConnected && src.dataset.heroSrc === from.placeId) hero = { name: `hero-${from.placeId}`, from: document.querySelector(`[data-hero="${from.placeId}"]`), to: src }
    }
    const leaving = (type === 'pop' && from.depth >= to.depth) || (type === 'replace' && from.depth > 0) ? pageEl(routeRef.current.path) : null
    vt(() => { commit(); apply(p); setSheetRaw(null) }, { type, dir, hero, leaving })
  }
  useEffect(() => router.listen((p, type, dir) => run(p, type, dir, () => {})), []) // eslint-disable-line react-hooks/exhaustive-deps
  const tabDir = t => Math.sign(router.TABS.indexOf(t) - router.TABS.indexOf(routeRef.current.tab))
  // go('watch' | 'map' | 'saved' | 'you' | 'activity'): switch tab (closes any page on top).
  const go = t => {
    const cur = routeRef.current, p = router.tabPath(t)
    if (cur.path === p) { setSheet(null); return }
    const dir = tabDir(t)
    if (router.parse(cur.path).depth > 0) { run(p, 'pop', 0, () => router.replace(p)); return }
    if (t === 'watch' && router.previous() === '/' && router.back('tab', dir)) return
    run(p, 'tab', dir, () => (cur.path === '/' ? router.push(p) : router.replace(p)))
  }
  // nav('/go/slice') pushes any route; nav(path, { replace: true }) swaps the current entry (scanner -> checked in).
  const nav = (p, { replace = false } = {}) => {
    if (routeRef.current.path === p) { setSheetRaw(null); return }
    run(p, replace ? 'replace' : 'push', 0, () => (replace ? router.replace(p) : router.push(p)))
  }
  // opts.dish = which dish photo leads the place page; opts.from = element that morphs into its hero.
  const openPlace = (id, opts = {}) => {
    const p = `/place/${id}`
    if (opts.dish) heroDish.current[id] = opts.dish
    else if (!opts.keepDish) delete heroDish.current[id]
    if (routeRef.current.path === p) { setSheet(null); return }
    const from = opts.from || null
    if (from) { from.dataset.heroSrc = id; heroSrc.current = from }
    run(p, 'push', 0, () => router.push(p), from ? { name: `hero-${id}`, from, to: () => document.querySelector(`[data-hero="${id}"]`) } : null)
  }
  // Back from a pushed page. With no history under it (deep link), go to its parent instead.
  const back = () => {
    const x = router.parse(routeRef.current.path)
    if (router.back('pop')) return
    const parent = x.page === 'plate' ? `/place/${x.placeId}` : router.tabPath(routeRef.current.tab)
    run(parent, 'pop', 0, () => router.replace(parent))
  }
  const [plateWith, setPlateWith] = useState(null)
  // Build-a-plate swipe for a place (who = friend id for a shared plate). setPlate(false) goes back.
  const setPlate = (on, who, placeId) => { setPlateWith(on && who ? who : null); const pid = placeId || R.placeId; if (on && pid) nav(`/place/${pid}/plate`); else if (!on) back() }
  const heroFor = id => heroDish.current[id] || TOP[id]
  const reset = () => { s.posts.forEach(p => { if (p.video) URL.revokeObjectURL(p.video); if (p.image) URL.revokeObjectURL(p.image) }); setS(seed()); setSheet(null); setSeed(0); router.replace('/'); setRoute({ path: '/', tab: 'watch' }) }

  // ---- your real location ----
  // The sample places are all in NE Philly: from farther than 3 miles, keep the neighborhood spot and say so.
  const findMe = async () => {
    try {
      const p = await locate()
      const near = Math.min(...RESTAURANTS.map(r => milesBetween(p, r)))
      if (near > 3) { say('You are outside the sample area, so distances still start from ' + s.hood); return false }
      setHere(p); say('Distances now start from where you are'); return true
    } catch (e) { say(e.message); return false }
  }

  // ---- activity / friends ----
  const markRead = ids => set('read', o => { const n = { ...o }; ids.forEach(i => { n[i] = true }); return n })
  const addFriend = id => set('friends', o => ({ ...o, [id]: true }))
  const react = (fid, e) => set('reactions', o => ({ ...o, [fid]: o[fid] === e ? undefined : e }))
  // Send a dish to a friend. SIMULATED: goes to a local outbox and shows in Activity.
  const sendTo = (to, { placeId, itemId, note }) => {
    const p = person(to); if (!p || !byId[placeId]) return
    set('outbox', o => [{ id: 'o' + Date.now(), to, note: note || '', placeId, itemId: itemId || TOP[placeId], ts: Date.now() }, ...o].slice(0, 30))
    success(); say(`Sent to ${p.name}`)
  }
  // Friend polls: a poll is between two PLACES, { a: placeId, b: placeId }. Friends' votes are SIMULATED (a timer per friend) until polls live in Supabase.
  const newPoll = (a, b) => { const id = 'p' + Date.now(); setS(o => ({ ...o, polls: [{ id, a, b, ts: Date.now(), votes: {}, hidden: false }, ...o.polls].slice(0, 10) })); success(); say('Poll sent to your friends'); return id }
  const votePoll = (id, who, pick) => setS(o => ({ ...o, polls: o.polls.map(x => x.id === id ? { ...x, votes: { ...x.votes, [who]: pick } } : x) }))
  const patchPoll = (id, patch) => setS(o => ({ ...o, polls: o.polls.map(x => x.id === id ? { ...x, ...patch } : x) }))
  const pollTimers = useRef({})
  useEffect(() => {
    s.polls.forEach(x => {
      if (x.hidden) return
      PEOPLE.filter(p => s.friends[p.id]).slice(0, 3).forEach((p, k) => {
        const tk = x.id + p.id
        if (x.votes[p.id] || pollTimers.current[tk]) return
        let h = 0; for (const c of p.id + x.a + x.b) h = (h * 31 + c.charCodeAt(0)) >>> 0
        pollTimers.current[tk] = setTimeout(() => { votePoll(x.id, p.id, (h + k) % 3 === 0 ? 'b' : 'a'); tick() }, 1000 + ((h >> 3) % 9) * 220 + k * 350)
      })
    })
  }, [s.polls, s.friends]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => Object.values(pollTimers.current).forEach(clearTimeout), [])

  const value = {
    s, set, toggle, say, toast, setToast, sheet, setSheet, removeWithUndo, now,
    route: { ...R, path: route.path, tab }, tab, path: route.path, go, nav, back, openPlace, heroFor, setPlate, plateWith,
    feed, feedAll, widerTo, refresh, seed: seedN, dishesFor, removePost,
    rating, ratingOf, visited, lastVisit, activeDeal, checkIn, trip, startTrip, endTrip, wants, toggleWant,
    here, spot, weather, cozy, isGem, findMe, clearLocation: () => setHere(null),
    markRead, addFriend, react, sendTo, newPoll, votePoll, patchPoll, reset,
  }
  const latest = useRef(value); latest.current = value
  const act = useMemo(() => { const fns = {}; return new Proxy({}, { get: (_, k) => k === 'get' ? () => latest.current : (fns[k] ||= (...a) => latest.current[k](...a)) }) }, [])
  return <Act.Provider value={act}><Ctx.Provider value={value}>{children}</Ctx.Provider></Act.Provider>
}
