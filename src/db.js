// db.js — the ONE place that talks to the server (Supabase). Row rules on the server decide what is allowed; this file
// only asks. Every function throws on failure, so a screen can never show a success that did not happen.
import { createClient } from '@supabase/supabase-js'

const URL_ = import.meta.env.VITE_SB_URL || 'https://oawndumyoobvmcrxldpj.supabase.co'
const KEY = 'sb_publishable_kTNPv7ilR9waFvaWrbpHnw_CgDV00Fp' // public by design
export const sb = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'scrollbite-auth' } })

const must = async q => { const { data, error, status } = await q; if (error) { const e = new Error(error.message || 'failed'); e.code = error.code; e.status = status; throw e } return data }
const dup = e => e.code === '23505' // already there: for a like, a save or a follow that is the result we wanted
const add = async q => { try { await must(q) } catch (e) { if (!dup(e)) throw e } }
/** One honest line for a failed call. */
export const why = (e, what) => (typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|abort/i.test(e?.message || '') ? `No connection. ${what}` : what
export const fileUrl = (bucket, path) => (path ? `${URL_}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}` : null)

// ---- account
async function account(body) {
  const { data, error } = await sb.functions.invoke('account', { body })
  if (!error) return data
  if (error.context?.json) { try { const j = await error.context.json(); if (j && 'ok' in j) return j } catch { /* not ours */ } return { ok: false, reason: 'server' } }
  throw new Error('network')
}
export const join = f => account({ action: 'join', ...f, age13: true })
export const signIn = async (email, password) => { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) { const e = new Error(error.message); e.status = error.status; throw e } }
export const signOut = () => sb.auth.signOut({ scope: 'local' })
export const deleteAccount = async () => { const r = await account({ action: 'delete' }); if (!r?.ok) throw new Error('delete failed') }

// Forgotten password: the owner makes a one-time link (24 hours) and sends it. No email service needed.
export const resetLink = user => account({ action: 'resetlink', user })
export const setPassword = (token, password) => account({ action: 'reset', token, password })

// ---- the owner's page. The server refuses everyone else.
export const ownerDesk = () => must(sb.rpc('owner_desk'))
export const ownerAct = (what, kind, id) => must(sb.rpc('owner_act', { p_do: what, p_kind: kind, p_id: id }))
export const ownerInvite = (label, max) => must(sb.rpc('owner_invite', { p_label: label, p_max: max }))
export const ownerInviteOff = code => must(sb.rpc('owner_invite_off', { p_code: code }))

// ---- people
const PCOLS = 'id,username,name,photo_path'
export const getMe = id => must(sb.from('profiles').select(PCOLS + ',is_admin').eq('id', id).maybeSingle())
export const getPeople = ids => (ids.length ? must(sb.from('profiles').select(PCOLS).in('id', ids)) : Promise.resolve([]))
export const getByUsername = u => must(sb.from('profiles').select(PCOLS).eq('username', u).maybeSingle())
export const searchPeople = q => { const t = q.toLowerCase().replace(/[^a-z0-9.]/g, ''); return t ? must(sb.from('profiles').select(PCOLS).ilike('username', t + '%').order('username').limit(12)) : Promise.resolve([]) }
export const updateMe = (id, patch) => must(sb.from('profiles').update(patch).eq('id', id))
export const getFollows = me => must(sb.from('follows').select('follower,followee').or(`follower.eq.${me},followee.eq.${me}`))
export const follow = (me, id) => add(sb.from('follows').insert({ follower: me, followee: id }))
export const unfollow = (me, id) => must(sb.from('follows').delete().eq('follower', me).eq('followee', id))
export const getBlocks = me => must(sb.from('blocks').select('blocked').eq('blocker', me))
export const block = (me, id) => add(sb.from('blocks').insert({ blocker: me, blocked: id }))
export const unblock = (me, id) => must(sb.from('blocks').delete().eq('blocker', me).eq('blocked', id))

// ---- places
const COLS = 'id,osm_id,name,cuisine,kind,street,area,lat,lng,hours,website,phone'
export const getPlaces = () => must(sb.from('places').select(COLS).limit(1000))
export const getPlaceByOsm = osm => must(sb.from('places').select(COLS).eq('osm_id', osm).maybeSingle())
export const getPlaceById = id => must(sb.from('places').select(COLS).eq('id', id).maybeSingle())
// Two people can add the same shop in the same second: whoever is second reads the first one's row.
export async function addPlace(me, p) {
  const row = { created_by: me }; COLS.split(',').slice(1).forEach(c => { if (p[c] != null) row[c] = p[c] })
  try { return await must(sb.from('places').insert(row).select(COLS).single()) } catch (e) { if (!dup(e)) throw e; const x = await getPlaceByOsm(p.osm_id); if (!x) throw e; return x }
}

// ---- clips
const clip = x => ({ id: x.id, user_id: x.user_id, place_id: x.place_id, kind: x.kind, media_path: x.media_path, poster_path: x.poster_path, dish: x.dish, caption: x.caption, at: Date.parse(x.created_at), likes: x.like_count || 0, comments: x.comment_count || 0, author: { id: x.user_id, username: x.username, name: x.name, photo_path: x.photo_path } })
export const getFeed = async () => (await must(sb.from('feed').select('*').order('created_at', { ascending: false }).limit(200))).map(clip)
export const getClips = async (col, id) => (await must(sb.from('feed').select('*').eq(col, id).order('created_at', { ascending: false }).limit(60))).map(clip)
// Signed out: the same clips and ratings, through two read-only functions.
export const guestFeed = async () => (await must(sb.rpc('guest_feed'))).map(clip)
export const guestReviews = id => must(sb.rpc('guest_reviews', { p_place: id }))
export const addClip = row => add(sb.from('clips').insert(row))
export async function deleteClip(c) {
  await must(sb.from('clips').delete().eq('id', c.id))
  const files = [...new Set([c.media_path, c.poster_path].filter(Boolean))]; if (files.length) await sb.storage.from('clips').remove(files).catch(() => {}) // the clip is gone either way
}
export const getLikes = me => must(sb.from('likes').select('clip_id').eq('user_id', me))
export const like = (me, id) => add(sb.from('likes').insert({ user_id: me, clip_id: id }))
export const unlike = (me, id) => must(sb.from('likes').delete().eq('user_id', me).eq('clip_id', id))
export const getComments = id => must(sb.from('comments').select('id,user_id,body,created_at').eq('clip_id', id).order('created_at', { ascending: true }).limit(200))
export const addComment = (me, id, body) => must(sb.from('comments').insert({ user_id: me, clip_id: id, body }))
export const deleteComment = id => must(sb.from('comments').delete().eq('id', id))

// ---- saves, check-ins, reviews
export const getSaves = me => must(sb.from('saves').select('place_id').eq('user_id', me))
export const save = (me, id) => add(sb.from('saves').insert({ user_id: me, place_id: id }))
export const unsave = (me, id) => must(sb.from('saves').delete().eq('user_id', me).eq('place_id', id))
export const getCheckins = () => must(sb.from('checkins').select('user_id,place_id,created_at').order('created_at', { ascending: false }).limit(300))
export const checkIn = (id, g) => must(sb.rpc('check_in', { p_place: id, p_lat: g.lat, p_lng: g.lng, p_accuracy: g.accuracy }))
export const getReviews = id => must(sb.from('reviews').select('id,user_id,stars,body,created_at').eq('place_id', id).order('created_at', { ascending: false }).limit(200))
export async function addReview(me, id, stars, body) {
  try { await must(sb.from('reviews').insert({ user_id: me, place_id: id, stars, body })) } catch (e) { if (!dup(e)) throw e; await must(sb.from('reviews').update({ stars, body }).eq('user_id', me).eq('place_id', id)) }
}
export const deleteReview = (me, id) => must(sb.from('reviews').delete().eq('user_id', me).eq('place_id', id))

// ---- sends, reports, feedback, events
export const getSends = me => must(sb.from('sends').select('id,from_id,to_id,place_id,clip_id,note,answer,created_at').or(`from_id.eq.${me},to_id.eq.${me}`).order('created_at', { ascending: false }).limit(60))
export const send = row => must(sb.from('sends').insert(row))
export const answer = (id, a) => must(sb.from('sends').update({ answer: a }).eq('id', id))
export const report = row => must(sb.from('reports').insert(row))
export const feedback = (me, body, screen) => must(sb.from('feedback').insert({ user_id: me, body, screen }))
// Events never get in the way: no waiting, no error on screen.
export const log = (me, kind, place_id = null, clip_id = null) => { if (me) sb.from('events').insert({ user_id: me, kind, ...(place_id && { place_id }), ...(clip_id && { clip_id }) }).then(() => {}, () => {}) }

// ---- files. XMLHttpRequest because fetch cannot report upload progress.
export async function uploadFile(bucket, path, blob, type, onProgress) {
  const { data } = await sb.auth.getSession(), token = data.session?.access_token; if (!token) throw Object.assign(new Error('signed out'), { code: 'auth' })
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest()
    x.open('POST', `${URL_}/storage/v1/object/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`)
    x.setRequestHeader('authorization', `Bearer ${token}`); x.setRequestHeader('apikey', KEY); x.setRequestHeader('content-type', type); x.setRequestHeader('cache-control', 'max-age=31536000')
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
