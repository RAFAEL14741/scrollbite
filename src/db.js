// db.js — the ONE place that talks to the server (Supabase). Row rules on the server decide what is allowed; this file
// only asks. Every function throws on failure, so a screen can never show a success that did not happen.
import { AuthClient } from '@supabase/auth-js'
import { PostgrestClient } from '@supabase/postgrest-js'
import { isDemo, isDemoName } from './demo.js'

const URL_ = import.meta.env?.VITE_SB_URL || 'https://oawndumyoobvmcrxldpj.supabase.co'
const KEY = 'sb_publishable_kTNPv7ilR9waFvaWrbpHnw_CgDV00Fp' // public by design
// The same client supabase-js makes, without realtime, storage and the rest we do not use (they were a third of its weight).
const auth = new AuthClient({ url: URL_ + '/auth/v1', headers: { apikey: KEY, Authorization: `Bearer ${KEY}` }, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'scrollbite-auth' })
const withKey = async (input, init = {}) => { const h = new Headers(init.headers); h.set('apikey', KEY); const { data } = await auth.getSession(); h.set('Authorization', `Bearer ${data.session?.access_token || KEY}`); return fetch(input, { ...init, headers: h }) }
const rest = new PostgrestClient(URL_ + '/rest/v1', { fetch: withKey })
const file = async (method, path, body) => { const r = await withKey(`${URL_}/storage/v1/object/${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const j = await r.json().catch(() => null); return r.ok ? { data: j, error: null } : { data: null, error: Object.assign(new Error(j?.message || 'storage ' + r.status), { status: r.status }) } }
export const sb = { auth, from: t => rest.from(t), rpc: (f, a) => rest.rpc(f, a),
  storage: { from: b => ({ remove: prefixes => file('DELETE', b, { prefixes }), list: (prefix, o) => file('POST', 'list/' + b, { prefix, limit: 100, offset: 0, sortBy: { column: 'name', order: 'asc' }, ...o }) }) } }

const must = async q => { const { data, error, status } = await q; if (error) { const e = new Error(error.message || 'failed'); e.code = error.code; e.status = status; throw e } return data }
const dup = e => e.code === '23505' // already there: for a like, a save or a follow that is the result we wanted
const add = async q => { try { await must(q) } catch (e) { if (!dup(e)) throw e } }
// The demo never leaves the phone. Every function here that takes an id asks this first, and a demo id is an error, not a request.
const real = (...x) => { if (x.some(isDemo)) throw Object.assign(new Error('demo stays on this phone'), { code: 'demo' }) }
/** One honest line for a failed call. */
export const why = (e, what) => (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|abort/i.test(e?.message || '') ? `No connection. ${what}` : what
export const fileUrl = (bucket, path) => (path ? `${URL_}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}` : null)

// ---- account
async function account(body) {
  const r = await withKey(URL_ + '/functions/v1/account', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new Error('network') })
  const j = await r.json().catch(() => null); return j && (r.ok || 'ok' in j) ? j : { ok: false, reason: 'server' }
}
let fresh = '' // the name of who has just joined, for the welcome
export const join = async f => { const r = await account({ action: 'join', ...f, age13: true }); if (r?.ok) fresh = f.name; return r }
/** The name of who has just joined, once. '' for someone who only signed in. */
export const justJoined = () => { const n = fresh; fresh = ''; return n }
export const signIn = async (email, password) => { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) { const e = new Error(error.message); e.status = error.status; throw e } }
export const signOut = () => sb.auth.signOut({ scope: 'local' })
export const deleteAccount = async () => { const r = await account({ action: 'delete' }); if (!r?.ok) throw new Error('delete failed') }

// Forgotten password: the owner makes a one-time link (24 hours) and sends it. No email service needed.
export const resetLink = user => account({ action: 'resetlink', user })
export const setPassword = (token, password) => account({ action: 'reset', token, password })

// ---- the owner's page. The server refuses everyone else.
export const ownerDesk = () => must(sb.rpc('owner_desk'))
export const ownerAct = (what, kind, id) => must(sb.rpc('owner_act', { p_do: what, p_kind: kind, p_id: id }))
export const ownerInvite = (label, max = 15) => must(sb.rpc('owner_invite', { p_label: label, p_max: max }))
export const ownerInviteOff = code => must(sb.rpc('owner_invite_off', { p_code: code }))
// Deleting files needs a server rule that may not be there yet. Then storage says "fine" and deletes nothing, so what came back is counted
// and the rest is looked up at its public address (a file that was already gone is fine).
// -> true when all of them are gone.
async function drop(bucket, paths) {
  const l = [...new Set(paths.filter(Boolean))]; if (!l.length) return true
  const { data, error } = await sb.storage.from(bucket).remove(l); if (error) throw error
  if ((data || []).length >= l.length) return true
  return (await Promise.all(l.map(p => fetch(`${fileUrl(bucket, p)}?gone=${Date.now()}`, { method: 'HEAD' }).then(r => !r.ok, () => false)))).every(Boolean)
}
/** Everything in one person's folder. known = there should be files, so an empty answer means we may not look. */
async function dropFolder(bucket, id, known) {
  for (let i = 0; i < 20; i++) {
    const { data, error } = await sb.storage.from(bucket).list(id, { limit: 100 }); if (error) throw error
    const l = (data || []).map(f => `${id}/${f.name}`); if (!l.length) return i > 0 || !known
    if (!await drop(bucket, l)) return false
  }
  return false
}
const safe = p => p.then(x => x, () => false)
/** Take a reported clip, comment or rating down: hidden first, then its files are deleted, for good. r = a row from ownerDesk().reports.
 *  -> { ok: true, files: true | false }. files false = it is hidden, but the file is still on the server: call it again. */
export async function ownerTakeDown(r) { await ownerAct('hide', r.kind, r.id); return { ok: true, files: r.kind !== 'clip' || await safe(drop('clips', [r.media_path, r.poster_path])) } }
/** Remove a person: out at once, then all their clips, photos and profile pictures are deleted, for good. report = the row it came from, if any.
 *  has = { clips, photo } what the desk says they have. Same answer as ownerTakeDown. */
export async function ownerRemovePerson(id, { report = null, clips = 0, photo = null } = {}) {
  if (report && report.kind !== 'person') await ownerAct('hide', report.kind, report.id)
  await ownerAct('ban', 'person', id)
  const [a, b] = await Promise.all([safe(dropFolder('clips', id, clips > 0 || !!report?.media_path)), safe(dropFolder('avatars', id, !!photo))]); return { ok: true, files: a && b }
}
/** Remove a place with everything posted there (new on the server: may fail until the database update is run). */
export async function ownerPlaceOff(id) {
  real(id); const l = await getClips('place_id', id); await must(sb.rpc('owner_place_off', { p_id: id }))
  return { ok: true, files: await safe(drop('clips', l.flatMap(c => [c.media_path, c.poster_path]))) }
}
// The switch for the demo. The server may not know it yet, or not answer: null = unknown, the phone keeps its last answer.
let asked = true
export async function demoOn() {
  if (!asked) return null
  if (globalThis.sbEarly?.demo) { const v = await early('demo', () => null); if (typeof v === 'boolean') return v }
  try {
    const { data, error, status } = await Promise.race([sb.rpc('demo_on'), new Promise(ok => setTimeout(() => ok({ error: true }), 2500))])
    if (error) { if (status === 404) asked = false; return null } // no such function: do not ask again this visit
    return typeof data === 'boolean' ? data : null
  } catch { return null }
}
export const ownerDemo = async on => { await must(sb.rpc('owner_demo', { p_on: on })); asked = true }

// ---- people
const PCOLS = 'id,username,name,photo_path'
export const getMe = id => must(sb.from('profiles').select(PCOLS + ',is_admin').eq('id', id).maybeSingle())
export const getPeople = async all => { const ids = all.filter(i => !isDemo(i)); return ids.length ? must(sb.from('profiles').select(PCOLS).in('id', ids)) : [] }
export const getByUsername = async u => (isDemoName(u) ? null : must(sb.from('profiles').select(PCOLS).eq('username', u).maybeSingle()))
export const searchPeople = q => { const t = q.toLowerCase().replace(/[^a-z0-9.]/g, ''); return t && !isDemoName(t) ? must(sb.from('profiles').select(PCOLS).ilike('username', t + '%').order('username').limit(12)) : Promise.resolve([]) }
export const updateMe = (id, patch) => must(sb.from('profiles').update(patch).eq('id', id))
export const getFollows = me => must(sb.from('follows').select('follower,followee').or(`follower.eq.${me},followee.eq.${me}`))
export const follow = async (me, id) => { real(id); await add(sb.from('follows').insert({ follower: me, followee: id })) }
export const unfollow = async (me, id) => { real(id); await must(sb.from('follows').delete().eq('follower', me).eq('followee', id)) }
export const getBlocks = me => must(sb.from('blocks').select('blocked').eq('blocker', me))
export const block = async (me, id) => { real(id); await add(sb.from('blocks').insert({ blocker: me, blocked: id })) }
export const unblock = async (me, id) => { real(id); await must(sb.from('blocks').delete().eq('blocker', me).eq('blocked', id)) }

// ---- places
const COLS = 'id,osm_id,name,cuisine,kind,street,area,lat,lng,hours,website,phone'
const early = (k, ask) => { const p = globalThis.sbEarly?.[k]; if (!p) return ask(); delete globalThis.sbEarly[k]; return p.catch(ask) } // asked by index.html before this file was here
export const getPlaces = () => early('places', () => must(sb.from('places').select(COLS).limit(1000)))
export const getPlaceByOsm = osm => must(sb.from('places').select(COLS).eq('osm_id', osm).maybeSingle())
export const getPlaceById = async id => (isDemo(id) ? null : must(sb.from('places').select(COLS).eq('id', id).maybeSingle()))
// Hours, website and phone are never sent: a tester could point a real shop's "Call" somewhere else. OpenStreetMap fills them in.
// Two people can add the same shop in the same second: whoever is second reads the first one's row.
export async function addPlace(me, p) {
  real(p); const row = { created_by: me }; COLS.split(',').slice(1).filter(c => !['hours', 'website', 'phone'].includes(c)).forEach(c => { if (p[c] != null) row[c] = p[c] })
  try { return await must(sb.from('places').insert(row).select(COLS).single()) } catch (e) { if (!dup(e)) throw e; const x = await getPlaceByOsm(p.osm_id); if (!x) throw e; return x }
}

// ---- clips
const clip = x => ({ id: x.id, user_id: x.user_id, place_id: x.place_id, kind: x.kind, media_path: x.media_path, poster_path: x.poster_path, dish: x.dish, caption: x.caption, at: Date.parse(x.created_at), likes: x.like_count || 0, comments: x.comment_count || 0, author: { id: x.user_id, username: x.username, name: x.name, photo_path: x.photo_path } })
export const getFeed = async () => (await must(sb.from('feed').select('*').order('created_at', { ascending: false }).limit(200))).map(clip)
export const getClips = async (col, id) => { real(id); return (await must(sb.from('feed').select('*').eq(col, id).order('created_at', { ascending: false }).limit(60))).map(clip) }
// Signed out: the same clips and ratings, through two read-only functions. Food, not people: no names, and days instead of times
// (dayOnly in feed.js). anon: true on the row. The server will do the same; until then the names stop here.
const nobody = x => ({ ...x, username: null, name: 'A member', photo_path: null })
export const guestFeed = async () => (await early('feed', () => must(sb.rpc('guest_feed')))).map(x => { const c = clip(nobody(x)); return { ...c, anon: true, author: { ...c.author, anon: true } } })
export const guestReviews = async id => { real(id); return (await must(sb.rpc('guest_reviews', { p_place: id }))).map(r => ({ ...nobody(r), anon: true })) }
export const addClip = async row => { real(row.id, row.place_id); await add(sb.from('clips').insert(row)) }
export async function deleteClip(c) {
  real(c)
  await must(sb.from('clips').delete().eq('id', c.id))
  const files = [...new Set([c.media_path, c.poster_path].filter(Boolean))]; if (!await safe(drop('clips', files))) await safe(drop('clips', files)) // one more try. The clip itself is gone either way
}
export const getLikes = me => must(sb.from('likes').select('clip_id').eq('user_id', me))
export const like = async (me, id) => { real(id); await add(sb.from('likes').insert({ user_id: me, clip_id: id })) }
export const unlike = async (me, id) => { real(id); await must(sb.from('likes').delete().eq('user_id', me).eq('clip_id', id)) }
export const getComments = async id => { real(id); return must(sb.from('comments').select('id,user_id,body,created_at').eq('clip_id', id).order('created_at', { ascending: true }).limit(200)) }
export const addComment = async (me, id, body) => { real(id); await must(sb.from('comments').insert({ user_id: me, clip_id: id, body })) }
export const deleteComment = async id => { real(id); await must(sb.from('comments').delete().eq('id', id)) }

// ---- saves, check-ins, reviews
export const getSaves = me => must(sb.from('saves').select('place_id').eq('user_id', me))
export const save = async (me, id) => { real(id); await add(sb.from('saves').insert({ user_id: me, place_id: id })) }
export const unsave = async (me, id) => { real(id); await must(sb.from('saves').delete().eq('user_id', me).eq('place_id', id)) }
export const getCheckins = () => must(sb.from('checkins').select('user_id,place_id,created_at').order('created_at', { ascending: false }).limit(300))
export const checkIn = async (id, g) => { real(id); return must(sb.rpc('check_in', { p_place: id, p_lat: g.lat, p_lng: g.lng, p_accuracy: g.accuracy })) }
/** Your own ratings: [{ place_id, stars, body }]. */
export const getMyReviews = me => must(sb.from('reviews').select('place_id,stars,body').eq('user_id', me))
export const getReviews = async id => { real(id); return must(sb.from('reviews').select('id,user_id,stars,body,created_at').eq('place_id', id).order('created_at', { ascending: false }).limit(200)) }
export async function addReview(me, id, stars, body) {
  real(id)
  try { await must(sb.from('reviews').insert({ user_id: me, place_id: id, stars, body })) } catch (e) { if (!dup(e)) throw e; await must(sb.from('reviews').update({ stars, body }).eq('user_id', me).eq('place_id', id)) }
}
export const deleteReview = async (me, id) => { real(id); await must(sb.from('reviews').delete().eq('user_id', me).eq('place_id', id)) }

// ---- sends, reports, feedback, events
export const getSends = me => must(sb.from('sends').select('id,from_id,to_id,place_id,clip_id,note,answer,created_at').or(`from_id.eq.${me},to_id.eq.${me}`).order('created_at', { ascending: false }).limit(60))
export const send = async row => { real(row.to_id, row.place_id, row.clip_id); await must(sb.from('sends').insert(row)) }
export const answer = async (id, a) => { real(id); await must(sb.from('sends').update({ answer: a }).eq('id', id)) }
export const report = async row => { real(...Object.entries(row).filter(([k]) => k !== 'reason').map(([, v]) => v)); await must(sb.from('reports').insert(row)) }
export const feedback = (me, body, screen) => must(sb.from('feedback').insert({ user_id: me, body, screen }))
// Events never get in the way: no waiting, no error on screen.
export const log = (me, kind, place_id = null, clip_id = null) => { if (me && !isDemo(place_id) && !isDemo(clip_id)) sb.from('events').insert({ user_id: me, kind, ...(place_id && { place_id }), ...(clip_id && { clip_id }) }).then(() => {}, () => {}) }

// ---- files. XMLHttpRequest because fetch cannot report upload progress.
export async function uploadFile(bucket, path, blob, type, onProgress) {
  const { data } = await sb.auth.getSession(), token = data.session?.access_token; if (!token) throw Object.assign(new Error('signed out'), { code: 'auth' })
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest()
    x.open('POST', `${URL_}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`)
    x.setRequestHeader('authorization', `Bearer ${token}`); x.setRequestHeader('apikey', KEY); x.setRequestHeader('content-type', type); x.setRequestHeader('cache-control', 'max-age=3600')
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(e.loaded / e.total)
    x.onload = () => {
      if (x.status >= 200 && x.status < 300) return ok()
      if (/Duplicate|already exists/i.test(x.responseText)) return ok() // an earlier try got through before the connection dropped
      no(Object.assign(new Error(`upload ${x.status}`), { code: x.status === 413 || /too large|exceeded/i.test(x.responseText) ? 'big' : x.status === 415 || /mime/i.test(x.responseText) ? 'type' : 'server' }))
    }
    x.onerror = () => no(new Error('network')); x.ontimeout = x.onerror; x.timeout = 180000
    x.send(blob)
  })
}
export const removeFile = (bucket, path) => sb.storage.from(bucket).remove([path]).catch(() => {})
