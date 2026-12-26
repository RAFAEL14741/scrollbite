// try/in.js: one tap in, one tap out. A test account is a real account on the real server with an email nobody types or sees, so every
// button works and testers find each other. Signing out deletes it: nobody could ever get back into it.
import { join, justJoined, signIn, deleteAccount } from '../db/account'
import { sb } from '../db'
import { wipe } from '../uploads'
import { wipe as wipeDemo } from '../demo'
import { MAIL } from './mark'

const FOOD = ['Taco', 'Ramen', 'Bagel', 'Waffle', 'Mango', 'Pretzel', 'Dumpling', 'Nacho', 'Pickle', 'Noodle', 'Burrito', 'Pancake', 'Falafel', 'Cookie'], KIND = ['Sunny', 'Happy', 'Lucky', 'Cozy', 'Sleepy', 'Jolly', 'Brave', 'Funky']
const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n, hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('')
/** { username: 'taco.4821', name: 'Sunny Taco' } */
export const newcomer = () => { const f = FOOD[rnd(FOOD.length)]; return { username: `${f.toLowerCase()}.${1000 + rnd(9000)}`, name: `${KIND[rnd(KIND.length)]} ${f}` } }

let card = null // the login of the try that is under way. It stays until they are in: an answer that got lost must not make a second account
async function run(code) {
  card ||= { email: hex(16) + MAIL, password: hex(28), ...newcomer(), made: false }
  for (let i = 0; !card.made; i++) {
    const r = await join({ code, email: card.email, password: card.password, username: card.username, name: card.name }) // no birthday: the server then treats them as somebody under 18
    if (r.ok || r.reason === 'email_taken') card.made = true // taken = it was us, and only the answer got lost
    else if (r.reason === 'username_taken' && i < 7) card = { ...card, ...newcomer() }
    else return r
  }
  justJoined() // our own welcome says more
  const { name, email, password } = card
  for (let i = 1; i < 4; i++) {
    try { await signIn(email, password); card = null; return { ok: true, name } } catch (e) { if (e.status === 429) return { ok: false, reason: 'slow' } }
    await new Promise(r => setTimeout(r, 500 * i))
  }
  return { ok: false, reason: 'network' }
}
let going = null
/** -> { ok: true, name } or { ok: false, reason: 'network' | 'slow' | 'code' | 'age' | 'server' }. Two taps are one try. */
export const enter = code => (going ||= run(code).finally(() => { going = null }))

/** Is the account really gone? Only the server's own "no such user" counts: no connection or an old login is not that. */
const isGone = async () => { try { return (await sb.auth.getUser()).error?.code === 'user_not_found' } catch { return false } }
/** The test account and everything it posted, gone, and this phone as before. false = nothing changed (it was said). */
export async function leave({ signOut, oops }) {
  try { await deleteAccount() } catch (e) { if (!await isGone()) { oops(e, 'The test account is still there. Try again.'); return false } } // gone = the last try worked, and only its answer got lost
  await wipe().catch(() => {}); await wipeDemo().catch(() => {}); await signOut(true); return true
}
