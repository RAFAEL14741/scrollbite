// db/friends.js — finding a friend and sending them a place.
import { sb, must, call, real } from '../db.js'
import { isDemoName } from '../demo.js'

/** What somebody typed, as a username: "@Kayla.M " -> "kayla.m". Also from a link to their page. */
export const cleanName = t => (/\/u\/([a-z0-9._]+)/i.exec(t || '')?.[1] || String(t || '')).toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 24)
const met = new Map(), miss = new Map() // a "nobody" counts for 30 seconds only: they may be signing up right now
/** Exactly this username, or null. Nobody can be browsed: the server answers whole names only, 40 an hour. Throws: e.code 'slow' = too many. */
export async function findFriend(name) {
  const t = cleanName(name); if (t.length < 3 || isDemoName(t)) return null; if (met.has(t)) return met.get(t); if (Date.now() - miss.get(t) < 3e4) return null
  try { const p = (await call('find_person', { p_username: t }))?.[0] || null; if (p) met.set(t, p); else miss.set(t, Date.now()); return p } catch (e) { if (/too many/i.test(e.message)) e.code = 'slow'; throw e }
}
export const forgetFound = () => { met.clear(); miss.clear() }
/** Sends a place. -> { id, note } as the server kept it: between an adult and somebody under 18 only our own lines go through, others arrive empty. */
export async function sendPlace(row) { real(row.to_id, row.place_id, row.clip_id); return must(sb.from('sends').insert(row).select('id,note').single()) }
/** Under a comment. One level deep, the server sees to that. */
export async function addReply(me, clip, parent, body) { real(clip, parent); await must(sb.from('comments').insert({ user_id: me, clip_id: clip, body, parent_id: parent })) }
/** Comments with parent_id. An older server has none: then all of them stand on their own. */
export async function getThread(clip) {
  real(clip); const q = c => must(sb.from('comments').select(c).eq('clip_id', clip).order('created_at', { ascending: true }).limit(200)), c = 'id,user_id,body,created_at'
  try { return await q(c + ',parent_id') } catch (e) { if (e.code === '42703' || e.code === '42501') return q(c); throw e }
}
/** "No thanks" to somebody who asked: the question goes away. They are not told, and can ask again. */
export async function decline(me, them) { real(them); await must(sb.from('follows').delete().eq('follower', them).eq('followee', me)) }
