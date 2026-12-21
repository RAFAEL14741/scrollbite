// feed.js — small helpers over the clips the server sent.
import { fileUrl } from './db'
import { byDbId } from './places'
export const mediaUrl = c => fileUrl('clips', c.media_path)
export const coverUrl = c => fileUrl('clips', c.poster_path || (c.kind === 'image' ? c.media_path : null))
/** Clips you may see (nobody you blocked), whose place is known. Newest first. */
export const visible = (feed, blocks) => (feed || []).filter(c => !blocks[c.user_id] && byDbId(c.place_id))
/** The newest cover for each place: { placeId: url } */
export const covers = clips => { const o = {}; clips.forEach(c => { if (!o[c.place_id]) { const u = coverUrl(c); if (u) o[c.place_id] = u } }); return o }
export const byPlace = clips => { const m = new Map(); clips.forEach(c => { if (!m.has(c.place_id)) m.set(c.place_id, []); m.get(c.place_id).push(c) }); return [...m].map(([id, list]) => ({ place: byDbId(id), clips: list })) }
