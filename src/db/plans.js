// db/plans.js — "Where are we eating?": a vote that works without an account (sql/006_plans.sql). The link carries the secret behind its #.
// Nothing here throws. An action answers what plan_see answers, or { ok: false, reason }:
//   'network' | 'off' (the server has no plans yet) | 'signin' | 'server' | 'slow' | and at plan_vote: gone, closed, full, name, bad. plan_make: places, time.
import { ask } from '../db.js'
import { put } from '../places.js'
import { isDemo, placeOf } from '../demo.js'
import { act, isPractice } from '../practice/door.js' // a practice plan is answered by this phone
import { appBase } from '../router.js'

// ---- what this phone remembers: its secret for each plan (128 bits, the server keeps only a hash) and the first name you gave
const K = 'sb-plans-v1', KEEP = 9 * 864e5; let mem = null
const read = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(K)) } catch { /* storage is off */ } mem = mem && typeof mem === 'object' ? mem : {}; mem.keys ||= {}; return mem }
/** Signing out: the next person on this phone has none of your votes. */
export const forgetPlans = () => { mem = null }
const write = () => { try { localStorage.setItem(K, JSON.stringify(mem)) } catch { /* it lives as long as the page */ } }
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_')
function voter(token) { const m = read(); if (!m.keys[token]) { m.keys = Object.fromEntries(Object.entries(m.keys).filter(([, x]) => Date.now() - x.at < KEEP)); m.keys[token] = { k: random(), at: Date.now() }; write() } return m.keys[token].k }
export const myName = () => read().name || ''
export const setMyName = n => { read().name = n; write() }
/** A vote that could not be sent yet. It goes out by itself when there is signal. */
export const waitingVote = token => read().keys[token]?.vote || null
const hold = (token, v) => { voter(token); read().keys[token].vote = v; write() }

export const planUrl = token => `${location.origin}${appBase()}/t/#${token}`

// ---- the answer of the server, ready for a screen: every option knows its place
const ready = r => (r?.options ? { ...r, at: Date.now(), skew: Date.parse(r.now) - Date.now(), eat: Date.parse(r.eat_at), closes: Date.parse(r.closes_at), options: r.options.map(o => ({ ...o, place: isDemo(o.place_id) ? placeOf(o.place_id) : put({ osm_id: o.osm_id, id: o.place_id, name: o.name, cuisine: o.cuisine, kind: o.kind, street: o.street, lat: o.lat, lng: o.lng, hours: o.hours }) })) } : r)
export async function planSee(token) {
  if (isPractice(token)) return ready(await act('planSee', token))
  const early = globalThis.sbEarly?.plan; if (early) { delete globalThis.sbEarly.plan; const r = await early.catch(() => null); if (r?.ok && !waitingVote(token)) return ready(r) } // asked by t/index.html before this file was here
  return ready(await ask('plan_see', { p_token: token, p_voter: voter(token) }))
}
/** v = { name, picks: [place ids], answer: 'vote' | 'none' | 'out' }. No signal: it is kept, and answers { ok: false, reason: 'network' }.
 *  again = v is the one that was kept: a server that is busy or down does not lose it, and a newer one that waits by now stays. */
export async function planVote(token, v, again) {
  if (isPractice(token)) return ready(await act('planVote', token, v))
  const r = await ask('plan_vote', { p_token: token, p_voter: voter(token), p_name: v.name || null, p_picks: v.picks || [], p_answer: v.answer }); if (!again || waitingVote(token) === v) hold(token, r.reason === 'network' || (again && (r.reason === 'server' || r.reason === 'slow')) ? v : null); return ready(r)
}
/** places = [{ id, meters }], the ids of rows in `places`. The server only needs to know which one is closer (that settles a tie), so it gets
 *  1, 2, 3, 4 instead of real distances: with those, anybody with the link could work out where you live. */
export const planMake = (places, at, friends = []) => places.some(p => isDemo(p.id)) ? act('planMake', places.map(p => p.id), at, friends) : ask('plan_make', { p_places: places.map(p => p.id), p_eat_at: new Date(Math.max(at, Date.now())).toISOString(), p_meters: near(places), p_clips: places.map(p => p.clip || null), p_friends: friends })
export const planAgain = async (id, places) => ready(await (isPractice(id) ? act('planAgain', id, places.map(p => p.id)) : ask('plan_again', { p_id: id, p_places: places.map(p => p.id), p_meters: near(places) })))
const near = places => { const l = [...places].sort((a, b) => a.meters - b.meters); return places.map(p => (l.indexOf(p) + 1) * 100) }
/** Answers the plan as you see it, your own vote included (the server leaves that out here). */
export const planPick = async (token, id, place) => { const r = await (isPractice(id) ? act('planPick', id, place) : ask('plan_pick', { p_id: id, p_place: place })); return r.ok === false ? r : planSee(token) }
export const planOff = id => isPractice(id) ? act('planOff', id) : ask('plan_off', { p_id: id })
export const planDrop = (id, name) => isPractice(id) ? act('planDrop', id, name) : ask('plan_drop', { p_id: id, p_name: name })
/** Yours, the ones you voted in and the ones you were asked to, until a day after. [] when there are none, null when it could not be read. */
export const myPlans = async () => { const r = await ask('my_plans'); return Array.isArray(r) ? r.map(ready) : null }

// ---- open one inside the app
let now = ''
/** The plan the /t page shows. Leaves the secret in the address, so a reload still works. */
export const openPlan = (token, nav) => { now = token; nav('/t'); try { history.replaceState(history.state, '', location.pathname + location.search + '#' + token) } catch { /* no address here */ } }
export const planToken = hash => { const t = hash && /^[A-Za-z0-9_-]{20,40}$/.test(hash) ? hash : now; now = t; return t }
/** Leaving the page: the secret does not stay behind in the address of the next one. */
export const closePlan = token => { try { if (location.hash.startsWith('#' + token) && !/\/t\/?$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname + location.search + location.hash.slice(token.length + 1).replace(/^&/, '#')) } catch { /* no address here */ } }
