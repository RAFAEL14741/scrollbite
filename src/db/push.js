// db/push.js — this phone's address for notifications, what it wants to hear, and the test (sql/008). Nothing here throws.
import { call, ask } from '../db.js'
const quiet = p => p.catch(() => null)
/** The public half of the key pair (VAPID). It is a row on the server, so it can change without a new version of the app. null = not set up: everything about notifications stays away. */
export const pushKey = () => quiet(call('push_key')).then(k => (/^[A-Za-z0-9_-]{80,100}$/.test(k || '') ? k : null))
/** place = this phone belongs to a shop: it hears the questions of guests there. true when the server kept it. */
export const pushAdd = (s, place = null) => quiet(call('push_add', { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth, p_place: place })).then(x => x === true)
export const pushDrop = endpoint => ask('push_drop', { p_endpoint: endpoint })
/** { phones, here, tested, prefs: { friend, plan, ask, trip, clip, words } } or null. */
export const myPush = endpoint => quiet(call('my_push', { p_endpoint: endpoint || null }))
export const pushSet = prefs => ask('push_set', { p: prefs })
/** Sends a real notification to this phone. false = three in ten minutes is the most, or this phone is not known. */
export const pushTest = endpoint => quiet(call('push_test', { p_endpoint: endpoint })).then(x => x === true)
/** Somebody tapped it: this phone hears us. */
export const pushHeard = endpoint => ask('push_heard', { p_endpoint: endpoint })
