// push.js — notifications on this phone. Everything here is quiet while the switch `push` is off or the server has no key: then nothing asks, nothing shows.
//   offer({ setSheet, why })   ask once, after somebody sent a plan or a place. why: 'plan' | 'place'. Never at the first launch, never twice in 60 days.
//   phoneState()               what this phone can do right now: 'ok' | 'ask' | 'install' (iPhone, not on the Home Screen yet) | 'blocked' | 'inapp' | 'no'
// iPhones: only the app on the Home Screen can get them (iOS 16.4 and later), and only after a tap on our own button.
import { flagsNow } from './db/flags'
import { inApp } from './inapp'
import { myPush, pushAdd, pushDrop, pushHeard, pushKey, pushTest } from './db/push'

const UA = typeof navigator === 'undefined' ? '' : navigator.userAgent
export const iPhone = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)
export const onHome = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches
const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export function phoneState() {
  if (inApp()) return 'inapp'; if (iPhone && !onHome()) return 'install'
  return !able() || !navigator.serviceWorker.controller && import.meta.env.MODE === 'production' ? 'no' : Notification.permission === 'granted' ? 'ok' : Notification.permission === 'denied' ? 'blocked' : 'ask'
}
let key; const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))
/** Is it switched on, and does the server have its key? */
export async function pushReady() { if (!flagsNow().push) return false; key ??= await pushKey(); return !!key }
const reg = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 8000))])
/** This phone's address, or null. */
export const mySub = async () => { try { return able() ? await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() || null : null } catch { return null } }
const same = (a, b) => { const x = new Uint8Array(a || []); return x.length === b.length && x.every((v, i) => v === b[i]) }
/** Call it from a tap, before anything else is waited for: iPhones only ask then. place = the shop this phone belongs to. -> 'ok' | 'blocked' | 'later' (closed without an answer) | 'no' */
export async function turnOn(place = null) {
  if (!able()) return 'no'; const said = await Notification.requestPermission(); if (said !== 'granted') return said === 'denied' ? 'blocked' : 'later'
  try {
    if (!await pushReady()) return 'no'; const m = (await reg()).pushManager, k = bytes(key); let s = await m.getSubscription()
    if (s && !same(s.options?.applicationServerKey, k)) { await s.unsubscribe(); s = null } // made with an older key: the server could not write to it
    s ||= await m.subscribe({ userVisibleOnly: true, applicationServerKey: k }); return await pushAdd(s.toJSON(), place) ? 'ok' : 'no'
  } catch { return 'no' }
}
/** At every start: phones change their address without telling anyone. */
export async function keepFresh() { if (!able() || Notification.permission !== 'granted' || !await pushReady()) return; const s = await mySub(); if (s) await pushAdd(s.toJSON()); else await turnOn() }
/** Before signing out, while the server still knows who it is: this phone goes quiet for that person. */
export async function turnOff() { const s = await mySub(); if (s) { await pushDrop(s.endpoint); await s.unsubscribe().catch(() => {}) } }
export const testMe = async () => { const s = await mySub(); return s ? pushTest(s.endpoint) : false }
/** The words on a notification were tapped: this phone hears us. */
export async function heard() { const s = await mySub(); if (s) await pushHeard(s.endpoint); dispatchEvent(new CustomEvent('sb:heard')) }
/** { phones, here, tested, prefs } of this phone, or null. */
export const status = async () => myPush((await mySub())?.endpoint)

const ASKED = 'sb-push-asked', recently = () => { try { return Date.now() - +localStorage.getItem(ASKED) < 60 * 864e5 } catch { return true } }
export const noted = () => { try { localStorage.setItem(ASKED, String(Date.now())) } catch { /* asked again another day */ } }
/** Opens the question when this is the moment and it was not asked lately. -> true when it opened. */
export async function offer({ setSheet, why = 'plan' }) { if (recently() || !await pushReady() || !/^(ask|install)$/.test(phoneState())) return false; noted(); setSheet({ type: 'notify', why }); return true }
