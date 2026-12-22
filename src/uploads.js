// uploads.js — clips on their way up. Jobs are kept on the phone (IndexedDB) until the server has them, so switching
// tabs, losing signal or closing the app never loses a clip. job = { id, me, key, place, kind, blob, type, ext, poster, dish, caption, state, pct, msg }
//   state: 'up' uploading | 'stuck' failed, can be tried again | gone from the list = it is on the server.
import { addClip, uploadFile } from './db.js'
import { flags } from './db/account.js'
import { isDemo } from './demo.js'

const DB = 'scrollbite-uploads', T = 'jobs'
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(T, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const tx = async (mode, fn) => { const d = await open(); try { return await new Promise((ok, no) => { const t = d.transaction(T, mode), q = fn(t.objectStore(T)); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = t.onerror }) } finally { d.close() } }
const store = { put: j => tx('readwrite', s => s.put(j)).catch(() => {}), del: id => tx('readwrite', s => s.delete(id)).catch(() => {}), all: () => tx('readonly', s => s.getAll()).catch(() => []), clear: () => tx('readwrite', s => s.clear()).catch(() => {}) }

let jobs = [], ears = new Set(), hooks = {}
const tell = () => { jobs = [...jobs]; ears.forEach(f => f()) }
const patch = (id, p) => { jobs = jobs.map(j => (j.id === id ? { ...j, ...p } : j)); tell() }
export const subscribe = f => { ears.add(f); return () => ears.delete(f) }
export const snapshot = () => jobs
export const setHooks = h => { hooks = h } // { ensure(place) -> db id, done(job) }

const running = new Set()
async function run(id) {
  const j = jobs.find(x => x.id === id); if (!j || running.has(id)) return
  running.add(id); patch(id, { state: 'up', msg: '', pct: 0 })
  try {
    const placeId = await hooks.ensure(j.place), path = `${j.me}/${j.id}.${j.ext}`, cover = j.poster ? `${j.me}/${j.id}-cover.jpg` : null
    if (cover) await uploadFile('clips', cover, j.poster, 'image/jpeg')
    let last = 0
    await uploadFile('clips', path, j.blob, j.type, p => { if (p - last > 0.01 || p === 1) { last = p; patch(id, { pct: p }) } })
    await addClip({ id: j.id, user_id: j.me, place_id: placeId, kind: j.kind, media_path: path, ...(cover && { poster_path: cover }), ...(j.dish && { dish: j.dish }), ...(j.caption && { caption: j.caption }) })
    await store.del(id); jobs = jobs.filter(x => x.id !== id); tell(); hooks.done?.(j)
  } catch (e) {
    const denied = e.code === '42501' || e.status === 403, paused = denied && !(await flags()).posting // Rafael's red switch looks like any other "no"
    patch(id, { state: 'stuck', msg: paused ? 'Posting is paused for everyone right now. Your clip is safe on this phone.' : denied ? `Check in at ${j.place.name} first, then try again.` : e.code === 'big' ? 'The server says this clip is too big.' : e.code === 'type' ? 'The server does not take this kind of video.' : e.code === 'auth' ? 'Sign in again, then try again.' : 'It did not go through. It is safe on this phone.' })
  } finally { running.delete(id) }
}
export async function enqueue(job) { if (isDemo(job.place)) throw new Error('demo stays on this phone'); jobs = [...jobs, { ...job, state: 'up', pct: 0, msg: '' }]; tell(); await store.put(job); run(job.id) }
/** How many of this account's clips are still on their way. */
export const waiting = me => jobs.filter(j => j.me === me).length
export const retry = run
export const drop = async id => { jobs = jobs.filter(j => j.id !== id); tell(); await store.del(id) }
export const wipe = async () => { jobs = []; tell(); await store.clear() }
/** Clips left over from last time for this account: pick up where they stopped. */
export async function resume(me) { const old = (await store.all()) || []; const mine = old.filter(j => j.me === me && !jobs.some(x => x.id === j.id)); if (!mine.length) return; jobs = [...jobs, ...mine.map(j => ({ ...j, state: 'up', pct: 0, msg: '' }))]; tell(); mine.forEach(j => run(j.id)) }
if (typeof addEventListener === 'function') addEventListener('online', () => jobs.filter(j => j.state === 'stuck').forEach(j => run(j.id)))
