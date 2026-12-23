// db/comments.js — writing under a clip so that nothing is lost and nothing comes twice. The id is made on the phone, once: a second try is the same comment
// for the server. What did not go through waits on this phone (two days, also when the sheet is closed) until it is sent or thrown away.
import { sb, must, add, real } from '../db.js'
const K = 'sb-draft-comments', TWO_DAYS = 1728e5 // sb-draft-: signing out takes it off the phone (store.jsx)
const read = () => { try { const l = JSON.parse(localStorage.getItem(K)); return Array.isArray(l) ? l.filter(m => m?.id && m.body && Date.now() - m.when < TWO_DAYS) : [] } catch { return [] } }
const save = l => { try { if (l.length) localStorage.setItem(K, JSON.stringify(l.slice(-20))); else localStorage.removeItem(K) } catch { /* it lives as long as the sheet */ } }
/** m = { body, at } -> { id, body, at }. at = the comment it answers, { id, name }, or null. */
export const newComment = (body, at = null) => ({ id: crypto.randomUUID(), body, at })
/** What this person could not send under this clip: [{ id, body, at, bad: true }]. have = ids the server has already (the answer got lost, the comment did not). */
export function unsent(me, clip, have = []) { const l = read(), gone = new Set(have); if (l.some(m => gone.has(m.id))) save(l.filter(m => !gone.has(m.id))); return l.filter(m => m.me === me && m.clip === clip && !gone.has(m.id)).map(({ id, body, at }) => ({ id, body, at, bad: true })) }
export const forget = id => { const l = read(); if (l.some(m => m.id === id)) save(l.filter(m => m.id !== id)) }
/** Sends it. Throws when it did not go through (then it is kept, see unsent); e.code '42501' = only friends may write here, nothing is kept. */
export async function sendComment(me, clip, m) {
  real(clip, m.at?.id); const row = { user_id: me, clip_id: clip, body: m.body, ...(m.at && { parent_id: m.at.id }) }
  save([...read().filter(x => x.id !== m.id), { id: m.id, me, clip, body: m.body, at: m.at || null, when: Date.now() }]) // first: the app may be closed while it is on its way
  try {
    try { await add(sb.from('comments').insert({ ...row, id: m.id })) } catch (e) { if (e.code !== '42501' || !/permission denied/i.test(e.message)) throw e; await must(sb.from('comments').insert(row)) } // a server without lock.sql does not take our id
    forget(m.id)
  } catch (e) { if (e.code === '42501') forget(m.id); throw e }
}
