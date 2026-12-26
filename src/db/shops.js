// db/shops.js — a shop's own page, its menu, its team, and what guests want from it. Names and arguments are those of sql/005.
// Reading never throws (null = there is nothing to show). Changing something answers { ok: true, ... } or { ok: false, reason, say }:
//   reason 'network' | 'signin' | 'off' (the server does not know this yet) | 'team' (not your shop any more) | 'words' (say = the server's own sentence, show it as it is) | 'server'.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { sb, call, ask, fileUrl, must, noNet, uploadFile } from '../db.js'
import { isDemo, isPractice } from '../demo.js'
import { byDbId } from '../places.js'
import { clock, openState, parseHours, weekRows } from '../hours.js'

const uuid = id => isPractice(id) || /^[0-9a-f-]{36}$/i.test(id || '')
export const shopFile = path => fileUrl('shops', path)
/** The small version of a photo saved by savePhoto: x.jpg has x-s.jpg beside it. */
export const small = path => shopFile(path && path.replace(/\.(jpg|png)$/, '-s.$1'))
async function act(name, args) {
  try { return { ok: true, value: await call(name, args) } } catch (e) {
    const reason = e.code === 'off' ? 'off' : noNet(e) ? 'network' : e.status === 401 ? 'signin' : e.code === '42501' ? 'team' : e.code === '22023' ? 'words' : 'server'
    return { ok: false, reason, say: { network: 'No connection. Not saved yet.', signin: 'You are signed out. Sign in and try again.', off: 'Not possible yet.', team: 'You are not on this shop\u2019s team any more.', words: e.message }[reason] || 'Not saved. Check your signal and tap again.' }
  }
}

// ---- the public page. Kept in memory so it is there at once when you come back; every change tells whoever shows it.
const pages = new Map(), ears = new Set(), tell = () => ears.forEach(f => f())
export function keepPage(id, page) { pages.set(id, page || null); tell(); return page }
/** Everything a guest may see of a shop's page in one answer, or null when the shop has none (or it is not live). */
export async function getPage(id) { if (!uuid(id)) return null; try { return keepPage(id, await call('shop_page', { p_place: id })) } catch { return pages.get(id) || null } }
/** What the server said last: undefined = it never answered, null = this place has no page. */
export const pageNow = id => pages.get(id)
/** The page of a place: undefined while it loads, null = this place has no page of its own. */
export function useShopPage(place) {
  const id = place && (isPractice(place) || !isDemo(place)) && uuid(place.id) ? place.id : null, page = useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => (id ? pages.get(id) : null)), [, bump] = useState(0)
  useEffect(() => { if (!id) return undefined; let on = true; const go = () => getPage(id).then(() => on && bump(n => n + 1)); go(); const f = () => document.hidden || go(); document.addEventListener('visibilitychange', f); return () => { on = false; document.removeEventListener('visibilitychange', f) } }, [id])
  return page
}

// ---- hours. The shop's own beat the map's; its special days beat both.
const NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], hhmm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
export const weekText = week => (week ? week.map((d, i) => `${NAMES[i]} ${d.length ? d.map(([a, b]) => `${hhmm(a)}-${hhmm(b >= 1440 ? b - 1440 : b)}`).join(',') : 'off'}`).join('; ') : null)
/** The day it is in Philadelphia, n days from now: '2026-12-24'. */
export const dayKey = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
/** "Closed at 10:31pm" on a day without hours of its own comes as [[0, 1351]]: only the end was said, the 0 is a filler. -> that end, null = the ranges are real. */
const onlyEnd = (page, d) => (!page.week && d.why && d.ranges?.[0]?.[0] === 0 ? d.ranges.at(-1)[1] : null)
const SHUT = { kitchen: 'Kitchen closed', sold: 'Sold out for today' }
/** The hours of a day with a break in it: 3 to 5 in the afternoon when it fits, else one hour in the middle. null = too short for one, or it would open again after midnight: hours cannot say that. */
export const withBreak = ([a, b]) => { if (b - a < 180) return null; if (a <= 840 && b >= 1080) return [[a, 900], [1020, b]]; const m = Math.round((a + b) / 30) * 15; return m + 30 >= 1440 ? null : [[a, m - 30], [m + 30, b]] }
/** The coming days as one week text: a special day takes the place of its weekday. null = the shop never said. */
function shopHours(page, now) {
  if (!page?.week && !page?.days?.length) return null
  const week = (page.week || parseHours(page.map) || null)?.map(d => d); if (!week) return null
  for (let i = -1; i < 6; i++) { const s = page.days?.find(d => d.day === dayKey(i)), n = (now.day + i + 7) % 7; if (!s) continue; const end = onlyEnd(page, s); week[n] = s.closed ? [] : end != null ? (week[n] || []).filter(([a]) => a < end).map(([a, b]) => [a, Math.min(b, end)]) : s.ranges || week[n] }
  return weekText(week)
}
/** The place with the shop's own hours in it, so that every rule of the app (open, too tight, closed) counts with them. */
export const withHours = (place, page, now) => {
  const h = page && shopHours({ ...page, map: place.hours }, now), hours = h || place.hours; if (!page?.days?.length) return h ? { ...place, hours } : place
  // The days it spoke about go along by date, so that a holiday among them counts as known.
  const base = page.week || parseHours(place.hours), f = place.facts, own = page.days.map(s => { const end = onlyEnd(page, s), l = base?.[(new Date(s.day + 'T12:00:00Z').getUTCDay() + 6) % 7]; return { day: s.day, ranges: s.closed ? [] : end != null ? l?.filter(([a]) => a < end).map(([a, b]) => [a, Math.min(b, end)]) : s.ranges || l } }).filter(d => d.ranges)
  const rest = !page.week && f?.of === place.hours ? (f?.days || []).filter(d => !page.days.some(s => s.day === d.day)) : []
  return { ...place, hours, facts: { ...f, of: hours, days: [...own, ...rest] } }
}
/** Open now? Same answer as openState in hours.js, with the shop's own hours and days in it. A day the shop spoke about is known, holiday or not. */
export function shopState(place, page, now) {
  const today = page?.days?.find(d => d.day === dayKey()), st = openState(withHours(place, page, now), today ? { ...now, holiday: false } : now)
  if (st.open) return st; if (today?.closed) return { ...st, known: true, label: 'Closed today' }
  // Closed early, and that moment has passed. After midnight it can be the evening before that they closed.
  const over = (d, m) => !!d?.why && !d.closed && !!d.ranges && (!d.ranges.length || m >= d.ranges.at(-1)[1]), eve = now.mins < 300 && page?.days?.find(d => d.day === dayKey(-1)), d = over(today, now.mins) ? today : eve?.ranges?.at(-1)?.[1] > 1440 && over(eve, now.mins + 1440) ? eve : null
  return d && (SHUT[d.why] || !st.known) ? { ...st, known: true, open: false, left: 0, label: SHUT[d.why] || 'Closed today' } : st
}
export const shopWeek = (place, page) => weekRows(page?.week ? { hours: weekText(page.week) } : place)
const dayText = (page, d) => { const end = onlyEnd(page, d); return d.closed ? 'Closed' : SHUT[d.why] || (!d.ranges ? 'Normal hours' : !d.ranges.length ? 'Closed' : end != null ? `Closed from ${clock(end)}` : d.ranges.map(([a, b]) => `${clock(a)} to ${clock(b)}`).join(', ')) }
/** [{ day, when: 'Thu, Dec 24', text: 'Closed' }]: the special days of the next two weeks, or as many days as you say. */
export const specialDays = (page, until = 14) => (page?.days || []).filter(d => d.day >= dayKey() && d.day <= dayKey(until)).map(d => ({ day: d.day, when: d.day === dayKey() ? 'Today' : new Date(d.day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), text: dayText(page, d) }))
export const money = cents => (cents == null ? '' : cents % 100 ? `$${(cents / 100).toFixed(2)}` : `$${cents / 100}`)
export const priceOf = d => (d.cents != null ? money(d.cents) : d.price_varies ? 'Price changes' : '')

// ---- your shops
let mineOf = null, mine, mineBad = false, asking = null
/** [{ place_id, osm_id, name, cuisine, kind, role, live, tone, key }]. [] = none. Asked once per person and visit; again = ask now. */
export async function myShops(uid, again) {
  if (!uid) return []; if (uid !== mineOf) { mineOf = uid; mine = undefined; mineBad = false; asking = null } if (mine && !again) return mine
  if (again && mineBad) { mineBad = false; tell() }
  return (asking ||= call('my_shops').then(l => { const x = (l || []).map(s => ({ ...s, key: byDbId(s.place_id)?.key || (s.osm_id ? s.osm_id.replace('/', '-') : s.place_id) })); if (mineOf === uid) { mine = x; mineBad = false; tell() } return x }, () => { if (mineOf === uid && !mine) { mineBad = true; tell() } return mine || [] }).finally(() => { asking = null }))
}
export function useMyShops(uid) { const l = useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => (uid && uid === mineOf ? mine : undefined)); useEffect(() => { myShops(uid) }, [uid]); return l }
/** true = the list could not be asked and there is no older one. The list itself stays undefined then: no answer is not "no shops". */
export const useShopsFailed = uid => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, () => !!uid && uid === mineOf && mineBad)

// ---- hand-over. The token is shown once, works once, for 48 hours.
/** -> { ok, value: token }. role 'owner' | 'helper'. words: 'team is full'. */
export const placeLink = (id, role = 'owner') => act('place_link', { p_place: id, p_role: role })
/** { ok, role, place_id, name, cuisine, kind } or { ok: false }. reason 'network' when it could not be asked. */
export const seeLink = token => ask('place_link_see', { p_token: token })
/** reason: signin | link (used or old) | birthday | adult | full. */
export const useLink = token => ask('place_link_use', { p_token: token }) // eslint-disable-line react-hooks/rules-of-hooks

// ---- the team's side
/** { page, draft, cut: { dish_path, state, why }, waiting: [{ field, new, at }] }. Throws { code: '42501' } for others. */
export const builder = id => call('shop_builder', { p_place: id })
export const saveDraft = (id, data) => act('shop_draft', { p_place: id, p_data: data })
export const savePage = async (id, patch) => { const r = await act('shop_save', { p_place: id, p_patch: patch }); if (r.ok) keepPage(id, r.value); return r }
/** d = { id?, name, cents, price_varies, words, section, photo_path, sort }. -> { ok, value: id }. Shows on the page at once. */
export const saveDish = (place, d) => act('dish_save', { p_place: place, p_id: d.id || null, p_name: d.name, p_cents: d.cents ?? null, p_varies: !!d.price_varies, p_words: d.words || null, p_section: d.section || null, p_photo: d.photo_path || null, p_sort: d.sort || 0 })
/** what: 'off' sold out until tomorrow | 'on' | 'remove' | 'prices_ok'. */
export const setDish = (id, what) => act('dish_set', { p_id: id, p_what: what })
/** The dishes in this order. Prices keep the day they were checked (sql/fix_shop); an older server saves the ones that moved, unless resave = false. */
export async function orderDishes(place, list, resave = true) {
  const r = await act('dish_order', { p_place: place, p_ids: list.map(d => d.id) }); if (r.reason !== 'off' || !resave) return r
  for (let i = 0; i < list.length; i++) if (list[i].sort !== i) { const x = await saveDish(place, { ...list[i], sort: i }); if (!x.ok) return x }
  return { ok: true }
}
/** closed: true | false, null = back to the normal week. ranges = [[660, 1200]] in minutes. */
export const setDay = (place, day, closed, ranges = null) => act('shop_day', { p_place: place, p_day: day, p_closed: closed, p_ranges: ranges })
export const giveBack = place => act('shop_give_back', { p_place: place })

// ---- files: bucket "shops", folder = the place, 8 MB each. Names never repeat.
export async function savePhoto(place, big, tiny) {
  const png = big.type === 'image/png', x = png ? 'png' : 'jpg', name = `${place}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  try { await Promise.all([uploadFile('shops', `${name}.${x}`, big, big.type), tiny && uploadFile('shops', `${name}-s.${x}`, tiny, tiny.type)]); return { ok: true, value: `${name}.${x}` } } catch (e) {
    return { ok: false, reason: noNet(e) ? 'network' : e.code, say: noNet(e) ? 'No connection. The photo did not go up.' : e.code === 'big' ? 'That photo is too big. Try another one.' : 'The photo did not go up. Try again.' }
  }
}
export const dropPhotos = paths => { const l = paths.filter(p => p && !isPractice(p)).flatMap(p => [p, p.replace(/\.(jpg|png)$/, '-s.$1')]); if (l.length) sb.storage.from('shops').remove(l).catch(() => {}) }

// ---- "I want this". A member's list is on the server, a guest's on this phone. The shop sees a number from 3 people up, never who.
const WK = 'sb-wants', readWants = () => { try { return JSON.parse(localStorage.getItem(WK) || '{}') } catch { return {} } }
let wants = null; const wantsNow = () => (wants ||= readWants())
/** The dish somebody wants at a place: { id, name } or null. For Go ("You are going for the tomato pie") and Checked in ("Did you get it?"). */
export const wantAt = place => wantsNow()[place?.key] || null
export const useWants = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, wantsNow)
export async function setWant(uid, place, dish) {
  const old = wantAt(place), w = { ...wantsNow() }; if (dish) w[place.key] = { id: dish.id, name: dish.name, at: Date.now() }; else delete w[place.key]
  wants = Object.fromEntries(Object.entries(w).slice(-60)); try { localStorage.setItem(WK, JSON.stringify(wants)) } catch { /* it still counts for this visit */ } tell()
  if (!uid || isDemo(place)) return; try { if (dish) await must(sb.from('dish_wants').upsert({ user_id: uid, dish_id: dish.id }, { onConflict: 'user_id,dish_id', ignoreDuplicates: true })); else if (old) await must(sb.from('dish_wants').delete().eq('user_id', uid).eq('dish_id', old.id)) } catch { /* kept on the phone, that is what the person sees */ }
}
