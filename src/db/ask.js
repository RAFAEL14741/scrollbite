// db/ask.js — a guest asks a shop one of three things, the shop answers with one tap (sql/005 and fix_tonight). Nothing here throws.
// Actions answer { ok: true, ... } or { ok: false, reason }: 'network' | 'signin' | 'off' | 'server' are ours, the rest are the server's.
import { useEffect, useRef, useState } from 'react'
import { call, ask } from '../db.js'
import { isDemo } from '../demo.js'
import { flagsNow } from './flags.js'
const id_ = x => /^[0-9a-f-]{36}$/i.test(x || '')

/** Runs f now, every ms while the screen is on, and when you come back to the app. ms 0 = only now and when you come back. */
export function useEvery(f, ms, key) {
  const now = useRef(f); now.current = f
  useEffect(() => {
    let t, on = true; const go = async () => { clearTimeout(t); if (!on || document.hidden) return; try { await now.current() } catch { /* next time */ } if (on && ms) t = setTimeout(go, ms) }
    go(); const f2 = () => document.hidden || go(); document.addEventListener('visibilitychange', f2); addEventListener('online', f2)
    return () => { on = false; clearTimeout(t); document.removeEventListener('visibilitychange', f2); removeEventListener('online', f2) }
  }, [ms, key])
}

// ---- the guest
/** Can I ask here now? { on, tables, speed, mins } | { on: false }. mins only when the server has measured it (5 answers or more). */
export const askState = place => (flagsNow().ask && !isDemo(place) && id_(place?.id) ? call('ask_state', { p_place: place.id }).then(x => x || { on: false }, () => ({ on: false })) : Promise.resolve({ on: false }))
/** q = { kind: 'table', people, time, name } | { kind: 'wait' } | { kind: 'dish', dish }. -> { ok, ask: id }. reason: slow (enough for today) | one_open | closed | off | silent | team | allergy | contact | empty */
const told = r => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event('sb:asked')); return r }
export const askNew = (place, q) => ask('ask_new', { p_place: place.id, p_kind: q.kind, p_people: q.people || null, p_time: q.time || null, p_name: q.name?.trim() || null, p_dish: q.dish || null }).then(told)
/** Take it back, or "Can't make it" once a table was answered. */
export const askEnd = id => ask('ask_end', { p_ask: id })
export const askBlock = id => ask('ask_block', { p_ask: id })
export const askReport = (id, reason) => ask('ask_report', { p_ask: id, p_reason: reason })
/** One question of mine (null when it is gone), or everything of mine that is still going. undefined = could not be asked. */
export const myAsk = id => (id_(id) ? call('my_asks', { p_ask: id }).then(l => l?.[0] || null, () => undefined) : Promise.resolve(null))
export const myAsks = () => (flagsNow().ask ? call('my_asks', { p_ask: null }).then(l => l || [], () => undefined) : Promise.resolve([]))
/** What I asked at this place and is not over yet, or null. For the place page and for the bar over the tabs. */
/** place null = anywhere. */
export function useMyAsk(place) {
  const [a, set] = useState(null), [n, again] = useState(0), id = place?.id // nothing open: asked once, and again when you come back or have just asked something
  useEffect(() => { const f = () => again(x => x + 1); addEventListener('sb:asked', f); return () => removeEventListener('sb:asked', f) }, [])
  useEvery(async () => { const l = id_(id) || !place ? await myAsks() : []; if (l) set(l.find(x => !place || x.place.id === id) || null) }, !a ? 0 : a.state === 'open' ? 15000 : 60000, `${id}/${n}`); return a
}
/** What to say when a question could not be sent. */
export const askSay = r => ({ network: 'No connection. It was not sent.', signin: 'Sign in and ask again.', slow: 'That is enough questions for today. Calling works.', one_open: 'You already have a question open here.', closed: 'They just closed. Ask again when they open.', off: 'They are not taking questions right now.', none: 'They are not taking questions right now.', silent: 'They are not taking questions right now.', team: 'This is your own shop.', allergy: 'Ask a person about allergies, not an app.', contact: 'Just a first name, no numbers or links.', empty: 'Something is missing.' }[r?.reason] || 'It was not sent. Try again.')

// ---- the shop's team
/** Every question of the last 30 days, open ones first: [{ id, kind, state, at, ends_at, people, at_time, dish_id, answered_at, back, lines: [{ shop, ready, body, at }] }]. undefined = could not be asked, null = you are not on this team any more. */
export const shopAsks = place => call('shop_asks', { p_place: place.id }).then(l => l || [], e => (e.code === '42501' ? null : undefined))
/** The open questions are on this screen right now. */
export const askSeen = place => { ask('ask_seen', { p_place: place.id }) }
/** ready = a key of READY, n = the minutes or the time in it. reason: closed (it ended, or was answered twice). */
export const askAnswer = (id, ready, n = null) => ask('ask_answer', { p_ask: id, p_ready: ready, p_n: n == null ? null : String(n) })
/** 'on' | 'tonight' (off until 6 in the morning) | 'off' (until an owner turns it on). */
export const shopAsk = (place, what) => ask('shop_ask', { p_place: place.id, p_what: what })
