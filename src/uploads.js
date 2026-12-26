// uploads.js — clips on their way up. Jobs are kept on the phone (IndexedDB) until the server has them, so switching
// tabs, losing signal or closing the app never loses a clip. job = { id, me, key, place, kind, blob, type, ext, poster, dish, caption, state, pct, msg }
//   raw = the clip as it was filmed, while it is not small yet (pressed Post before the phone was done): then blob is still empty, and the work goes on here.
//   state: 'small' making it small | 'up' uploading | 'stuck' failed, can be tried again | gone from the list = it is on the server. thumb = a picture for the bar.
import { addClip, deleteClip, noNet, removeFile, uploadFile } from './db.js'
import { flags } from './db/flags.js'
import { isDemo } from './demo.js'

const DB = 'scrollbite-uploads', T = 'jobs'
const open = () => new Promise((ok, no) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(T, { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
const tx = async (mode, fn) => { const d = await open(); try { return await new Promise((ok, no) => { const t = d.transaction(T, mode), q = fn(t.objectStore(T)); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); t.onabort = t.onerror }) } finally { d.close() } }
const store = { put: j => tx('readwrite', s => s.put(j)).catch(() => {}), del: id => tx('readwrite', s => s.delete(id)).catch(() => {}), all: () => tx('readonly', s => s.getAll()).catch(() => []), clear: () => tx('readwrite', s => s.clear()).catch(() => {}) }

let jobs = [], ears = new Set(), hooks = {}
const tell = () => { jobs = [...jobs]; ears.forEach(f => f()) }, kept = j => { const { state: _s, pct: _p, msg: _m, thumb: _t, soft: _o, ...x } = j; return x } // eslint-disable-line no-unused-vars -- what goes into the phone's storage
const pic = j => { try { const b = j.poster || (j.kind === 'image' ? j.blob : null); return b ? URL.createObjectURL(b) : null } catch { return null } }, unpic = j => j?.thumb && setTimeout(() => URL.revokeObjectURL(j.thumb), 4000)
const patch = (id, p) => { jobs = jobs.map(j => (j.id === id ? { ...j, ...p } : j)); tell() }
export const subscribe = f => { ears.add(f); return () => ears.delete(f) }
export const snapshot = () => jobs
export const setHooks = h => { hooks = h } // { ensure(place) -> db id, done(job) }

const running = new Set(), begun = new Map() // begun: the shrinking that the Post screen started and handed over
const there = id => jobs.some(x => x.id === id), cuts = new Map(), asked = new Set(), leaving = new Set() // cuts: what stops an upload that is running. asked: the server may have the clip already, so its files are left alone. leaving: being deleted right now, so nothing sends it again
// What only the connection stopped goes on by itself, a little later every time. While the app is away it waits: again() below covers the return.
const WAITS = [3e3, 1e4, 3e4, 6e4], tries = new Map(), calm = id => { clearTimeout(tries.get(id)?.t); tries.delete(id) }
const later = id => { const n = tries.get(id)?.n || 0; clearTimeout(tries.get(id)?.t); tries.set(id, { n: n + 1, t: setTimeout(() => { if (!document.hidden) run(id) }, WAITS[Math.min(n, 3)]) }) }
async function small(j) {
  patch(j.id, { state: 'small', msg: '', pct: begun.get(j.id)?.pct || 0 })
  const { begin } = await import('./media.js'); if (!there(j.id)) return null
  const work = begun.get(j.id) || begin(j.raw), off = work.on(p => patch(j.id, { pct: p })); begun.set(j.id, work)
  try { const m = await work.done, next = { ...j, kind: m.kind, blob: m.blob, type: m.type, ext: m.ext, poster: m.poster, raw: null }; if (!there(j.id)) return null; next.thumb = pic(next); patch(j.id, next); await store.put(kept(next)); return next } catch (e) { throw Object.assign(new Error(e.message), { code: e.code === 'stopped' ? 'stopped' : 'media' }) } finally { off(); begun.delete(j.id) }
}
async function run(id) {
  let j = jobs.find(x => x.id === id); if (!j || running.has(id) || leaving.has(id)) return
  running.add(id); clearTimeout(tries.get(id)?.t); const cut = new AbortController(); cuts.set(id, cut)
  // Deleted, or signed out, while it was going up: nothing is published, and what went up goes away again.
  const went = [], over = () => { if (there(id) && !leaving.has(id)) return false; if (!asked.has(id)) went.splice(0).forEach(f => removeFile('clips', f)); return true }
  try {
    if (!j.blob && j.raw) { j = await small(j); if (!j) return }
    patch(id, { state: 'up', msg: '', pct: 0 })
    const placeId = await hooks.ensure(j.place), path = `${j.me}/${j.id}.${j.ext}`, cover = j.poster ? `${j.me}/${j.id}-cover.jpg` : null
    if (over()) return
    if (cover) { await uploadFile('clips', cover, j.poster, 'image/jpeg', null, cut.signal); went.push(cover); if (over()) return }
    let last = 0
    await uploadFile('clips', path, j.blob, j.type, p => { if (p - last > 0.01 || p === 1) { last = p; patch(id, { pct: p }) } }, cut.signal)
    went.push(path); if (over()) return
    asked.add(id)
    await addClip({ id: j.id, user_id: j.me, place_id: placeId, kind: j.kind, media_path: path, ...(cover && { poster_path: cover }), ...(j.dish && { dish: j.dish }), ...(j.caption && { caption: j.caption }) })
    calm(id); asked.delete(id); unpic(jobs.find(x => x.id === id)); await store.del(id); jobs = jobs.filter(x => x.id !== id); tell(); hooks.done?.(j)
  } catch (e) {
    if (over()) return
    if (e.code === 'media') { patch(id, { state: 'stuck', soft: false, msg: e.message }); return }
    const denied = e.code === '42501' || e.status === 403, paused = denied && !(await flags()).posting // Rafael's red switch looks like any other "no"
    const soft = !denied && !['big', 'type', 'auth'].includes(e.code)
    patch(id, { state: 'stuck', soft, msg: paused ? 'Posting is paused for everyone right now. Your clip is safe on this phone.' : denied ? `Check in at ${j.place.name} first, then try again.` : e.code === 'big' ? 'The server says this clip is too big.' : e.code === 'type' ? 'The server does not take this kind of video.' : e.code === 'auth' ? 'Sign in again, then try again.' : 'It did not go through. It is safe on this phone.' })
    if (soft && noNet(e)) later(id) // only a dropped connection. When the server said no, sending the whole clip again every minute would only burn data
  } finally { running.delete(id); cuts.delete(id) }
}
/** work = begin(file) of media.js when the clip is not ready yet: job.raw is the file then, and nobody has to wait on the Post screen. */
export async function enqueue(job, work = null) {
  if (isDemo(job.place)) throw new Error('demo stays on this phone'); if (work) begun.set(job.id, work)
  jobs = [...jobs, { ...job, state: job.blob ? 'up' : 'small', pct: work?.pct || 0, msg: '', thumb: pic(job) }]; tell(); const saved = store.put(kept(job)); run(job.id); await saved
}
/** How many of this account's clips are still on their way. */
export const waiting = me => jobs.filter(j => j.me === me).length
export const retry = run
/** Delete one instead of posting it. The server may have it from an earlier try: then it goes there first. -> false when that did not work, and the clip stays here. */
export const drop = async id => {
  const j = jobs.find(x => x.id === id); calm(id); if (leaving.has(id)) return true
  if (j?.ext && asked.has(id)) {
    leaving.add(id); cuts.get(id)?.abort()
    try { await deleteClip({ id, media_path: `${j.me}/${id}.${j.ext}`, poster_path: j.poster ? `${j.me}/${id}-cover.jpg` : null }) } catch { patch(id, { state: 'stuck', soft: false, msg: 'It may be posted already. Try again when you have signal.' }); return false } finally { leaving.delete(id) } // soft: false = you wanted it gone, so it is not sent again by itself
  }
  cuts.get(id)?.abort(); begun.get(id)?.stop(); begun.delete(id); unpic(jobs.find(j => j.id === id)); jobs = jobs.filter(j => j.id !== id); tell(); await store.del(id); asked.delete(id); return true
}
export const wipe = async () => { [...tries.keys()].forEach(calm); jobs = []; cuts.forEach(c => c.abort()); begun.forEach(w => w.stop()); begun.clear(); tell(); await store.clear() }
/** Clips left over from last time for this account: pick up where they stopped. */
export async function resume(me) { const old = (await store.all()) || []; const mine = old.filter(j => j.me === me && !jobs.some(x => x.id === j.id)); if (!mine.length) return; mine.forEach(j => asked.add(j.id)); jobs = [...jobs, ...mine.map(j => ({ ...j, state: 'up', pct: 0, msg: '', thumb: pic(j) }))]; tell(); mine.forEach(j => run(j.id)) }
// Back online, or back in the app: what only the connection stopped goes on by itself.
const again = () => jobs.filter(j => j.state === 'stuck' && j.soft !== false).forEach(j => run(j.id))
if (typeof addEventListener === 'function') { addEventListener('online', again); document.addEventListener('visibilitychange', () => { if (!document.hidden) again() }) }
