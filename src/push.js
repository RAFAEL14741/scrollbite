// push.js — notifications on this phone. Everything here is quiet while the switch `push` is off or the server has no key: then nothing asks, nothing shows.
//   offer({ setSheet, why })   ask once, after somebody sent a plan or a place. why: 'plan' | 'place'. Never at the first launch, never twice in 60 days.
//   phoneState()               what this phone can do right now: 'ok' | 'ask' | 'install' (iPhone, not on the Home Screen yet) | 'blocked' | 'inapp' | 'no'
// iPhones: only the app on the Home Screen can get them (iOS 16.4 and later), and only after a tap on our own button.
import { flagsNow } from './db/flags.js'
import { sb } from './db.js'
import { inApp } from './inapp.js'
import { myPush, pushAdd, pushDrop, pushHeard, pushKey, pushTest } from './db/push.js'

const UA = typeof navigator === 'undefined' ? '' : navigator.userAgent
export const iPhone = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
export const onHome = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export function phoneState() {
  if (inApp()) return 'inapp'; if (iPhone && !onHome()) return 'install'
  return !able() || !navigator.serviceWorker.controller && import.meta.env.MODE === 'production' ? 'no' : Notification.permission === 'granted' ? 'ok' : Notification.permission === 'denied' ? 'blocked' : 'ask'
}
// The yes of this phone, with the id of who said it. Turning off and signing out take it away. A sign-in can also end without either (signed out from another phone), so the next person never counts as the one who said yes.
const YES = 'sb-push-on', said = () => { try { return localStorage.getItem(YES) || '' } catch { return '' } }
const me = async () => { try { return (await sb.auth.getSession()).data.session?.user?.id || '' } catch { return '' } }
const remember = id => { try { if (id) localStorage.setItem(YES, id); else localStorage.removeItem(YES) } catch { /* storage is off: it is not renewed by itself */ } }
let key; const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
/** Is it switched on, and does the server have its key? */
export async function pushReady() { if (!flagsNow().push) return false; key ??= await pushKey(); return !!key }
const reg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 8000))])
/** This phone's address, or null. */
export const mySub = async () => { try { return able() ? await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() || null : null } catch { return null } }
const same = (a, b) => { const x = new Uint8Array(a || []); return x.length === b.length && x.every((v, i) => v === b[i]) }
/** Call it from a tap, before anything else is waited for: iPhones only ask then. place = the shop this phone belongs to. -> 'ok' | 'blocked' | 'later' (closed without an answer) | 'again' (allowed, but it did not get through) | 'no' (this browser cannot) */
export async function turnOn(place = null) {
  if (!able()) return 'no'; const answer = await Notification.requestPermission(); if (answer !== 'granted') return answer === 'denied' ? 'blocked' : 'later'
  try {
    const id = await me(); if (!id || !await pushReady()) return 'again'; const m = (await reg()).pushManager, k = bytes(key); let s = await m.getSubscription()
    if (s && !same(s.options?.applicationServerKey, k)) { await s.unsubscribe(); s = null } // made with an older key: the server could not write to it
    s ||= await m.subscribe({ userVisibleOnly: true, applicationServerKey: k }); if (!await pushAdd(s.toJSON(), place)) return 'again'; remember(id); return 'ok'
  } catch { return 'again' }
}
/** At every start: phones change their address without telling anyone. Only for the person who said yes here and did not turn it off. Somebody else is signed in now: the old address goes, and they are asked like anybody. */
export async function keepFresh() {
  const yes = said(), id = yes && await me(); if (!id) return
  if (id !== yes) { remember(''); await (await mySub())?.unsubscribe().catch(() => {}); return }
  if (!able() || Notification.permission !== 'granted' || !await pushReady()) return; const s = await mySub(); if (s) await pushAdd(s.toJSON()); else await turnOn()
}
/** Before signing out, while the server still knows who it is: this phone goes quiet for that person. */
export async function turnOff() { remember(''); const s = await mySub(); if (s) { await pushDrop(s.endpoint); await s.unsubscribe().catch(() => {}) } }
export const testMe = async () => { const s = await mySub(); return s ? pushTest(s.endpoint) : false }
/** The words on a notification were tapped: this phone hears us. */
export async function heard() { const s = await mySub(); if (s) await pushHeard(s.endpoint); dispatchEvent(new CustomEvent('sb:heard')) }
/** { phones, here, tested, prefs } of this phone, or null. */
export const status = async () => myPush((await mySub())?.endpoint)

const ASKED = 'sb-push-asked', recently = () => { try { return Date.now() - +localStorage.getItem(ASKED) < 60 * 864e5 } catch { return true } }
export const noted = () => { try { localStorage.setItem(ASKED, String(Date.now())) } catch { /* asked again another day */ } }
/** Opens the question when this is the moment and it was not asked lately. -> true when it opened. */
export async function offer({ setSheet, why = 'plan' }) { if (recently() || !await pushReady() || !/^(ask|install)$/.test(phoneState())) return false; noted(); setSheet({ type: 'notify', why }); return true }
