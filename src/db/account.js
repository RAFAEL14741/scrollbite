// db/account.js — your own account: joining, birthday, email codes, passwords, what we keep, switches of the app.
// Nothing here throws, except downloadMyData and deleteAccount. An action answers { ok: true, ... } or { ok: false, reason }:
//   'network' no connection | 'signin' signed out | 'off' the server cannot do this yet (hide it) | 'server' it broke | and the ones named at each function.
import { sb, call, ask, account, ageMonths, noNet, fileUrl, join as joinNow, deleteAccount } from '../db.js'
export { signIn, signOut, justJoined, deleteAccount, resetLink, setPassword, getSharing, setSharing } from '../db.js'

// ---- age
/** Under 13 for these two numbers (2014, 5). Ask "Is that right?" before you send it: a yes on setBirthday ends the account. */
export const tooYoung = (year, month) => ageMonths(+year, +month) < 156
const AGE = 'sb-age-no', MONTH = 30 * 864e5
/** Someone under 13 was turned away on this phone in the last 30 days: show the same answer, do not ask again. */
export const wasTooYoung = () => { try { return Date.now() - +localStorage.getItem(AGE) < MONTH } catch { return false } }
const noted = r => { if (r?.reason === 'age') try { localStorage.setItem(AGE, String(Date.now())) } catch { /* storage is off */ } return r }
const soft = p => p.then(x => x, e => ({ ok: false, reason: noNet(e) ? 'network' : 'server' }))
/** f = { code, email, password, username, name, year: 2001, month: 5 }. reason: date | age | email | password | username | name | code | username_taken | email_taken | slow. Sign in afterwards with signIn(email, password). */
export const join = async f => (f.year && wasTooYoung() ? { ok: false, reason: 'age' } : noted(await soft(joinNow(f))))
/** For people who joined before we asked. Once only. reason: date | already | age (their account is deleted, sign out). */
export async function setBirthday(year, month) {
  const r = noted(await ask('set_birthday', { p_year: +year, p_month: +month })); if (r.reason === 'age') await deleteAccount().catch(() => {}); return r // if the delete does not get through, the server does it within a day
}

// ---- what we know about you
/** { birthday: bool, adult: bool, email, email_ok: bool, how: 'invite'|'google'|..., ways: ['email'], devices: 2 } or null when it cannot be read. */
export const myAccount = () => call('my_account').catch(() => null)
/** -> { blob, name } for a download or navigator.share. Throws. Clips and photos are in it as links. */
export async function downloadMyData() {
  const d = await call('my_data'), out = { ...d, files: (d.files || []).map(f => { const i = f.indexOf('/'); return fileUrl(f.slice(0, i), f.slice(i + 1)) }) }
  return { blob: new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), name: `scrollbite-${String(d.made_at || new Date().toISOString()).slice(0, 10)}.json` }
}

// ---- emails with a 6 digit code. Only show these when flags().email is true.
const authSay = e => { const c = e?.code || '', m = e?.message || ''; return { ok: false, reason: noNet(e) ? 'network' : e?.status === 429 || /rate_limit/.test(c) ? 'slow' : /otp|expired|token/i.test(c + m) ? 'code' : /same_password/.test(c) ? 'same' : /weak_password/.test(c) || /password/i.test(m) && e?.status === 422 ? 'password' : /email_exists|already/.test(c + m) ? 'taken' : /email/.test(c) ? 'email' : e?.status === 401 || e?.status === 403 || /session/i.test(c + m) ? 'signin' : 'server' } }
const run = async (fn, then) => { try { const { data, error } = await fn(); return error ? authSay(error) : (await then?.(data)) || { ok: true } } catch (e) { return authSay(e) } }
const fine = p => typeof p === 'string' && p.length >= 8 && p.length <= 72, SHORT = { ok: false, reason: 'password' }, code6 = c => String(c || '').replace(/\D/g, '')
const others = () => sb.auth.signOut({ scope: 'others' }).catch(() => {})
/** Forgot it: sends a code. Say "If we know that email, a code is on its way." whatever comes back, except 'network' and 'slow'. */
export const forgotPassword = async email => { const r = await run(() => sb.auth.resetPasswordForEmail(String(email).trim().toLowerCase())); return r.ok || ['network', 'slow'].includes(r.reason) ? r : { ok: true } }
/** The code from that email and the new password, together. Signs this phone in and every other one out. reason: code | password | same | slow. After 'same' or 'server' the code is used up and you are signed in: newPassword(password) is enough. */
export async function resetWithCode(email, code, password) {
  if (!fine(password)) return SHORT
  return run(() => sb.auth.verifyOtp({ email: String(email).trim().toLowerCase(), token: code6(code), type: 'recovery' }), async () => { await soft(account({ action: 'prove' })); return newPassword(password) })
}
/** A new password for whoever is signed in, without the old one: only right after a code (resetWithCode, or proveEmail with new_password). */
export const newPassword = password => (fine(password) ? run(() => sb.auth.updateUser({ password }), async () => { await others() }) : Promise.resolve(SHORT))
/** Settings: the old one first. reason: old (that is not your password) | password | same. Other phones are signed out. */
export async function changePassword(old, password) {
  if (!fine(password)) return SHORT
  const { data } = await sb.auth.getSession(), email = data.session?.user?.email; if (!email) return { ok: false, reason: 'signin' }
  const r = await run(() => sb.auth.signInWithPassword({ email, password: old })); return r.ok ? newPassword(password) : ['network', 'slow'].includes(r.reason) ? r : { ok: false, reason: 'old' }
}
let had = '' // the sign-in this phone had before the code: it shows that the same person knew the password
/** "Is this email yours?" Sends a code to the email of the account. */
export async function sendEmailCode() { const { data } = await sb.auth.getSession(), s = data.session; if (!s) return { ok: false, reason: 'signin' }; had = s.access_token; return run(() => sb.auth.signInWithOtp({ email: s.user.email, options: { shouldCreateUser: false } })) }
/** -> { ok: true, new_password?: true }. new_password: ask for a new one now (newPassword), the old one no longer works. reason: code | slow. */
export async function proveEmail(code) {
  const { data } = await sb.auth.getSession(), email = data.session?.user?.email; if (!email) return { ok: false, reason: 'signin' }
  return run(() => sb.auth.verifyOtp({ email, token: code6(code), type: 'email' }), () => soft(account({ action: 'prove', was: had || data.session.access_token })))
}
/** A new email: a code goes to the new address (and, while Supabase's "secure email change" is on, one to the old address too). reason: email | taken | slow. */
export const changeEmail = email => run(() => sb.auth.updateUser({ email: String(email).trim().toLowerCase() }))
export const confirmNewEmail = (email, code) => run(() => sb.auth.verifyOtp({ email: String(email).trim().toLowerCase(), token: code6(code), type: 'email_change' }))
/** Signs out every phone, this one too. A phone that is open right now keeps working for up to an hour. Then call signOut() of the store. */
export const signOutEverywhere = () => run(() => sb.auth.signOut({ scope: 'global' }))
/** Every phone but this one. */
export const signOutOthers = () => run(() => sb.auth.signOut({ scope: 'others' }))

// ---- switches of the app
const FLAGS = { demo: null, open_join: false, google: false, email: false, chat: false, ask: false, push: false, posting: true }
let last = FLAGS
/** The switches: { demo, open_join, google, email, chat, ask, push, posting }. Never throws: what we last heard, or everything off and posting on. */
export const flags = async () => { try { last = { ...FLAGS, ...await call('app_flags') } } catch { /* the last answer */ } return last }
/** The last answer, without asking. */
export const flagsNow = () => last
/** Rafael only. key = one of the names above. Throws. */
export const ownerFlag = async (key, on) => { await call('owner_flag', { p_key: key, p_on: !!on }); last = { ...last, [key]: !!on } }
/** Rafael only: lets someone who typed a wrong month type it again. Throws. */
export const ownerBirthdayClear = user => call('owner_birthday_clear', { p_user: user })
/** Rafael only: { db_mb, files_mb, files, views_week, avg_clip_mb, errors: [{ place, message, version, n, last }], orphans } or null. */
export const ownerHealth = () => call('owner_health').catch(() => null)
