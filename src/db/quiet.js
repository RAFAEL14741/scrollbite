// db/quiet.js — the two things on your page that no other db file has: your colour and your four plates.
// Both throw with code 'off' when the server does not have them yet (profiles.tone, profile_plates: sql/009).
import { sb, add, must, real } from '../db.js'
const soon = async p => { try { return await p } catch (e) { if (e.status === 404 || ['PGRST204', 'PGRST205', '42P01', '42703'].includes(e.code)) e.code = 'off'; throw e } }

export const getTone = async uid => (await soon(must(sb.from('profiles').select('tone').eq('id', uid).maybeSingle())))?.tone || null
export const setTone = (uid, tone) => soon(must(sb.from('profiles').update({ tone }).eq('id', uid)))
/** The place ids on someone's four plates, in order. [] = they never chose. */
export const getPlates = async uid => (await soon(must(sb.from('profile_plates').select('pos,place_id').eq('user_id', uid).order('pos', { ascending: true })))).map(r => r.place_id)
/** Two requests, so the second can fail alone: then it is tried once more, and after that the old plates are put back. Throws when the new ones are not saved. */
export async function setPlates(uid, ids) {
  real(...ids); const old = await getPlates(uid), put = l => add(sb.from('profile_plates').insert(l.map((place_id, i) => ({ user_id: uid, pos: i + 1, place_id })))) // already there = an answer got lost
  try {
    await soon(must(sb.from('profile_plates').delete().eq('user_id', uid)))
    if (ids.length) await put(ids).catch(() => soon(put(ids)))
  } catch (e) { if (old.length) await put(old).catch(() => {}); throw e }
}
