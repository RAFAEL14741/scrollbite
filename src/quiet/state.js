// state.js — what the quiet screens remember between them: your account's facts, your colour, who sees your visits, the switches.
// Asked once, kept here, and quietly missing when the server does not know them yet.
import { useEffect, useSyncExternalStore } from 'react'
import { useApp } from '../store'
import { TONES } from '../cuts'
import { getSharing, setSharing } from '../db'
import { myAccount, flags } from '../db/account'
import * as q from '../db/quiet'

// ---- a small box: a value, who it belongs to, and who listens
function box(load) {
  let v, key, busy = null; const ears = new Set(), tell = () => ears.forEach(f => f()), snap = () => v
  const get = (k, again) => { if (k !== key) { key = k; v = undefined; busy = null } if (!k || busy || (v !== undefined && v !== null && !again)) return busy || Promise.resolve(v); const mine = k; busy = load(k).then(x => x, () => null).then(x => { if (key === mine) { v = x ?? null; busy = null; tell() } return x }); return busy }
  return { get, set: x => { v = x; tell() }, use: k => { const x = useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f) }, snap); useEffect(() => { get(k) }, [k]); return key === k ? x : undefined } }
}
/** { birthday, adult, email, devices, ... } | null when the server does not say | undefined while asking. */
export const account = box(() => myAccount())
/** Bars: adult = we know you are 18 or older (only then Pick or "keep one of these" may offer one), minor = we know you are not, or you only test and nobody asked (then Watch and Discover leave them out). */
export const useAge = () => { const { uid, tester } = useApp(), a = account.use(uid); return { adult: a?.adult === true, minor: tester || (!!a?.birthday && a.adult === false) } }
/** { posting, chat, email, ... }, everything off and posting on when the server does not say. */
export const switches = box(() => flags())
/** The place ids you put on your four plates. [] = never chosen, null = the server has no plates yet. */
export const plates = box(uid => q.getPlates(uid))

// ---- your colour. It is on the phone too, so your page has it at once.
/** The food that goes with each colour: pick the food, get the colour. */
export const FOODS = [['orange', 'burger_2', 'Burger'], ['red', 'pizza_whole', 'Pizza'], ['salmon', 'sushi', 'Sushi'], ['steak', 'st', 'Steak'], ['coffee', 'c2', 'Coffee'], ['purple', 'bowl', 'Bowl'], ['butter', 'icetea', 'Iced tea']]
export const foodOfTone = t => (FOODS.find(f => f[0] === t) || FOODS[6])[1]
const tones = box(uid => q.getTone(uid).then(t => t || 'butter'))
/** [your colour, set(colour) -> promise, can it be saved?] */
export function useTone() {
  const { uid, phone, setP } = useApp(), sent = tones.use(uid), kept = phone.look?.id === uid ? phone.look.tone : null, tone = TONES[sent] ? sent : TONES[kept] ? kept : 'butter'
  useEffect(() => { if (uid && TONES[sent] && sent !== kept) setP('look', { id: uid, tone: sent }) }, [uid, sent, kept]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = async t => { await q.setTone(uid, t); tones.set(t); setP('look', { id: uid, tone: t }) }
  return [tone, set, sent !== null]
}
/** A colour by its name, as style for a block that wears it. */
export const wear = t => { const [a, on, c, o] = TONES[t] || TONES.orange; return { '--color-gold': a, '--color-on-gold': on, '--color-accent': c, '--color-circle': o } }

// ---- who sees where you went. New visits start as the server decides (friends see them; under 18 they do not). db.js puts what you chose on later ones.
const shares = box(() => getSharing().then(x => x ?? 'none'))
/** [on, set(on), known]. known = false: the server has no such setting, show nothing. */
export function useShare() {
  const { uid } = useApp(), sent = shares.use(uid), a = account.use(uid)
  return [typeof sent === 'boolean' ? sent : !!a?.adult, async v => { await setSharing(v); shares.set(v) }, sent !== undefined && sent !== null && a !== undefined]
}

// ---- clips you asked not to see again, on this phone only. Kept short: the newest 200.
export const useHide = () => { const { setP, patch } = useApp(); return id => { setP('hid', l => [id, ...(l || []).filter(x => x !== id)].slice(0, 200)); patch('feed', l => l && l.filter(c => c.id !== id)) } }
export function useKeepHidden() { const { feed, phone, patch } = useApp(), hid = phone.hid; useEffect(() => { if (hid?.length && feed?.some(c => hid.includes(c.id))) patch('feed', l => l && l.filter(c => !hid.includes(c.id))) }, [feed, hid]) } // eslint-disable-line react-hooks/exhaustive-deps

// ---- birthday
export const MONTHS = 'January February March April May June July August September October November December'.split(' ')
export const monthYear = b => (b?.year ? `${MONTHS[b.month - 1]} ${b.year}` : '')

// ---- the red switch: Rafael can stop new clips, comments and ratings for everybody
/** true while posting is paused. Say: "Posting is paused. Looking around works." */
export const usePaused = () => useApp().posting === false
