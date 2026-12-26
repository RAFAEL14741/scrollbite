// db/visits.js — a trip on the server, what a check-in adds to it, and the card on the table. Names are 007_visits.sql and 0-missing.sql.
// Nothing here throws. An action answers { ok, reason } or a plain value, and null when the server cannot say.
import { sb, must, call, ask, real, noNet } from '../db.js'
import { isPractice } from '../demo.js'
export { canAdd, visitMore, placeSays, placeTell, PAID, GOOD } from './truth.js'

const soft = (name, args) => call(name, args).catch(e => (noNet(e) ? undefined : null)) // undefined = no connection: try again later. null = the server said no
/** "I am going." -> the id of the trip | null (it said no) | undefined (no connection). clip = the clip that made you go. mins = until you are there. */
export const tripStart = (placeId, { clip = null, plan = null, mode = null, mins = null } = {}) => { real(placeId); return soft('trip_start', { p_place: placeId, p_clip: clip, p_plan: plan, p_mode: mode, p_eta_min: mins >= 0 && mins <= 300 ? Math.round(mins) : null }) }
/** went = true | false | null (closed, without an answer). -> false when it did not get through. */
export const tripAnswer = async (id, went) => (await soft('trip_answer', { p_id: id, p_went: went })) !== undefined
/** The trip the server knows about: a row, null when there is none, undefined when it could not be asked. */
export const myTrip = () => call('my_trip').then(x => x || null, () => undefined)
/** "First time here?" */
export const visitFirst = (placeId, yes) => soft('visit_first', { p_place: placeId, p_first: yes })
/** Not here after all: takes back a check-in of the last 15 minutes (plan2/sql/fix_going.sql). reason 'off' = this server cannot. */
export const visitUndo = placeId => ask('visit_undo', { p_place: placeId })
/** Somebody without an account went: one number per place and day, no person. */
export const guestGo = placeId => { if (/^[0-9a-f-]{36}$/i.test(placeId || '')) call('guest_go', { p_place: placeId }).catch(() => {}) }
/** The card on the table: { ok: true, place_id, osm_id, name } | { ok: false, reason: 'gone' | 'network' }. Counts one look, no person. */
export const cardOpen = async code => { const r = await soft('card_open', { p_card: code }); return r === undefined ? { ok: false, reason: 'network' } : r?.ok ? r : { ok: false, reason: 'gone' } }
/** The dishes a shop put on its own page: [{ id, name, photo_path, off }]. [] when it has none. */
export const shopDishes = async placeId => { if (!isPractice(placeId) && !/^[0-9a-f-]{36}$/i.test(placeId || '')) return []; const r = await soft('shop_page', { p_place: placeId }); return (r?.dishes || []).filter(d => !d.off) }
/** Places you told us you went to, without a check-in there that day: [{ place_id, at }], newest first. For your own list, marked "you said so". Never counted, never rated. */
export async function saidVisits(uid, mine = []) {
  const l = await must(sb.from('trips').select('place_id,started_at').eq('user_id', uid).eq('answer', 'went').order('started_at', { ascending: false }).limit(60)).catch(() => [])
  return l.map(t => ({ place_id: t.place_id, at: Date.parse(t.started_at) })).filter(t => !mine.some(c => c.place_id === t.place_id && Math.abs(c.at - t.at) < 864e5))
}
