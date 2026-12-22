// removal.js — which clip somebody wants gone, on the way to /help/remove. Kept for this visit, so a reload does not lose it.
const K = 'sb-remove', DONE = 'sb-removals'
/** Open the page with this clip filled in. Works signed out. */
export function takeDown(nav, clip, place) { try { sessionStorage.setItem(K, JSON.stringify(clip ? { id: clip.id, dish: clip.dish || '', cover: clip.cover, poster_path: clip.poster_path, media_path: clip.media_path, kind: clip.kind, place: place?.name || '' } : null)) } catch { /* they can describe it */ } nav('/help/remove') }
export const target = () => { try { return JSON.parse(sessionStorage.getItem(K) || 'null') } catch { return null } }
export const clearTarget = () => { try { sessionStorage.removeItem(K) } catch { /* blocked */ } }
/** The last number somebody got here, so it is not lost with the page. */
export const lastNumber = () => { try { return JSON.parse(localStorage.getItem(DONE) || 'null') } catch { return null } }
export const keepNumber = n => { try { localStorage.setItem(DONE, JSON.stringify({ n, at: Date.now() })) } catch { /* it is on the screen */ } }
// The app's own email address. Rafael makes it (5-backend.md 2.1). Until then it is empty and no page shows one.
export const CONTACT = ''
