// db/truth.js — when the map is wrong, what people who were there say, "take this down", and counting without following anyone.
// tell..., visitMore and askRemoval answer { ok: true } or { ok: false, reason }: 'network' | 'signin' | 'off' (the server cannot do this yet) | 'server' | and the ones named there. They never throw.
import { call, ask, real } from '../db.js'
import { setNews, tellHere } from '../places.js'

// ---- closed for good, shut right now, wrong on the map
/** what = 'gone' (closed for good) | 'shut' (closed just now) | 'wrong' (hours or spot). place needs its id: await ensure(place) first.
 *  This phone believes you at once: gone leaves your lists, shut counts as closed for 3 hours. Everybody else: gone after a second person or Rafael, shut at once. reason: slow (10 a day). */
export async function placeTell(place, what) {
  const r = await ask('place_tell', { p_place: place.id, p_what: what }); if (r.ok && what !== 'wrong') { tellHere(place, what); tellAll() } return r
}
/** Rafael only: closed for good (true), or back on the map (false). Throws. Everything people did there stays. Use this, never ownerPlaceOff, for a shop that closed. */
export const ownerPlaceGone = async (place, gone) => { real(place); await call('owner_place_gone', { p_place: place.id, p_gone: !!gone }); tellHere(place, gone ? 'gone' : null); await loadNews(); tellAll() }

const ears = new Set(), tellAll = () => ears.forEach(f => f())
let lastAt = 0, busy = null
/** Asks the server which places are gone or shut. Quiet: when it fails, what we last heard stays. true = something changed. */
export function loadNews() {
  return (busy ||= call('place_news').then(l => { lastAt = Date.now(); return setNews(l || []) }, () => false).finally(() => { busy = null }))
}
const TEN = 6e5; let timer = null
const look = () => { if (!document.hidden && Date.now() - lastAt > TEN - 5000) loadNews().then(changed => { if (changed) tellAll() }) }
/** Keeps the news fresh while the app is open and on screen: now, every 10 minutes and when you come back. onChange runs when a list may look different. -> stop. Many screens may ask, it is one timer. near.js does this already. */
export function watchNews(onChange) {
  ears.add(onChange); if (!timer) { timer = setInterval(look, TEN); document.addEventListener('visibilitychange', look); look() }
  return () => { ears.delete(onChange); if (!ears.size) { clearInterval(timer); timer = null; document.removeEventListener('visibilitychange', look) } }
}

// ---- price and good for, only from people who checked in
export const PAID = [null, 'Under $10', '$10 to 15', '$15 to 25', 'More'], GOOD = { date: 'A date', kids: 'Kids', group: 'A group', quick: 'Quick' }
/** Is your last visit fresh enough to add to? The server looks 14 days back; half a day less here, so a question is never asked in vain. */
export const canAdd = (at, now = Date.now()) => !!at && now - at < 13.5 * 864e5
/** more = { paid: 1..4 } or { good: 'date'|'kids'|'group'|'quick' }, about your last visit there (14 days back). reason: visit (no check-in to put it on). */
export async function visitMore(place, { paid = null, good = null }) { const r = await ask('visit_more', { p_place: place.id, p_paid: paid, p_good: good }); return r === true ? { ok: true } : r === false ? { ok: false, reason: 'visit' } : r }
/** What people paid and what it is good for: { [place id]: { paid: [n1, n2, n3, n4], payers, price: 1..4 | null, good: { date: 3 } } }. {} when nobody said anything or it cannot be read.
 *  price = the middle answer. good has only what 2 or more people said. One payer: "One person paid $10 to 15". */
export async function placeSays(ids) {
  const l = [...new Set(ids)].filter(i => /^[0-9a-f-]{36}$/i.test(i || '')), out = {}
  for (let i = 0; i < l.length; i += 60) for (const r of await call('place_says', { p_places: l.slice(i, i + 60) }).catch(() => [])) {
    const paid = r.paid || [0, 0, 0, 0], payers = paid.reduce((a, b) => a + b, 0); let k = 0, seen = 0; if (payers) while ((seen += paid[k]) * 2 < payers) k++
    out[r.place_id] = { paid, payers, price: payers ? k + 1 : null, good: r.good || {} }
  }
  return out
}

// ---- take this down. No account needed.
export const REMOVAL_KINDS = { intimate: 'An intimate picture', child: 'Someone under 18 is at risk', me: 'I am in it and did not agree', copyright: 'It is my work', other: 'Something else' }
/** f = { kind, contact, true: the box "What I wrote is true", clip: id or null, link, words, name }. -> { ok: true, number: 1042 }. reason: kind | contact (5 to 120 letters) | true (box not ticked) | slow. 'off' or 'network': show the email address instead, never "sent". */
export const askRemoval = f => ask('ask_removal', { p_kind: f.kind, p_contact: String(f.contact || '').trim(), p_true: f.true === true, p_clip: /^[0-9a-f-]{36}$/i.test(f.clip || '') ? f.clip : null, p_link: f.link || null, p_words: f.words || null, p_name: f.name || null })
/** Rafael only: open requests, oldest first: [{ id, kind, clip_id, media_path, poster_path, hidden, link, words, name, contact, at, due }]. Throws. */
export const ownerRemovals = () => call('owner_removals')
/** Rafael only: done = what was done, in words. Throws. */
export const ownerRemovalDone = (id, done) => call('owner_removal_done', { p_id: id, p_done: done })

// ---- counting. One number per day and word, no person.
export const COUNTS = ['open', 'open_inapp', 'pick_open', 'pick_show', 'pick_pass', 'pick_go', 'pick_none', 'pick_went', 'group_pick', 'go', 'went', 'join_open', 'plan_open']
/** countIt('pick_open'). Never waits, never fails out loud. */
let hush = false; export const hushCounts = v => { hush = v } // somebody who only tests is not in the numbers
export const countIt = what => { if (!hush && COUNTS.includes(what)) call('count_it', { p_what: what }).catch(() => {}) }
/** Rafael only: { days: [{ day, n: { open: 12, ... } }], told: [{ id, name, what, people, last }] } newest day first. Throws. */
export const ownerCounts = () => call('owner_counts')
