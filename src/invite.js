// invite.js — links that carry an invite, and what the join form keeps.
// An invite link (…/?invite=CODE, also on a place link) fills the code in for you. Kept in a cookie too, because iPhone copies
// cookies, but not other storage, when a site is put on the Home Screen. The owner's own code is never kept, shared or shown.
import { appBase } from './router.js'
const PLAN = /^[A-Za-z0-9_-]{22,40}$/ // the secret of a plan link is an invite too (sql 006), small and capital letters matter
const K = 'sb-invite', fine = c => (PLAN.test(c) && /[a-z]/.test(c)) || (/^[A-Z0-9-]{4,40}$/.test(c) && !/^OWNER/.test(c))
/** The code in whatever someone pasted: the code itself, or a link that has one. '' when there is none. */
export function readInvite(text) {
  const t = String(text || '').trim(), p = /\/t\/?#([A-Za-z0-9_-]{22,40})/.exec(t); if (p) return p[1]
  if (PLAN.test(t) && /[a-z]/.test(t) && /[A-Z0-9_]/.test(t)) return t
  const m = /[?&]invite(?:=|%3D)([A-Za-z0-9-]+)/i.exec(t), c = (m ? m[1] : t).toUpperCase(); return fine(c) ? c : ''
}
/** Keep a code on this phone. false when it is not one (or is the owner's). */
export function saveInvite(text) {
  const c = readInvite(text); if (!c) return false
  try { localStorage.setItem(K, c) } catch { /* the cookie may still work */ }
  try { document.cookie = `${K}=${c}; max-age=7776000; path=/; SameSite=Lax` } catch { /* they can type it */ }
  return true
}
/** At start: take the code out of the address. Also from ?sb=/place/x?invite=CODE, how a shared place arrives on GitHub Pages. */
export function catchInvite() {
  try {
    const u = new URL(location.href), sb = u.searchParams.get('sb'), inner = sb && sb.includes('?') ? new URLSearchParams(sb.slice(sb.indexOf('?') + 1).split('#')[0]) : null
    const has = u.searchParams.has('invite'), c = (has ? u.searchParams : inner)?.get('invite'); if (c == null) return
    saveInvite(c)
    u.searchParams.delete('invite'); if (inner?.has('invite')) { inner.delete('invite'); const rest = String(inner); u.searchParams.set('sb', sb.slice(0, sb.indexOf('?')) + (rest ? '?' + rest : '')) }
    history.replaceState(history.state, '', u.pathname + u.search + u.hash)
  } catch { /* storage blocked: they can still type it */ }
}
/** The invite on this phone, '' when there is none. Never the owner's. */
export function savedInvite() {
  let a = '', b = ''
  try { a = localStorage.getItem(K) || '' } catch { /* blocked */ } try { b = (document.cookie.match(/(?:^|; )sb-invite=([^;]+)/) || [])[1] || '' } catch { /* blocked */ }
  if (/^OWNER/i.test(a) || /^OWNER/i.test(b)) { try { localStorage.removeItem(K) } catch { /* blocked */ } try { document.cookie = `${K}=; max-age=0; path=/; SameSite=Lax` } catch { /* blocked */ } }
  return fine(a) ? a : fine(b) ? b : ''
}

// ---- links
const full = p => location.origin + appBase() + (p.startsWith('/') ? p : '/' + p)
/** The address to share for a page of the app: shareUrl('/place/node-1'), shareUrl('/'). Carries your invite when this phone has one. null for demo pages. */
export function shareUrl(path = '/') { if (/\/(place|go|u|create)\/demo[-._]/.test(path)) return null; const s = savedInvite(), c = PLAN.test(s) && /[a-z]/.test(s) ? '' : s, p = path.split(/[?#]/)[0]; return full(p) + (c ? `?invite=${c}` : '') }
/** An invite link for one code, for the owner's page. null for the owner's own code. */
export const inviteUrl = code => { const c = readInvite(code); return c ? `${full('/')}?invite=${c}` : null }
/** The one-time password link. The token sits behind the #, so it is never sent to the web host. */
export const resetUrl = token => `${full('/')}#reset=${token}`

// ---- the join form: what was typed stays until they join, for this visit. Never the password.
const D = 'sb-join', KEPT = ['name', 'username', 'email']
export const joinDraft = () => { const o = { name: '', username: '', email: '' }; try { const x = JSON.parse(sessionStorage.getItem(D) || '{}'); KEPT.forEach(k => { if (typeof x[k] === 'string') o[k] = x[k] }) } catch { /* blocked */ } return o }
export const saveDraft = f => { try { sessionStorage.setItem(D, JSON.stringify(Object.fromEntries(KEPT.map(k => [k, String(f[k] || '')])))) } catch { /* blocked */ } }
export const clearDraft = () => { try { sessionStorage.removeItem(D) } catch { /* blocked */ } }
/** What is wrong with a username, as a sentence, or ''. */
export function usernameProblem(u) {
  const v = String(u || '').trim().toLowerCase()
  if (/@/.test(v) || /.(gmail|yahoo|hotmail|outlook|icloud|protonmail|comcast|verizon)(\.?(com|net))?$/.test(v) || /.(aol|live|msn)\.?com$/.test(v) || /\.(com|net|org|edu|gov)$/.test(v)) return 'That looks like an email. Other members see your username, so pick something else.'
  if (/^demo[._]/.test(v)) return 'Usernames cannot start with demo. Try another one.'
  if (v.length < 3) return `${3 - v.length} more ${v.length === 2 ? 'letter' : 'letters'}.`
  return /^[a-z0-9._]{3,24}$/.test(v) ? '' : 'Use 3 to 24 letters, numbers, dots or underscores.'
}
