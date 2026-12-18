// api.js — the ONE place screens get data from.
// Today every function answers from the sample data in data.js / meta.js / reviews.js / hours.js. Later each async
// function becomes a Supabase query (or RPC) that returns the SAME shape, and no screen changes.
// Sync helpers (place(), MILES, walkMins...) stay sync: they read the catalog that boot() loaded.
//
//  boot()                          load the catalog once at start, then place()/dish() read it sync
//  getFeed()                       feed clips [{ id, placeId, itemId, by, likes, video }]
//  getRestaurants()                places with menus (shape: see data.js header)
//  getReviews(placeId)             written reviews [{ id, who, stars, days, helpful, text }]
//  getPeople() / searchPeople(q)   people you can follow
//  getRequests()                   follow requests waiting for you
//  getTrending()                   most-picked dishes this week + the best review line for each
//  getActivity(ctx)                activity rows for you (friends' check-ins/posts/ratings, likes, saved places)
//  getComments(itemId)             short comments under a feed clip
//  checkIn(placeId, ctx)           -> Promise<{ ok, reason?, checkin?: { placeId, at }, first? }>  (server: geofence + QR token + 1/day)
//  placeByQr(code)                 -> place | null   (accepts the raw code or any text/URL that contains it)
//  nearby({ filter, query, ... })  -> [{ place, miles, visited, friends, open }] nearest first
//  friendsWhoWent(placeId, friends)-> [{ person, placeId, daysAgo }] newest first
//  walkMins(miles) / driveMins(miles) / mapsUrl(place, mode)
import { RESTAURANTS, byId, FEED, FRIENDS, SUGGESTED, COMMENTS, COMMENTS_FALLBACK, CATEGORIES, HOODS, TOP, item, FRIEND_CHECKINS } from './data'
import { MILES, HOME, homeOf, setHood, spotNow, ALL_DISHES, CUISINES, DIETS, HEALTHY, dietOk, milesBetween } from './meta'
import { REVIEWS, ratingStats } from './reviews'
import { HOURS, openState, nowMins } from './hours'

// Catalog (sync after boot). When this moves to Supabase, boot() fills these from the server.
export { RESTAURANTS, byId, item, TOP, CATEGORIES, HOODS, ALL_DISHES, CUISINES, DIETS, HEALTHY, MILES, HOME, homeOf, setHood, spotNow, dietOk, ratingStats, milesBetween }
export const place = id => byId[id] || null
export const dish = (placeId, id) => item(placeId, id) || null

const later = v => Promise.resolve(v) // sample data answers right away; a network call would not
let booted = false
export async function boot() { if (!booted) { await getRestaurants(); booted = true } return RESTAURANTS }

export const getRestaurants = () => later(RESTAURANTS)
export const getFeed = () => later(FEED)
export const feedSeed = FEED // sync read for the first paint of the feed (same data getFeed() returns)
export const getReviews = placeId => later(REVIEWS[placeId] || [])
export const reviewsSync = placeId => REVIEWS[placeId] || []
export const getComments = itemId => later((COMMENTS[itemId] || COMMENTS_FALLBACK).map(([who, text]) => ({ who, text })))
export const commentsSync = itemId => (COMMENTS[itemId] || COMMENTS_FALLBACK).map(([who, text]) => ({ who, text }))

// ---- people ----
const HANDLES = { maria: 'mariaeats', tony: 'tonygrills', keisha: 'keishabowls', dev: 'devdoesfood', sam: 'samsushi', nina: 'ninabrews', marcus: 'marcus.phl' }
export const PEOPLE = [...FRIENDS, ...SUGGESTED].map(p => ({ ...p, handle: HANDLES[p.id] }))
export const person = id => PEOPLE.find(p => p.id === id) || null
export const getPeople = () => later(PEOPLE)
export const searchPeople = q => {
  const t = q.trim().toLowerCase().replace(/^@/, '')
  return later(t ? PEOPLE.filter(p => p.handle.startsWith(t) || p.name.toLowerCase().startsWith(t)) : PEOPLE)
}
const REQUESTS = ['dev', 'marcus']
export const getRequests = () => later(REQUESTS)

// ---- trending: most-picked dishes this week, each with the most helpful review line for its place ----
export const getTrending = () => later(
  [...ALL_DISHES].filter(d => byId[d.placeId].category !== 'salons').sort((a, b) => b.picks - a.picks).slice(0, 6).map(d => {
    const rv = [...(REVIEWS[d.placeId] || [])].sort((a, b) => b.helpful - a.helpful)[0]
    return { ...d, review: rv ? { who: rv.who, text: rv.text, stars: rv.stars } : null }
  }))

// ---- friends' check-ins ----
// friends = { id: true } (who you follow). Omit it to get everyone (sample people).
export function friendsWhoWent(placeId, friends) {
  return FRIEND_CHECKINS.filter(c => c.placeId === placeId && (!friends || friends[c.who]))
    .sort((a, b) => a.daysAgo - b.daysAgo)
    .map(c => ({ ...c, person: person(c.who) }))
}
export const daysAgoText = d => (d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 7 ? `${d} days ago` : `${Math.floor(d / 7)} wk ago`)

// ---- activity ----
// mins = minutes ago. Kinds: posted, rated, checkedin (friends) · likes (your clip) · opened (places you saved).
const A = (id, who, kind, placeId, itemId, mins, extra = {}) => ({ id, who, kind, placeId, itemId, mins, ...extra })
const FRIEND_ACTIVITY = [
  A('a1', 'maria', 'checkedin', 'slice', 's1', 40),
  A('a2', 'keisha', 'posted', 'bowls', 't1', 75),
  A('a3', 'dev', 'checkedin', 'griddle', 'g1', 130),
  A('a4', 'marcus', 'checkedin', 'griddle', 'g4', 190),
  A('a5', 'tony', 'rated', 'grill', 'v1', 300, { stars: 5, text: 'Steak came out medium rare like I asked. Go early, it fills up.' }),
  A('a6', 'sam', 'posted', 'sushilane', 'a1', 1320),
  A('a7', 'tony', 'checkedin', 'sushilane', 'a2', 1560),
  A('a8', 'keisha', 'rated', 'bowls', 't1', 2880, { stars: 5, text: 'Thickest acai base I have had around here. Granola stays crunchy.' }),
  A('a9', 'maria', 'checkedin', 'griddle', 'g4', 4320),
  A('a10', 'nina', 'rated', 'brew', 'b1', 5760, { stars: 4, text: 'Brown sugar latte is not too sweet. Go before 7:30.' }),
  A('a11', 'marcus', 'posted', 'griddle', 'g2', 7200),
]

// ctx: { friends: {id:true}, savedPlaces: {id:true}, posts: [...], now: minutes after midnight }
export function getActivity({ friends = {}, savedPlaces = {}, posts = [], now = 720 } = {}) {
  const out = FRIEND_ACTIVITY.filter(a => friends[a.who])
  const fr = Object.keys(friends).filter(k => friends[k])
  const mine = posts[0]
  if (mine && fr.length) {
    const mins = Math.max(1, Math.round((Date.now() - mine.id) / 60000))
    out.push({ id: `likes-${mine.id}`, kind: 'likes', who: fr[0], others: fr.slice(1, 3), placeId: mine.placeId, itemId: mine.itemId, mins })
  }
  // Places you saved that opened in the last 2 hours (from their real opening hours).
  const day = new Date().toDateString()
  Object.keys(savedPlaces).filter(k => savedPlaces[k] && byId[k]).forEach(pid => {
    const st = openState(pid, now), since = now - HOURS[pid][0] * 60
    if (st.open && since >= 0 && since <= 120) out.push({ id: `open-${pid}-${day}`, kind: 'opened', placeId: pid, itemId: TOP[pid], mins: Math.max(1, since), label: st.label })
  })
  return later(out.sort((a, b) => a.mins - b.mins))
}

// ---- sent to you: places and dishes friends sent you (SIMULATED until messages live in Supabase) ----
// Only from people you follow. mins = minutes ago.
const INBOX = [
  { id: 'in1', from: 'keisha', placeId: 'bowls', itemId: 't2', note: 'You would love this one. Eat it there.', mins: 50 },
  { id: 'in2', from: 'tony', placeId: 'grill', itemId: 'v1', note: 'Friday after work?', mins: 310 },
  { id: 'in3', from: 'maria', placeId: 'slice', itemId: 's2', note: 'Better than the meat one, honestly.', mins: 1500 },
  { id: 'in4', from: 'dev', placeId: 'griddle', itemId: 'g1', note: 'Extra pickles. Trust me.', mins: 2900 },
]
export const getInbox = (friends = {}) => later(INBOX.filter(m => friends[m.from] && byId[m.placeId]))
// The quick answers to something a friend sent. No chat: a tap says it.
export const REPLIES = ['I\'m in', 'Saved it', 'Been there', 'Not for me']

// ---- check-in ----
const DAY = 864e5
const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
// ctx: { checkins: [{ placeId, at }], at?: ms }. PROTOTYPE: no geofence (sample places have made-up coordinates) and
// no rotating QR token. Server version checks distance to the shop, a fresh QR token and one per place per day.
export function checkIn(placeId, { checkins = [], at = Date.now() } = {}) {
  const p = byId[placeId]
  if (!p) return later({ ok: false, reason: 'unknown', message: 'That code is not a ScrollBite place.' })
  if (checkins.some(c => c.placeId === placeId && sameDay(c.at, at))) return later({ ok: false, reason: 'today', message: `You already checked in at ${p.name} today.` })
  const first = !checkins.some(c => c.placeId === placeId)
  return later({ ok: true, checkin: { placeId, at }, first })
}
export const DEAL_MS = 15 * 60 * 1000 // first-visit deal window after the first check-in

// The code on a shop's counter card is the place's `qr` (e.g. SB-SLICE-7F3K). Accepts any text that contains it
// (a URL like https://scrollbite.app/c/SB-SLICE-7F3K works too), any case.
export function placeByQr(code) {
  const m = /SB-[A-Z]+-[A-Z0-9]{4}/i.exec(String(code || ''))
  if (!m) return null
  const c = m[0].toUpperCase()
  return RESTAURANTS.find(r => r.qr === c) || null
}
// What the counter card's QR encodes.
export const qrPayload = p => `https://scrollbite.app/c/${p.qr}`

// ---- search + nearby (Map tab) ----
const words = t => t.toLowerCase().split(/\s+/).filter(Boolean)
const hay = r => (r.name + ' ' + r.cuisine + ' ' + r.street + ' ' + r.hood + ' ' + r.tags.join(' ') + ' ' + r.menu.map(d => d.name).join(' ')).toLowerCase()
// Every typed word must start a word in the text ("sal" finds salmon, not "pretzels al").
export const matches = (text, q) => { const ws = text.toLowerCase().split(/[^a-z0-9$&]+/); return words(q).every(w => ws.some(x => x.startsWith(w))) }
// filter: null | 'new' | 'friends' | 'open' (or an array of them, all must hold).
// radius: miles (the store's 0.5 / 1 / 2, one value for Watch, Map and Settings). ctx: checkins (yours), friends ({id:true}), now (minutes, default the clock).
export function nearby({ filter = null, query = '', checkins = [], friends = null, now = nowMins(), radius = Infinity } = {}) {
  const fs = [].concat(filter || [])
  const been = new Set(checkins.map(c => c.placeId))
  return RESTAURANTS.map(r => ({
    place: r, miles: MILES[r.id], visited: been.has(r.id),
    friends: friendsWhoWent(r.id, friends || undefined), open: openState(r.id, now).open,
  })).filter(x => x.miles <= radius && (!query.trim() || matches(hay(x.place), query))
    && (!fs.includes('new') || !x.visited) && (!fs.includes('friends') || x.friends.length > 0) && (!fs.includes('open') || x.open))
    .sort((a, b) => a.miles - b.miles)
}

// ---- getting there ----
export const walkMins = miles => Math.max(1, Math.round(miles * 20))           // 3 mph: 0.4 mi = 8 min
export const driveMins = miles => Math.max(2, Math.round(miles * 2.5 + 2))     // city streets + parking: 0.4 mi = 3 min
// Hands off to the phone's own maps app. mode: 'walk' | 'drive'.
export function mapsUrl(p, mode = 'walk') {
  const ll = `${p.lat},${p.lng}`
  const apple = typeof navigator !== 'undefined' && /iP(hone|ad|od)|Macintosh/.test(navigator.userAgent) && 'ontouchend' in (typeof document !== 'undefined' ? document : {})
  if (apple) return `https://maps.apple.com/?daddr=${ll}&dirflg=${mode === 'drive' ? 'd' : 'w'}`
  return `https://www.google.com/maps/dir/?api=1&destination=${ll}&travelmode=${mode === 'drive' ? 'driving' : 'walking'}`
}
export { DAY }
