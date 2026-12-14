// OWNER MODE data layer (phase 1 = this device's localStorage). Re-exported from api.js.
// Phase 2 swaps the bodies for Supabase calls with the SAME shapes:
//   getPageConfig(id)        -> select config from restaurant_pages where place_id = id
//   savePageConfig(id, cfg)  -> upsert restaurant_pages (RLS: members of that place only)
//   claimPlace(id)           -> insert restaurant_members (phase 3: verified claim flow)
//   logPageEvent(id, kind)   -> insert page_events (views, order taps)
//   getOwnerStats(id, s)     -> aggregate page_events + saves + orders for the last 7 days
import { useSyncExternalStore } from 'react'
import { RESTAURANTS, byId, FEED } from './data'
import { PHOTO, THUMB } from './photos'
import { ALL_DISHES } from './meta'
import { cleanConfig, defaultConfig } from './ownerConfig'

const KEY = 'scrollbite-owner-v1'
// Untouched catalog, so every apply starts clean (owner edits are layered on top).
const BASE = Object.fromEntries(RESTAURANTS.map(r => [r.id, r.menu.map(m => ({ ...m }))]))
const BASE_PHOTO = { ...PHOTO }, BASE_THUMB = { ...THUMB }
const BASE_FEED = FEED.map(f => f.itemId)

const fresh = () => ({ owned: {}, configs: {}, counts: {}, role: 'owner' })
function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY))
    if (!raw || typeof raw !== 'object') return fresh()
    const owned = Object.fromEntries(Object.entries(raw.owned || {}).filter(([k]) => byId[k]))
    const configs = Object.fromEntries(Object.entries(raw.configs || {}).filter(([k]) => byId[k]).map(([k, c]) => [k, cleanConfig(k, c)]))
    const counts = Object.fromEntries(Object.entries(raw.counts || {}).filter(([k]) => byId[k]).map(([k, c]) => [k, { views: Number(c?.views) || 0, taps: Number(c?.taps) || 0 }]))
    return { owned, configs, counts, role: raw.role === 'manager' ? 'manager' : 'owner' }
  } catch { return fresh() }
}

let state = read()
let ui = { open: false, placeId: null }
const subs = new Set()
// Cover video files live in this device's IndexedDB (not localStorage: too big). Phase 2 = Supabase Storage.
const blobs = {}
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('scrollbite-owner-media', 1); q.onupgradeneeded = () => q.result.createObjectStore('v'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
const idbDo = (mode, fn) => idb().then(db => new Promise((res, rej) => { const t = db.transaction('v', mode), r = fn(t.objectStore('v')); t.oncomplete = () => res(r?.result); t.onerror = () => rej(t.error) })).catch(() => null)
// On start: turn saved video files back into playable URLs.
try { idbDo('readonly', st => st.getAllKeys()).then(keys => (keys || []).forEach(k => idbDo('readonly', st => st.get(k)).then(f => { if (f && byId[k] && !blobs[k]) { blobs[k] = URL.createObjectURL(f); state = { ...state }; emit() } }))) } catch { /* no IndexedDB */ }
// Owner picks a cover video: keep the file, show it as pending until approved.
export function setCoverVideo(id, file) {
  if (blobs[id]) URL.revokeObjectURL(blobs[id])
  blobs[id] = URL.createObjectURL(file)
  idbDo('readwrite', st => st.put(file, id))
  const c = state.configs[id] || defaultConfig(id)
  return savePageConfig(id, { ...c, cover: { kind: 'video', dish: c.cover.dish, src: blobs[id], status: 'pending' } })
}
const emit = () => { subs.forEach(f => f()) }
const persist = () => {
  try {
    const configs = Object.fromEntries(Object.entries(state.configs).map(([k, c]) => [k, { ...c, cover: c.cover.kind === 'video' ? { ...c.cover, src: null } : c.cover }]))
    localStorage.setItem(KEY, JSON.stringify({ ...state, configs }))
  } catch { /* storage full or blocked */ }
}

// A dish with no photo yet gets a plain tile with its name (never someone else's photo).
const tile = name => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 720"><rect width="540" height="720" fill="#26201B"/><text x="270" y="380" font-family="Inter,sans-serif" font-size="44" font-weight="700" fill="#A3978A" text-anchor="middle">${String(name).replace(/[<&>"]/g, '').slice(0, 22)}</text></svg>`)

// Layer one place's config onto the shared catalog: prices, tags, sold out, new dishes, photos, pinned feed dish.
function applyCatalog(placeId) {
  const r = byId[placeId], cfg = state.configs[placeId]
  if (!r) return
  const ov = cfg?.menu.items || {}
  const menu = BASE[placeId].map(m => {
    const o = ov[m.id] || {}
    PHOTO[m.id] = o.photo || BASE_PHOTO[m.id]; THUMB[m.id] = o.photo || BASE_THUMB[m.id]
    return { ...m, price: o.price ?? m.price, tags: o.tags || [], soldOut: !!o.soldOut }
  })
  ;(cfg?.menu.added || []).forEach(a => {
    PHOTO[a.id] = THUMB[a.id] = a.photo || tile(a.name)
    menu.push({ id: a.id, name: a.name, price: a.price, cat: a.cat, desc: a.desc, orders: 0, tags: a.tags, soldOut: a.soldOut, added: true })
  })
  r.menu = menu
  const pin = cfg?.touches.pinned && menu.find(m => m.id === cfg.touches.pinned && !m.soldOut)
  FEED.forEach((f, i) => { if (f.placeId === placeId) f.itemId = pin ? pin.id : BASE_FEED[i] })
  ALL_DISHES.splice(0, ALL_DISHES.length, ...RESTAURANTS.flatMap(x => x.menu.map(it => ({ ...it, placeId: x.id }))))
}
Object.keys(state.configs).forEach(applyCatalog)

// ---- reads ----
const later = v => Promise.resolve(v)
export const pageConfigSync = id => {
  const c = state.configs[id] || defaultConfig(id)
  return c.cover.kind === 'video' && blobs[id] ? { ...c, cover: { ...c.cover, src: blobs[id] } } : c
}
export const getPageConfig = id => later(pageConfigSync(id))
export const ownsPlace = id => !!state.owned[id]
export const ownerRole = () => state.role

// ---- writes ----
export function savePageConfig(id, cfg) {
  const clean = cleanConfig(id, { ...cfg, updated: Date.now() })
  if (cfg.cover?.kind === 'video' && cfg.cover.src?.startsWith('blob:')) blobs[id] = cfg.cover.src
  state = { ...state, configs: { ...state.configs, [id]: clean } }
  applyCatalog(id); persist(); emit()
  return later(clean)
}
export function claimPlace(id) {
  state = { ...state, owned: { ...state.owned, [id]: { since: Date.now() } }, role: 'owner' }
  persist(); emit(); return later(true)
}
export function releasePlace(id) {
  const { [id]: _o, ...owned } = state.owned
  const { [id]: _c, ...configs } = state.configs
  state = { ...state, owned, configs }; delete blobs[id]; idbDo('readwrite', st => st.delete(id))
  applyCatalog(id); persist(); emit(); return later(true)
}
export function setOwnerRole(role) { state = { ...state, role: role === 'manager' ? 'manager' : 'owner' }; persist(); emit() }
export function logPageEvent(id, kind) {
  if (!byId[id] || !['views', 'taps'].includes(kind)) return
  const c = state.counts[id] || { views: 0, taps: 0 }
  state = { ...state, counts: { ...state.counts, [id]: { ...c, [kind]: c[kind] + 1 } } }
  persist(); emit()
}
// Admin queue stand-in (phase 3 = real admin screen). Approve / reject a pending cover video.
export function reviewVideo(id, ok) {
  const c = state.configs[id]; if (!c) return
  savePageConfig(id, { ...c, cover: { ...c.cover, src: blobs[id] || null, status: ok ? 'live' : 'rejected' } })
}

// ---- owner screen open/close: the /owner route (store.jsx registers the navigation) ----
let nav = { open: () => {}, close: () => {} }
export const setOwnerNav = n => { nav = n }
export const openOwner = placeId => { ui = { open: true, placeId: placeId || Object.keys(state.owned)[0] || null }; emit(); nav.open() }
export const closeOwner = () => { ui = { ...ui, open: false }; emit(); nav.close() }

// ---- dashboard numbers: sample baseline (until real customers) + this device's real counts ----
const seedOf = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7)
export function getOwnerStats(id, s = {}) {
  const r = byId[id], k = seedOf(id), local = state.counts[id] || { views: 0, taps: 0 }
  const week = Array.from({ length: 7 }, (_, i) => Math.round(r.orders * (1.1 + ((k * (i + 3)) % 17) / 14) + (i === 6 ? local.views : 0)))
  const savedHere = (s.savedPlaces?.[id] ? 1 : 0) + FEED.filter(f => f.placeId === id && s.saved?.[f.id]).length
  const orders = (s.orders || []).filter(o => o.placeId === id)
  const counted = {}
  r.menu.forEach(m => { counted[m.id] = m.orders || 0 })
  orders.forEach(o => o.lines.forEach(l => { counted[l.id] = (counted[l.id] || 0) + l.qty }))
  const topId = Object.entries(counted).sort((a, b) => b[1] - a[1])[0]?.[0]
  return later({
    views: week.reduce((a, b) => a + b, 0),
    taps: Math.round(r.orders * 0.9) + local.taps + orders.length,
    saves: Math.round(r.orders * 0.22) + savedHere,
    redeems: Math.round(r.orders * 0.08) + orders.filter(o => o.off > 0).length,
    top: r.menu.find(m => m.id === topId) || r.menu[0],
    topCount: counted[topId] || 0,
    week,
    local,
  })
}

// ---- React hooks ----
const snap = () => state
const uiSnap = () => ui
const sub = f => { subs.add(f); return () => subs.delete(f) }
export const useOwnerState = () => useSyncExternalStore(sub, snap)
export const useOwnerUi = () => useSyncExternalStore(sub, uiSnap)
// Re-renders when the place's config changes; returns the config the renderer draws.
export const usePageConfig = id => { useSyncExternalStore(sub, snap); return pageConfigSync(id) }
