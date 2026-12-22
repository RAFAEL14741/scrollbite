// db/month.js — what a shop sees of tonight and of a month, and the big switches (sql/007 and fix_tonight). Numbers, never names.
import { call, noNet } from '../db.js'
import { flagsNow } from './flags.js'

/** { today, today_new, way: [time | null], open, closes, opens, early: { why, at } | null, special, last_special, ask: { flag, push, on, off_until, hears, heard_at, silent }, asks, live, ... }. Throws. */
export const shopTonight = place => call('shop_tonight', { p_place: place.id })
/** month = '2026-12-01', nothing = this one. { month, guests, new, new_ever, back, said, unsure, weeks: [{ from, to, came, new }], via, clips, dishes, days, state, first_month }. Throws; owners only. */
export const shopMonth = (place, month = null) => call('shop_month', { p_place: place.id, p_month: month })

const SAY = e => (noNet(e) ? 'No connection. Nothing changed.' : e.code === '42501' ? 'You are not on this shop\u2019s team any more.' : e.code === '22023' && /[ .]/.test(e.message) ? e.message : 'That did not go through. Tap again.')
const act = async (name, args) => { try { return { ok: true, value: await call(name, args) } } catch (e) { return { ok: false, say: SAY(e), code: e.code } } }
/** s = { title, ends (ms or ISO), cents, photo, dish }. null = "It's gone". Ends by itself. */
export const setSpecial = (place, s) => act('special_set', { p_place: place.id, p_title: s?.title || null, p_ends: s ? new Date(s.ends).toISOString() : null, p_cents: s?.cents ?? null, p_photo: s?.photo || null, p_dish: s?.dish || null })
/** how: 'early' | 'kitchen' | 'sold', at = when (now without it). how null = open as usual again. Tomorrow is a normal day by itself. */
export const shopClose = (place, how, at = null) => act('shop_close', { p_place: place.id, p_how: how, p_at: at && new Date(at).toISOString() })
/** The code of a card for the table ('Table') or the door ('Door'). The same name gives the same code, so a reprint keeps working. */
export const shopCard = (place, label) => act('shop_card', { p_place: place.id, p_label: label })
export const askFlag = () => !!flagsNow().ask

// ---- the words. One place, so the screen, the picture and the print say the same.
export const FREE = 10, PRICE = '$49 a month', SLOW = 4
export const people = n => (n === 1 ? '1 person' : `${n} people`)
export const monthName = m => new Date(m + 'T12:00:00').toLocaleDateString('en-US', { month: 'long' })
/** '2026-12-01' moved by n months */
export const addMonth = (m, n) => { const d = new Date(m + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10) }
export const span = (a, b) => { const f = d => new Date(d + 'T12:00:00'), M = x => x.toLocaleDateString('en-US', { month: 'short' }), A = f(a), B = f(b); return a === b ? `${M(A)} ${A.getDate()}` : `${M(A)} ${A.getDate()} to ${B.getDate()}` }
/** Where they stand on the money, in plain words: [headline, sentence]. */
export function standing({ new_ever: n, state }) {
  if (state === 'paid') return ['You are in.', `${PRICE}. A month with fewer than ${SLOW} new people is free, by itself. Stop any day.`]
  if (state === 'stopped') return ['You stopped.', 'You pay nothing. Your page, your clips and your place in the lists stay the same.']
  if (n >= FREE) return [`${n} new people have come.`, `That was the free part. From here it is ${PRICE}, and a month with fewer than ${SLOW} new people is free. Nothing starts by itself: Rafael asks you first. If you say no, your page stays.`]
  return [`${n} of ${FREE}.`, `You pay nothing until ${FREE} new people have come. Then it is ${PRICE}, and a month with fewer than ${SLOW} new people is free. Nothing starts by itself.`]
}
/** The shop's one public answer to a rating (owner only). '' takes it away. */
export const setReply = (review, body) => act('reply_save', { p_review: review, p_body: body })
