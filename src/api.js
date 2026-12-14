// api.js — the ONE place screens get data from.
// Today every function returns the seed data in data.js / meta.js / reviews.js (all sample data, marked once in
// Profile). Later each async function becomes a Supabase query that returns the SAME shape, and no screen changes.
//
//  boot()                 load the catalog once at start (places + menus), then place()/dish() read it sync
//  getFeed()              feed posts (who posted which dish)
//  getRestaurants()       places with menus
//  getReviews(placeId)    written reviews for a place
//  getPeople()            people you can find by username
//  getRequests()          follow requests waiting for you
//  getTrending()          top dishes this week + the best review line for each
//  getActivity(ctx)       activity rows for you (friends, your posts, places you saved)
//  getComments(itemId)    short comments under a feed video
import { RESTAURANTS, byId, FEED, FRIENDS, SUGGESTED, COMMENTS, COMMENTS_FALLBACK, CATEGORIES, HOODS, TOP, item } from './data'
import { DEALS_BY_PLACE, ETA, MILES, ALL_DISHES, CUISINES, DIETS, HEALTHY, GIFT, dietOk, dealFor, priceLines } from './meta'
import { REVIEWS, ratingStats } from './reviews'
import { HOURS, openState } from './hours'

// Catalog (sync after boot). When this moves to Supabase, boot() fills these from the server.
export { RESTAURANTS, byId, item, TOP, CATEGORIES, HOODS, ALL_DISHES, CUISINES, DIETS, HEALTHY, GIFT, ETA, MILES, dietOk, dealFor, priceLines, ratingStats }
// OWNER MODE: page configs, claims, owner stats (src/ownerApi.js)
export * from './ownerApi'
export const place = id => byId[id] || null
export const dish = (placeId, id) => item(placeId, id) || null

const later = v => Promise.resolve(v) // seed data answers right away; a network call would not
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
// Username / name search. Matches the start of the handle or the name.
export const searchPeople = q => {
  const t = q.trim().toLowerCase().replace(/^@/, '')
  return later(t ? PEOPLE.filter(p => p.handle.startsWith(t) || p.name.toLowerCase().startsWith(t)) : PEOPLE)
}
const REQUESTS = ['dev', 'marcus']
export const getRequests = () => later(REQUESTS)

// ---- trending this week: most ordered dishes, each with the most helpful review line for its place ----
export const getTrending = () => later(
  [...ALL_DISHES].filter(d => byId[d.placeId].category !== 'salons').sort((a, b) => b.orders - a.orders).slice(0, 6).map(d => {
    const rv = [...(REVIEWS[d.placeId] || [])].sort((a, b) => b.helpful - a.helpful)[0]
    return { ...d, review: rv ? { who: rv.who, text: rv.text, stars: rv.stars } : null }
  }))

// ---- activity ----
// mins = minutes ago. Kinds: posted, rated, ordered (friends) · likes (your video) · deal, opened (places you saved).
const A = (id, who, kind, placeId, itemId, mins, extra = {}) => ({ id, who, kind, placeId, itemId, mins, ...extra })
const FRIEND_ACTIVITY = [
  A('a1', 'maria', 'ordered', 'slice', 's1', 40),
  A('a2', 'keisha', 'posted', 'bowls', 't1', 75),
  A('a3', 'dev', 'ordered', 'slice', 's4', 130),
  A('a4', 'marcus', 'ordered', 'slice', 's1', 190),
  A('a5', 'tony', 'rated', 'grill', 'v1', 300, { stars: 5, text: 'Steak came out medium rare like I asked. Go early, it fills up.' }),
  A('a6', 'sam', 'posted', 'sushilane', 'a1', 1320),
  A('a7', 'dev', 'ordered', 'griddle', 'g1', 1560),
  A('a8', 'keisha', 'rated', 'bowls', 't1', 2880, { stars: 5, text: 'Thickest acai base I have had around here. Granola stays crunchy.' }),
  A('a9', 'tony', 'ordered', 'sushilane', 'a2', 4320),
  A('a10', 'nina', 'rated', 'brew', 'b1', 5760, { stars: 4, text: 'Brown sugar latte is not too sweet. Go before 7:30.' }),
  A('a11', 'marcus', 'posted', 'griddle', 'g2', 7200),
]

// ctx: { friends: {id:true}, savedPlaces: {id:true}, posts: [...], now: minutes after midnight }
export function getActivity({ friends = {}, savedPlaces = {}, posts = [], now = 720 } = {}) {
  const out = FRIEND_ACTIVITY.filter(a => friends[a.who])
  const fr = Object.keys(friends).filter(k => friends[k])
  // Your newest video: friends who follow you liked it (only when you have friends and a video).
  const mine = posts[0]
  if (mine && fr.length) {
    const mins = Math.max(1, Math.round((Date.now() - mine.id) / 60000))
    out.push({ id: `likes-${mine.id}`, kind: 'likes', who: fr[0], others: fr.slice(1, 3), placeId: mine.placeId, itemId: mine.itemId, mins })
  }
  // Places you saved: a deal this week, or it opened in the last 2 hours (from its real opening hours).
  const day = new Date().toDateString()
  Object.keys(savedPlaces).filter(k => savedPlaces[k] && byId[k]).forEach(pid => {
    const deal = DEALS_BY_PLACE[pid]
    if (deal) out.push({ id: `deal-${pid}`, kind: 'deal', placeId: pid, itemId: TOP[pid], mins: 180, deal: deal.label })
    const st = openState(pid, now), since = now - HOURS[pid][0] * 60
    if (st.open && since >= 0 && since <= 120) out.push({ id: `open-${pid}-${day}`, kind: 'opened', placeId: pid, itemId: TOP[pid], mins: Math.max(1, since), label: st.label })
  })
  return later(out.sort((a, b) => a.mins - b.mins))
}
