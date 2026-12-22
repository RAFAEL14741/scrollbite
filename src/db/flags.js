// db/flags.js — the switches of the app. Small on purpose: Watch and the uploads need it at start, the rest of db/account.js they do not.
import { call } from '../db.js'
const FLAGS = { demo: null, open_join: false, google: false, email: false, chat: false, ask: false, push: false, posting: true }
let last = FLAGS
/** The switches: { demo, open_join, google, email, chat, ask, push, posting }. Never throws: what we last heard, or everything off and posting on. */
export const flags = async () => { try { last = { ...FLAGS, ...await call('app_flags') } } catch { /* the last answer */ } return last }
/** The last answer, without asking. */
export const flagsNow = () => last
/** Rafael only. key = one of the names above. Throws. */
export const ownerFlag = async (key, on) => { await call('owner_flag', { p_key: key, p_on: !!on }); last = { ...last, [key]: !!on } }
