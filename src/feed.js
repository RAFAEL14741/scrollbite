// feed.js — small helpers over the clips the server sent and the demo ones.
import { fileUrl } from './db.js'
import { byDbId, miles, rowOf } from './places.js'
import { isDemo } from './demo.js'
// Demo clips carry their own file addresses (url, cover), real ones a path on the server.
export const mediaUrl = c => c.url || fileUrl('clips', c.media_path)
export const coverUrl = c => (isDemo(c) ? c.cover : fileUrl('clips', c.poster_path || (c.kind === 'image' ? c.media_path : null)))
/** Clips you may see (nobody you blocked), whose place is known. Newest first. */
export const visible = (feed, blocks) => (feed || []).filter(c => !blocks[c.user_id] && byDbId(c.place_id))
/** The newest cover for each place: { placeId: url } */
export const covers = clips => { const o = {}; clips.forEach(c => { if (!o[c.place_id]) { const u = coverUrl(c); if (u) o[c.place_id] = u } }); return o }
export const byPlace = clips => { const m = new Map(); clips.forEach(c => { if (!m.has(c.place_id)) m.set(c.place_id, []); m.get(c.place_id).push(c) }); return [...m].map(([id, list]) => ({ place: byDbId(id), clips: list })).filter(r => r.place) }

const DAY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' }), NY = t => Date.parse(DAY.format(t)) // one formatter: making one costs more than using it
/** When a clip or rating was made, for people who are not signed in: days only, never hours. "today", "yesterday", "3 days ago". */
export function dayOnly(at, now = Date.now()) {
  if (!at) return ''
  // The server sends midnight UTC for guests. Noon of that day is the same date in Philadelphia.
  const t = at % 864e5 === 0 ? at + 432e5 : at, n = Math.max(0, Math.round((NY(now) - NY(t)) / 864e5))
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : `${Math.round(n / 30)} months ago`
}
/** Real places within 5 miles that have a clip you can see. The demo shrinks by this number. */
export const realNear = (feed, blocks, spot) => new Set(visible(feed, blocks).filter(c => !isDemo(c) && !byDbId(c.place_id).gone && miles(spot, byDbId(c.place_id)) <= 5).map(c => c.place_id)).size
/** Real places with clips, the way Watch shows them: open, hours unknown, closed; inside each by half miles; then newest clip.
 *  Places closed for good are left out. -> [{ k, place, clips, leg, kind, rank, mi }]. who = (user id) => bool keeps only some people's clips. */
export function watchRows(feed, blocks, spot, now, who = null) {
  return byPlace(visible(feed, blocks).filter(c => !who || who(c.user_id))).filter(r => !r.place.gone || r.place.away).map(r => ({ ...rowOf(r.place, spot, now), k: r.place.key, clips: r.clips })).sort((a, b) => a.rank - b.rank || Math.min(20, Math.ceil(a.mi / 0.5)) - Math.min(20, Math.ceil(b.mi / 0.5)) || b.clips[0].at - a.clips[0].at)
}
/** The demo places still shown, in Watch order, your own practice clips first in theirs. lead = you made one since the app was opened: show it before the real rows.
 *  d = useDemo(), places = the demo places left (demoPlaces in the store). -> [{ k, place, clips, demo: true, lead }] */
export function demoRows(d, places, who = null) {
  return places.map(place => { const own = who ? [] : d.mine.filter(c => c.place_id === place.id), clips = [...own, ...d.clips.filter(c => c.place_id === place.id && (!who || who(c.user_id)))]; return { k: place.key, place, clips, demo: true, lead: own.some(c => c.fresh) } }).filter(r => r.clips.length)
}
