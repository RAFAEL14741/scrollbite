// out.js — messages on their way. A message is on the screen the moment you tap, waits here (also through a restart) and goes out in order, one
// at a time per thread. The id is made here, once: a second try is the same message for the server, so nothing is lost and nothing comes twice.
import { chatSay } from '../db/chat'
import { isPractice } from '../practice/door'
const K = 'sb-out-v1', TWO_DAYS = 1728e5, WEEK = 6048e5, ears = new Set()
let L = (() => { try { const l = JSON.parse(localStorage.getItem(K)); return Array.isArray(l) ? l.filter(m => m.id && Date.now() - m.at < (isPractice(m.chat) ? TWO_DAYS : WEEK)).map(m => ({ ...m, st: m.st === 'bad' || Date.now() - m.at > TWO_DAYS ? 'bad' : 'wait' })) : [] } catch { return [] } })()
const save = l => { L = l; try { if (L.some(m => m.st !== 'sent')) localStorage.setItem(K, JSON.stringify(L.filter(m => m.st !== 'sent'))); else localStorage.removeItem(K) } catch { /* it lives as long as the page */ } ears.forEach(f => f()) }
export const subscribe = f => { ears.add(f); return () => ears.delete(f) }
export const snapshot = () => L
const set = (id, x) => save(L.map(m => (m.id === id ? { ...m, ...x } : m)))
const running = new Set(); let who = null, timer = null
// No connection, or a busy server: try again by itself, also when no chat is open. 4 seconds, then a little longer each time. A hidden page waits until you are back.
const later = n => { clearTimeout(timer); timer = setTimeout(() => { if (!document.hidden) flush() }, Math.min(n * 4000, 30000)) }
async function run(chat) {
  if (running.has(chat)) return; running.add(chat)
  try {
    for (;;) {
      const m = L.find(x => x.chat === chat && x.uid === who && x.st === 'wait'); if (!m) break
      const r = await chatSay(m); if (!L.some(x => x.id === m.id)) continue // taken back meanwhile
      if (r.ok) { set(m.id, { st: 'sent', done: Date.now() }); ok.forEach(f => f(m)) } else if (r.reason === 'network' || r.reason === 'server') { const tries = (m.tries || 0) + 1; set(m.id, { tries }); later(tries); break } else set(m.id, { st: 'bad', why: r.reason })
    }
  } finally { running.delete(chat) }
}
const ok = new Set()
/** f(message) when one has arrived at the server. */
export const onSent = f => { ok.add(f); return () => ok.delete(f) }
/** Everything that waits, now. */
export const flush = () => [...new Set(L.filter(m => m.uid === who && m.st === 'wait').map(m => m.chat))].forEach(run)
/** Who is signed in (InboxWatch says so). A message from before we knew is theirs. Somebody else's messages are never sent and leave the phone at sign-out,
    together with the note of which line answered which place (Chat.jsx). */
export function setWho(uid) { who = uid; if (!uid) { clearTimeout(timer); try { localStorage.removeItem('sb-answers-v1') } catch { /* storage is off */ } } if (!uid && L.length) save([]); else if (uid) { if (L.some(m => m.uid !== uid)) save(L.map(m => (m.uid ? m : { ...m, uid })).filter(m => m.uid === uid)); flush() } }
/** m = { chat, body } | { chat, ready, body } | { chat, place, clip }. -> the message as it shows now. */
export function push(m) { const x = { ...m, id: (isPractice(m.chat) ? 'practice-m-' : '') + crypto.randomUUID(), uid: who, at: Date.now(), st: 'wait', tries: 0 }; save([...L, x]); run(m.chat); return x }
export const again = id => { const m = L.find(x => x.id === id); if (m) { set(id, { st: 'wait', why: null }); run(m.chat) } }
export const drop = id => save(L.filter(m => m.id !== id))
/** The server's list of a thread is here, asked for at `from`: what is in it, or arrived before that, does not need us any more. */
export const settle = (chat, ids, from) => { const gone = m => ids.has(m.id) || (m.chat === chat && m.st === 'sent' && m.done < from); if (L.some(gone)) save(L.filter(m => !gone(m))) }
if (typeof addEventListener === 'function') { addEventListener('online', flush); document.addEventListener('visibilitychange', () => document.hidden || flush()) }
