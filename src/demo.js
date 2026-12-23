// demo.js — the labelled demo, kept on this phone only. Nothing here can reach the server: this file imports no db.js.
// Three parts: the rules (plain functions over a state, tested in node), the phone's storage, and functions with the same
// names and shapes as db.js, so a screen picks one with from(id, db).
//   state = { hidden, done, likes, saves, follows, comments, ratings, checkins, sends, answers, clips, due }
// Your own rows are kept without a user id and get the current one (null for a guest) when read, so practice moves with you when you join.
import { useSyncExternalStore } from 'react'
import { PEOPLE, PLACES, CLIPS, COMMENTS, RATINGS, SENDS, ANSWERS } from './demo/data.js'
import { MEDIA } from './demo/media.js'

const by = l => Object.fromEntries(l.map(x => [x.id, x])), PERSON = by(PEOPLE), PLACE = by(PLACES), CLIP = by(CLIPS)
export { PERSON as people, PLACE as places }
/** The practice shop anybody may run, at /shop/practice (practice/shop.js, a file of its own). Only its name and street are known here, so every link to it opens at once.
 *  Its ids and files all start with "demo-practice": db.js never asks the server about those. It is not one of the demo places in the lists, and the demo switch does not touch it. */
export const SHOP = PLACE['demo-practice'] = { key: 'practice', id: 'demo-practice', osm_id: null, name: 'Practice Jawn', cuisine: 'Pizza', kind: 'food', street: '0 Practice Street', area: null, lat: null, lng: null, hours: 'Mo-Su 11:00-02:00', website: null, phone: null, demo: true }
export const isPractice = x => String((x && typeof x === 'object' ? x.id : x) || '').startsWith(SHOP.id)
/** Its photos: path -> an address on this phone. */
export const shopFiles = new Map()
ANSWERS.sends[SHOP.id] = ANSWERS.sends['demo-pizza']

// ---- the rules
/** Is this id (or the row that has it) part of the demo? Server ids are uuids, OpenStreetMap keys start with node-, way- or relation-. */
export const isDemo = x => String((x && typeof x === 'object' ? x.id || x.key : x) || '').startsWith('demo-')
/** A demo place by id or key, null when it is not one or demo is off. */
export const placeOf = id => (id === SHOP.key || id === SHOP.id ? SHOP : on && isDemo(id) && PLACE[id]) || null
/** The same for a username. Real accounts cannot take one that starts with "demo." */
export const isDemoName = u => /^demo[._]/i.test(u || '')
/** How many demo places are left once n real places nearby have clips: 0 -> 12, 4 -> 6, 8 -> 0. */
export const count = n => Math.max(0, PLACES.length - Math.ceil(1.5 * Math.max(0, n || 0)))
/** Those places, in Watch order. They leave from the bottom, so Demo Pizza goes last. */
export const take = n => PLACES.slice(0, count(n))

export const EMPTY = { hidden: false, done: false, likes: {}, saves: {}, follows: {}, comments: [], ratings: {}, checkins: [], sends: [], answers: {}, clips: [], due: [] }
export const WAIT = { comment: 5000, send: 6000 }
const replyId = clip => `demo-m-answer-${clip}`, uniq = (l, k) => [...new Map(l.map(x => [k(x), x])).values()], without = (o, k) => { const { [k]: _, ...rest } = o; return rest }
const dueKey = d => `${d.kind} ${d.ref}`
/** Is this answer still to be given? This is what keeps one from arriving twice. */
const open = (s, d) => (d.kind === 'comment' ? !!ANSWERS.comments[d.ref] && !s.comments.some(c => c.id === replyId(d.ref)) : s.sends.some(x => x.id === d.ref && !x.answer))

export const relOf = (s, id) => { const rel = PERSON[id]?.rel, i = s.follows[id] ?? rel === 'friend', they = rel === 'friend' || rel === 'follows'; return { iFollow: i, followsMe: they, isFriend: i && they } }
export function withComment(s, row, now) {
  const d = { at: now + WAIT.comment, kind: 'comment', ref: row.clip_id }, first = open(s, d) && !s.due.some(x => dueKey(x) === dueKey(d))
  return { ...s, comments: [...s.comments, row], due: first ? [...s.due, d] : s.due }
}
/** Your comment goes. If it was your only one there, the answer on its way goes too, and your next comment gets it. */
export function withoutComment(s, id) {
  const c = s.comments.find(x => x.id === id && !x.user_id); if (!c) return s
  const comments = s.comments.filter(x => x !== c), left = comments.some(x => x.clip_id === c.clip_id && !x.user_id)
  return { ...s, comments, due: left ? s.due : s.due.filter(d => !(d.kind === 'comment' && d.ref === c.clip_id)) }
}
export const withSend = (s, row, now) => ({ ...s, sends: [...s.sends, row], due: [...s.due, { at: now + WAIT.send, kind: 'send', ref: row.id }] })
/** Every answer whose time has come, also the ones that came while the app was closed. -> { state, landed } */
export function deliver(s, now) {
  const ready = s.due.filter(d => d.at <= now || d.at > now + 60000); if (!ready.length) return { state: s, landed: [] } // far ahead = the phone's clock was changed
  let out = { ...s, due: s.due.filter(d => !ready.includes(d)) }; const landed = []
  ready.sort((a, b) => a.at - b.at).forEach(d => {
    if (!open(out, d)) return
    if (d.kind === 'comment') {
      const a = ANSWERS.comments[d.ref]; out = { ...out, comments: [...out.comments, { id: replyId(d.ref), clip_id: d.ref, user_id: a.user_id, body: a.body, at: d.at }] }
      landed.push({ kind: 'comment', person: PERSON[a.user_id], text: a.body, clip_id: d.ref, place: PLACE[CLIP[d.ref].place_id] })
    } else {
      const x = out.sends.find(y => y.id === d.ref), text = ANSWERS.sends[x.place_id][x.to_id]; out = { ...out, sends: out.sends.map(y => (y === x ? { ...y, answer: text } : y)) }
      landed.push({ kind: 'send', person: PERSON[x.to_id], text, send_id: x.id, place: PLACE[x.place_id] })
    }
  })
  return { state: out, landed }
}
/** What a guest practised joins what the account already had on this phone. */
export function merge(a, g) {
  const s = { ...EMPTY, hidden: a.hidden || g.hidden, done: a.done || g.done }
  for (const k of ['likes', 'saves', 'follows', 'ratings', 'answers']) s[k] = { ...a[k], ...g[k] }
  for (const k of ['comments', 'sends', 'clips']) s[k] = uniq([...a[k], ...g[k]], x => x.id).sort((x, y) => x.at - y.at)
  s.checkins = uniq([...a.checkins, ...g.checkins], x => `${x.place_id} ${x.at}`).sort((x, y) => x.at - y.at)
  s.due = uniq([...a.due, ...g.due], dueKey).filter(d => open(s, d)); return s
}
/** Whatever was in storage, as a state that cannot break a screen. */
export function clean(x) {
  const s = { ...EMPTY }; if (!x || typeof x !== 'object') return s
  for (const k of Object.keys(EMPTY)) { const e = EMPTY[k], v = x[k]; if (Array.isArray(e) ? Array.isArray(v) : v !== null && typeof v === typeof e && !Array.isArray(v)) s[k] = v }
  return s
}

// ---- storage: the state in localStorage (one per account, one for the guest), your practice clips in IndexedDB
const LS = 'sb-demo-v1:', ON = 'sb-demo-on', keyFor = id => LS + (id || 'guest')
const read = k => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true } catch { return false } }
const parse = raw => { try { return clean(JSON.parse(raw)) } catch { return clean(null) } }
const T = 'clips'
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open('scrollbite-demo', 1); r.onupgradeneeded = () => r.result.createObjectStore(T, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const tx = async (mode, fn) => { const d = await openDb(); try { return await new Promise((ok, no) => { const t = d.transaction(T, mode), q = fn(t.objectStore(T)); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = t.onerror }) } finally { d.close() } }
const forget = ids => (typeof indexedDB === 'undefined' ? Promise.resolve() : tx('readwrite', s => (ids ? ids.forEach(i => s.delete(i)) : s.clear())).catch(() => {}))

let me = null, ready = false, on = read(ON) !== '0', state = EMPTY, raw = null, timer = 0, view = null
const ears = new Set(), hears = new Set(), files = {}, fresh = new Set() // files: clip id -> { url, cover } of your own clips
const drop = id => { const f = files[id]; if (!f) return; [f.url, f.cover].forEach(u => u && URL.revokeObjectURL(u)); delete files[id] }
const tell = () => { view = null; ears.forEach(f => f()) }
// Another tab may have written since: what is in storage wins, memory only counts when storage does not work.
const sync = () => { const now = read(keyFor(me)); if (now !== raw) { raw = now; state = now ? parse(now) : EMPTY } }
const change = fn => { if (!ready) throw new Error('demo is not ready'); sync(); const next = fn(state); if (next === state) return; state = next; const txt = JSON.stringify(state); if (write(keyFor(me), txt)) raw = txt; arm(); tell() }
function arm() { clearTimeout(timer); if (!ready || !state.due.length) return; timer = setTimeout(land, Math.min(60000, Math.max(0, Math.min(...state.due.map(d => d.at)) - Date.now()))); timer.unref?.() }
// The answer and the end of its waiting are one write, so closing the app here cannot lose it or give it twice.
function land() {
  if (!ready) return
  let landed = []; change(s => { const r = deliver(s, Date.now()); landed = r.landed; return r.state }); arm()
  if (on && !state.hidden) landed.forEach(x => hears.forEach(f => f(x)))
}
async function loadFiles() {
  if (typeof indexedDB === 'undefined' || !state.clips.some(c => !c.sample && !files[c.id])) return
  const rows = await tx('readonly', s => s.getAll()).catch(() => []); let got = false
  rows.forEach(r => { if (files[r.id] || !state.clips.some(c => c.id === r.id)) return; const url = URL.createObjectURL(r.blob); files[r.id] = { url, cover: r.poster ? URL.createObjectURL(r.poster) : null }; got = true })
  if (got) tell()
}

// ---- who is on this phone, and the switches
/** Call once it is known who is signed in (id, or null for a guest) and each time that changes. Joining takes the guest's practice along. */
export function setAccount(id) {
  const who = id || null, guest = who && read(keyFor(null)); if (ready && who === me && !guest) return
  const held = who && ready && !me && !guest && state !== EMPTY ? state : null // a guest on a phone where storage does not work
  me = who; ready = true; raw = read(keyFor(me)); state = raw ? parse(raw) : EMPTY
  if (guest || held) { state = merge(state, held || parse(guest)); const txt = JSON.stringify(state); if (write(keyFor(me), txt)) { raw = txt; write(keyFor(null), null) } }
  Object.keys(files).forEach(k => { if (!state.clips.some(c => c.id === k)) drop(k) })
  tell(); land(); loadFiles()
}
/** Whose phone this is right now: an id, or null for a guest. */
export const whoNow = () => me
/** The owner's switch, as the server last said it. Not known = do not call: the last answer counts, and before the first one demo is on. Off also deletes everything demo on this phone. */
export async function setOn(v) { const was = on; on = !!v; if (was && !on) await wipe(true); write(ON, on ? '1' : '0'); if (was !== on) tell() } // written last: a wipe cut short is done again next time
export const hide = () => change(s => ({ ...s, hidden: true }))
export const show = () => change(s => ({ ...s, hidden: false }))
/** The practice is over: no more practice hints. */
export const finish = () => change(s => (s.done ? s : { ...s, done: true }))
/** Delete this account's practice (all = everybody's on this phone). */
export async function wipe(all = false) {
  clearTimeout(timer); const ids = all ? null : state.clips.map(c => c.id), keys = [keyFor(me)]
  if (all) try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(LS)) keys.push(k) } } catch { /* storage is off */ }
  keys.forEach(k => write(k, null)); raw = null; state = EMPTY; (ids || Object.keys(files)).forEach(drop); fresh.clear(); tell(); await forget(ids)
}

// ---- reading. The view is built once per change, so useDemo() gives the same object until something happens.
const mine = { demo: true, mine: true }, iso = at => new Date(at).toISOString()
const commentsOf = id => [...(COMMENTS[id] || []).map((c, i) => ({ id: `demo-m-${id}-${i}`, ...c, created_at: null, demo: true })), ...state.comments.filter(c => c.clip_id === id).map(c => (c.user_id ? { id: c.id, user_id: c.user_id, body: c.body, created_at: null, demo: true } : { id: c.id, user_id: me, body: c.body, created_at: iso(c.at), ...mine }))]
const counted = c => ({ ...c, likes: (c.likes || 0) + (state.likes[c.id] ? 1 : 0), comments: commentsOf(c.id).length })
function build() {
  const you = { id: me, username: null, name: 'You', photo_path: null, demo: true }
  const own = [...state.clips].reverse().map(c => ({ c, f: c.sample ? MEDIA[c.sample] : files[c.id] })).filter(x => x.f).map(({ c, f }) => counted({ id: c.id, user_id: me, place_id: c.place_id, kind: c.kind, url: f.url, cover: f.cover, dish: c.dish, caption: c.caption, at: c.at, author: you, fresh: fresh.has(c.id), ...mine }))
  const sends = [...SENDS.map(s => ({ ...s, to_id: me, answer: state.answers[s.id] || null, created_at: null, at: 0 })), ...state.sends.map(s => ({ ...s, from_id: me, created_at: iso(s.at), ...mine }))].sort((a, b) => b.at - a.at)
  const visits = PEOPLE.flatMap(p => p.been.map(place_id => ({ user_id: p.id, place_id, created_at: null, at: 0, demo: true })))
  const active = on && ready && !state.hidden
  return {
    on, hidden: state.hidden, active, done: state.done, people: PERSON, places: PLACE, visits, sends,
    clips: CLIPS.map(c => counted({ ...c, ...MEDIA[c.id], author: PERSON[c.user_id] })), mine: own, likes: state.likes, saves: state.saves, ratings: state.ratings,
    checkins: [...state.checkins].reverse().map(c => ({ user_id: me, place_id: c.place_id, created_at: iso(c.at), at: c.at, ...mine })),
    take: n => (active ? take(n) : []), iFollow: id => relOf(state, id).iFollow, followsMe: id => relOf(state, id).followsMe, isFriend: id => relOf(state, id).isFriend,
  }
}
export const snapshot = () => (view ||= build())
export const subscribe = f => { ears.add(f); return () => ears.delete(f) }
/** Everything about the demo right now, for screens. See build() for what is in it. */
export const useDemo = () => useSyncExternalStore(subscribe, snapshot)
/** f({ kind: 'comment' | 'send', person, text, place, clip_id | send_id }) each time an answer lands. Returns the way to stop. */
export const onAnswer = f => { hears.add(f); return () => hears.delete(f) }

// ---- the same names and shapes as db.js. `who` is taken and not used: it is always you. Like db.js they throw on failure.
const must = (ok, what) => { if (!ok) throw new Error(`demo: ${what}`) }
const uid = kind => `demo-${kind}-${crypto.randomUUID()}`, anyClip = id => CLIP[id] || state.clips.find(c => c.id === id)
export const getPeople = async ids => ids.map(i => PERSON[i]).filter(Boolean)
export const getByUsername = async u => PEOPLE.find(p => p.username === u) || null
export const getPlaceById = async id => PLACE[id] || null
export const getClips = async (col, id) => [...snapshot().mine, ...snapshot().clips].filter(c => c[col] === id)
export const getComments = async id => commentsOf(id)
export async function addComment(who, id, body) { const t = String(body || '').trim(); must(anyClip(id), 'no such clip'); must(t && t.length <= 200, 'empty or too long'); change(s => withComment(s, { id: uid('m'), clip_id: id, body: t, at: Date.now() }, Date.now())) }
export async function deleteComment(id) { change(s => withoutComment(s, id)) }
export const getReviews = async id => [...(state.ratings[id] ? [{ id: `demo-r-mine-${id}`, user_id: me, stars: state.ratings[id].stars, body: state.ratings[id].body, created_at: iso(state.ratings[id].at), ...mine }] : []), ...(RATINGS[id] || [])]
export async function addReview(who, id, stars, body) { must(PLACE[id], 'no such place'); must(stars >= 1 && stars <= 5, 'no stars'); change(s => ({ ...s, ratings: { ...s.ratings, [id]: { stars, body: String(body || '').trim().slice(0, 500), at: Date.now() } } })) }
export async function deleteReview(who, id) { change(s => ({ ...s, ratings: without(s.ratings, id) })) }
export async function like(who, id) { must(anyClip(id), 'no such clip'); change(s => ({ ...s, likes: { ...s.likes, [id]: true } })) }
export async function unlike(who, id) { change(s => ({ ...s, likes: without(s.likes, id) })) }
export async function save(who, id) { must(PLACE[id], 'no such place'); change(s => ({ ...s, saves: { ...s.saves, [id]: true } })) }
export async function unsave(who, id) { change(s => ({ ...s, saves: without(s.saves, id) })) }
export async function follow(who, id) { must(PERSON[id], 'no such person'); change(s => ({ ...s, follows: { ...s.follows, [id]: true } })) }
export async function unfollow(who, id) { must(PERSON[id], 'no such person'); change(s => ({ ...s, follows: { ...s.follows, [id]: false } })) }
export async function checkIn(id) { must(PLACE[id], 'no such place'); change(s => ({ ...s, checkins: [...s.checkins, { place_id: id, at: Date.now() }] })); return { ok: true } }
export const getSends = async () => snapshot().sends
/** Only a demo place, only to a demo friend. The answer lands 6 seconds later. */
export async function send({ to_id, place_id, clip_id = null, note = null }) {
  must(PLACE[place_id], 'no such place'); must(!clip_id || anyClip(clip_id), 'no such clip'); must(relOf(state, to_id).isFriend, 'not a demo friend')
  change(s => withSend(s, { id: uid('s'), to_id, place_id, clip_id, note, answer: null, at: Date.now() }, Date.now()))
}
/** Your answer to a send from a demo friend. */
export async function answer(id, a) { must(SENDS.some(s => s.id === id), 'no such send'); change(s => ({ ...s, answers: { ...s.answers, [id]: a } })) }
/** A practice clip: m from media.js prepare(), or { sample: a demo photo's clip id }. Kept on this phone, never uploaded. -> its id */
export async function addClip({ place_id, kind = 'image', blob = null, poster = null, sample = null, dish = '', caption = '' }) {
  must(PLACE[place_id], 'no such place'); must(sample ? CLIP[sample] : blob, 'nothing to keep'); must(ready, 'not ready'); const id = uid('c')
  if (!sample) { await tx('readwrite', s => s.put({ id, blob, poster })); files[id] = { url: URL.createObjectURL(blob), cover: poster || kind === 'image' ? URL.createObjectURL(poster || blob) : null } }
  fresh.add(id); change(s => ({ ...s, clips: [...s.clips, { id, place_id, kind: sample ? CLIP[sample].kind : kind, sample, dish: dish || null, caption: caption || null, at: Date.now() }] })); return id
}
export async function deleteClip(c) { must(state.clips.some(x => x.id === c.id), 'not your clip'); change(s => ({ ...s, clips: s.clips.filter(x => x.id !== c.id), comments: s.comments.filter(x => x.clip_id !== c.id), likes: without(s.likes, c.id) })); drop(c.id); await forget([c.id]) }

const LOCAL = { getPeople, getByUsername, getPlaceById, getClips, getComments, addComment, deleteComment, getReviews, addReview, deleteReview, like, unlike, save, unsave, follow, unfollow, checkIn, getSends, send, answer, deleteClip }
/** Where to ask about this id or username: from(p.id, db).getReviews(p.id) */
export const from = (id, db) => (isDemo(id) || isDemoName(id) ? LOCAL : db)

if (typeof addEventListener === 'function') addEventListener('storage', e => { if (!ready || (e.key !== null && e.key !== keyFor(me) && e.key !== ON)) return; on = read(ON) !== '0'; sync(); arm(); loadFiles(); tell() })
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) land() }) // timers stop while the app is away
