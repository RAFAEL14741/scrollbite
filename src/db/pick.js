// db/pick.js — the few things Pick asks the server. Every call fails softly: Pick works from the map alone.
import { sb } from '../db.js'

/** One number per day and word, no person. words: pick_open, pick_show, pick_pass, pick_go, pick_none, group_pick */
export const count = word => { try { sb.rpc('count_it', { p_what: word }).then(() => {}, () => {}) } catch { /* never in the way */ } }

/** What people who went say about these places (row ids): { id: { paid, payers, stars, votes } }. Unknown = not in it. */
export async function placeFacts(ids, member) {
  const l = ids.slice(0, 60), out = {}; if (!l.length) return out
  const [says, stars] = await Promise.all([
    sb.rpc('place_says', { p_places: l }).then(r => r.data || [], () => []),
    member ? sb.from('reviews').select('place_id,stars').in('place_id', l).limit(1000).then(r => r.data || [], () => []) : [],
  ])
  // paid = how many people said 1, 2, 3, 4. The one most people said is the one we show.
  says.forEach(r => { const n = r.paid || [], payers = n.reduce((a, b) => a + b, 0); if (payers) out[r.place_id] = { paid: n.indexOf(Math.max(...n)) + 1, payers } })
  stars.forEach(r => { const o = (out[r.place_id] ||= {}); o.sum = (o.sum || 0) + r.stars; o.votes = (o.votes || 0) + 1; o.stars = o.sum / o.votes })
  return out
}
