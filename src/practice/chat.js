// practice/chat.js — the practice chat and its plan, kept on this phone. The same names and shapes as db/chat.js and db/plans.js, taken from the
// functions on the server (my_chats, chat_say, plan_json, plan_winner ..), so the real screens run on it. This file imports no db.js: nothing here can
// reach the server. Her answers wait in `due` with a time, so they also land after a reload, once each.
import { isDemo, people, places, snapshot, whoNow } from '../demo.js'
import { ASK, answerTo, EVERYBODY, HELLO, pick, SAY, WON } from './lines.js'

const K = 'sb-demo-v1:practice-chat', CHAT = 'practice', MAYA = 'demo-u-maya', MIN = 6e4, PAGE = 40, MOST = 200
/** How long she takes: words, a place or a clip, one line after another. The votes of the three. */
export const WAIT = { text: 2400, place: 3200, next: 2600, votes: [2200, 4300, 6500] }
// Who votes, and what each one always wants.
const TASTE = { [MAYA]: ['tacos', 'coffee', 'pizza', 'noodles'], 'demo-u-dev': ['burger', 'grill', 'chicken', 'pizza'], 'demo-u-nia': ['noodles', 'bowls', 'sushi', 'donuts'] }

// ---- the state: { who, at, msgs, due, said, read, n, told, plan }. msgs: oldest first, me = you wrote it (no user id is kept, so it moves along when somebody joins).
const id = k => `practice-${k}-${crypto.randomUUID()}`, card = (place, clip = null, body = null) => ({ kind: 'place', place_id: place, clip_id: clip, body })
const fresh = (now = Date.now()) => ({ who: whoNow(), at: now, read: now, n: 0, told: false, said: [HELLO], plan: null, due: [], msgs: [{ id: id('m'), kind: 'text', body: HELLO, at: now - 40000, marks: {} }, { id: id('m'), ...card('demo-pizza', 'demo-c-p1', ASK), at: now - 38000, marks: {} }] })
let S = null, raw = null, timer = 0
const tell = () => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event('sb:practice')) }
const good = x => x && typeof x === 'object' && Array.isArray(x.msgs) && Array.isArray(x.due) && Array.isArray(x.said)
// What is in storage wins (another tab, or signing out took it away); memory only counts where storage does not work.
function sync() {
  let now = raw; try { now = localStorage.getItem(K) } catch { return }
  if (now !== raw) { raw = now; try { S = now ? JSON.parse(now) : null } catch { S = null } if (!good(S)) S = null }
  const me = whoNow(); if (S && me && S.who !== me) { S = S.who ? null : { ...S, who: me }; keep() } // another person on this phone starts at the beginning, a guest who joins goes on
}
function keep() { try { if (S) { const t = JSON.stringify(S); localStorage.setItem(K, t); raw = t } else { localStorage.removeItem(K); raw = null } } catch { /* it lives as long as the page */ } }
const save = next => { S = next; keep(); arm(); tell() }
const state = () => { sync(); if (!S) save(fresh()); land(); return S }

// ---- what is on its way: { at, say, mark: [message id, mark], vote: who }
function arm() { clearTimeout(timer); const l = S ? [...S.due.map(d => d.at)] : []; if (!l.length) return; timer = setTimeout(land, Math.min(MIN, Math.max(20, Math.min(...l) - Date.now()))); timer.unref?.() }
function land() {
  sync(); if (!S) return; const now = Date.now(), ready = S.due.filter(d => d.at <= now || d.at > now + MIN).sort((a, b) => a.at - b.at); if (!ready.length) { arm(); return } // far ahead = the phone's clock was changed
  let s = { ...S, due: S.due.filter(d => !ready.includes(d)) }
  for (const d of ready) {
    if (d.vote) { const p = s.plan; if (p && d.plan === p.id && stateOf(p) === 'open' && !p.votes.some(v => v.who === d.vote)) s = { ...s, plan: { ...p, votes: [...p.votes, { who: d.vote, name: people[d.vote].name, picks: likes(d.vote, p), answer: 'vote', at: now }] } }; else continue; if (d.vote === MAYA) { const say = pick(SAY.voted, s.said); s = { ...s, said: [...s.said, say].slice(-9), msgs: [...s.msgs, { id: id('m'), kind: 'text', body: say, at: now, marks: {} }].slice(-MOST) } } }
    if (d.mark) s = { ...s, msgs: s.msgs.map(m => (m.id === d.mark[0] ? { ...m, marks: { ...m.marks, [MAYA]: d.mark[1] } } : m)) }
    if (d.say) s = { ...s, msgs: [...s.msgs, { id: id('m'), kind: 'text', body: d.say, at: Math.min(now, d.at), marks: {} }].slice(-MOST) }
  }
  save(s)
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) land() }) // timers stop while the app is away
/** She says one of these. One answer at a time: a new message of yours changes what she was about to say. */
function answer(s, pool, { wait = WAIT.text, mark = null, then = null, to = null } = {}) {
  const say = pick(pool, s.said), at = Date.now() + wait, due = s.due.filter(d => !d.say || d.mark).map(({ say: _, ...d }) => d)
  return { ...s, said: [...s.said, say, ...(then ? [then] : [])].slice(-9), due: [...due, { at, say, to, ...(mark && { mark: [to, mark] }) }, ...(then ? [{ at: at + WAIT.next, say: then, to }] : [])] }
}

// ---- the thread
const clipOf = c => snapshot().clips.find(x => x.id === c), out = m => ({ id: m.id, from_id: m.me ? whoNow() : MAYA, kind: m.kind, ready: m.ready || null, body: m.body || null, place_id: m.place_id || null, clip_id: m.clip_id || null, send_id: null, created_at: new Date(m.at).toISOString(), at: m.at, marks: Object.entries(m.marks || {}).map(([u, mark]) => ({ user_id: u === 'me' ? whoNow() : u, mark })) })
/** For the row in a list and the bar over the thread. Makes nothing: somebody who only sees the row has not started. */
export function look() {
  sync(); if (S) land(); const l = S?.msgs.at(-1), p = S?.plan, st = p && stateOf(p), w = p && winnerOf(p)
  return {
    thread: { id: CHAT, kind: 'friend', plan_id: null, last_at: l ? new Date(l.at).toISOString() : null, muted: false, text: null, can: true, ended: false, people: [people[MAYA]], unread: S ? S.msgs.filter(m => !m.me && m.at > S.read).length : 0, last: l ? { id: l.id, from_id: l.me ? whoNow() : MAYA, kind: l.kind, body: l.body || null, place_id: l.place_id || null, at: new Date(l.at).toISOString() } : null },
    plan: p && !['off', 'over'].includes(st) ? { token: p.token, state: st, name: w ? places[w].name : null, eat: p.eat } : null,
  }
}
export async function getMessages(chat, before = null) { const s = state(), l = s.msgs.map(out).reverse(); return (before ? l.filter(m => m.created_at < before) : l).slice(0, PAGE) }
const CONTACT = /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|me|app|gg|ly|co|us|tv|link|xyz|edu|info|site|page)\b|@\s?[a-z0-9_.]{2,}|\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}|\d{7,}/i // the server's rule (private.contact)
export async function chatSay({ id: key, body, ready, place, clip }) {
  const s = state(), text = String(body || '').replace(/\s+/g, ' ').trim().slice(0, 200)
  if (s.msgs.some(m => m.id === key)) return { ok: true, again: true }
  if (!ready && text && CONTACT.test(text)) return { ok: false, reason: 'contact' }
  if (place && !isDemo(place)) return { ok: false, reason: 'empty' } // nothing real gets in here
  if (!text && !place) return { ok: false, reason: 'empty' }
  const m = { id: key, me: true, at: Date.now(), marks: {}, ...(place ? card(place, clip || null, text || null) : { kind: ready ? 'ready' : 'text', ready: ready || null, body: text }) }, a = answerTo({ ...m, clip: m.clip_id ? clipOf(m.clip_id)?.kind || 'image' : null }), n = s.n + 1
  const waits = s.due.some(d => d.say === EVERYBODY), now = !s.plan && a.kind !== 'heavy' && (waits || (!s.told && (n >= 3 || a.kind === 'in' || a.kind === 'yes'))) // once, and not lost when you write on
  save(answer({ ...s, n, told: s.told || now, read: m.at, msgs: [...s.msgs, m].slice(-MOST) }, a.pool, { wait: place ? WAIT.place : WAIT.text, mark: a.mark, to: key, then: now ? EVERYBODY : null })); return { ok: true }
}
export async function chatMark(message, mark) { const s = state(); save({ ...s, msgs: s.msgs.map(m => { if (m.id !== message) return m; const { me: _, ...rest } = m.marks || {}; return { ...m, marks: mark ? { ...rest, me: mark } : rest } }) }); return { ok: true } }
export async function chatRead() { const s = state(), at = s.msgs.at(-1)?.at || 0; if (at > s.read) save({ ...s, read: at }); return { ok: true } }
/** Your message goes, and her answer with it when it was still on its way. */
export async function chatTakeBack(message) { const s = state(); save({ ...s, msgs: s.msgs.filter(m => m.id !== message || !m.me), due: s.due.filter(d => d.to !== message) }); return { ok: true } }
/** From the beginning: no messages, no plan. */
export async function startOver() { sync(); save(fresh()); return { ok: true } }

// ---- the plan
/** What somebody would eat of these: their own taste, and always the one that most of the three like, so there is a winner to look at. */
const food = p => p.slice(5), likes = (who, p) => { const l = p.options.map(o => o.place_id), fans = x => Object.values(TASTE).filter(t => t.includes(food(x))).length, best = [...l].sort((a, b) => fans(b) - fans(a))[0]; return l.filter(x => x === best || TASTE[who].includes(food(x))) }
const countOf = (p, o) => p.votes.filter(v => v.answer === 'vote' && v.picks.includes(o.place_id)).length
function winnerOf(p) { if (p.winner) return p.winner; if (p.closes > Date.now()) return null; const none = p.votes.filter(v => v.answer === 'none').length; return [...p.options].sort((a, b) => countOf(p, b) - countOf(p, a) || a.meters - b.meters || a.pos - b.pos).find(o => countOf(p, o) > 0 && !(none >= 2 && countOf(p, o) <= none))?.place_id || null }
function stateOf(p) { return p.off ? 'off' : p.eat < Date.now() - 108e5 ? 'over' : winnerOf(p) ? 'settled' : p.closes > Date.now() ? 'open' : p.votes.some(v => v.answer === 'none') ? 'none_worked' : 'no_votes' }
/** The answer of plan_see, as the server words it. chat = back to the practice thread. */
function json(p) {
  const v = x => ({ name: x.name, picks: x.picks, answer: x.answer }), n = p.options.map(o => countOf(p, o)), top = Math.max(...n), mine = p.votes.find(x => x.who === 'me')
  return { ok: true, host: 'You', yours: true, id: p.id, eat_at: new Date(p.eat).toISOString(), closes_at: new Date(p.closes).toISOString(), now: new Date().toISOString(), state: stateOf(p), winner: winnerOf(p), changed: !!p.changed, tie: top > 0 && n.filter(x => x === top).length > 1, chat: CHAT,
    options: p.options.map(o => { const a = places[o.place_id]; return { place_id: a.id, osm_id: null, name: a.name, cuisine: a.cuisine, kind: a.kind, street: a.street, lat: null, lng: null, hours: null, open_at: null, meters: o.meters, media_path: null, media: null, poster_path: null, dish: null } }), votes: [...p.votes].sort((a, b) => a.at - b.at).map(v), mine: mine ? v(mine) : null }
}
const GONE = { ok: false, reason: 'gone' }, CLOSED = { ok: false, reason: 'closed' }, options = l => l.map((x, i) => ({ place_id: x, pos: i + 1, meters: (i + 1) * 100 }))
const votesOf = (plan, asked) => Object.keys(TASTE).filter(u => asked.includes(u)).map((u, i) => ({ at: Date.now() + WAIT.votes[i], vote: u, plan })), noVotes = s => s.due.filter(d => !d.vote)
export async function planMake(ids, at, asked = []) {
  const s = state(), now = Date.now(), eat = Math.max(at, now), w = eat - now; if (!ids.length || ids.length > 4 || !ids.every(x => places[x])) return { ok: false, reason: 'places' }
  const p = { id: id('p'), token: `practice-${crypto.randomUUID().slice(0, 18)}`, eat, closes: w < 36e5 ? now + 15 * MIN : w <= 108e5 ? eat - 30 * MIN : eat - 60 * MIN, options: options(ids), votes: [], winner: null, asked: asked.length ? asked : Object.keys(TASTE) }
  save({ ...s, told: true, plan: p, due: [...noVotes(s).filter(d => d.say !== EVERYBODY), ...votesOf(p.id, p.asked)] }); return { ok: true, id: p.id, token: p.token, closes_at: new Date(p.closes).toISOString() }
}
const mine = token => { const p = state().plan; return p?.token === token ? p : null }, put = (p, more = {}) => save({ ...S, ...more, plan: p })
export async function planSee(token) { const p = mine(token); return p ? json(p) : GONE }
export async function planVote(token, v) {
  const p = mine(token); if (!p) return GONE; if (p.off || stateOf(p) === 'over' || (v.answer !== 'out' && p.closes <= Date.now())) return { ...json(p), ...CLOSED }
  if (v.answer === 'vote' && !(v.picks?.length && v.picks.every(x => p.options.some(o => o.place_id === x)))) return { ok: false, reason: 'bad' }
  const next = { ...p, votes: [...p.votes.filter(x => x.who !== 'me'), { who: 'me', name: v.name || 'You', picks: v.answer === 'vote' ? v.picks : [], answer: v.answer, at: Date.now() }] }; put(next); return json(next)
}
export async function planPick(plan, place) {
  const p = state().plan; if (p?.id !== plan || p.off || p.eat < Date.now() - 36e5 || !p.options.some(o => o.place_id === place)) return CLOSED
  const was = winnerOf(p), next = { ...p, changed: !!was && was !== place, winner: place }; save(answer({ ...S, plan: next, due: noVotes(S) }, WON.map(l => l.replace('{p}', places[place].name)))); return json(next)
}
export async function planAgain(plan, ids) {
  const p = state().plan; if (p?.id !== plan || p.off || p.winner || !ids.length || ids.length > 4 || !ids.every(x => places[x])) return CLOSED
  const next = { ...p, options: options(ids), votes: [], closes: Math.max(Date.now() + 15 * MIN, p.closes) }; put(next, { due: [...noVotes(S), ...votesOf(p.id, p.asked)] }); return json(next)
}
export async function planOff(plan) { const p = state().plan; if (p?.id === plan) save(answer({ ...S, plan: { ...p, off: true }, due: noVotes(S) }, SAY.off)); return { ok: true } }
export async function planDrop(plan, name) { const p = state().plan; if (p?.id === plan) put({ ...p, votes: p.votes.filter(v => v.who === 'me' || v.name !== name) }); return { ok: true } }
