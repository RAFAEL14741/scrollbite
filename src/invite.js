// invite.js — an invite link (…/?invite=CODE) fills the code in for you. Kept in a cookie too, because iPhone copies
// cookies, but not other storage, when a site is put on the Home Screen.
const K = 'sb-invite', ok = c => /^[A-Z0-9-]{4,40}$/.test(c)
export function catchInvite() {
  try {
    const u = new URL(location.href), c = (u.searchParams.get('invite') || '').trim().toUpperCase(); if (!u.searchParams.has('invite')) return
    if (ok(c)) { localStorage.setItem(K, c); document.cookie = `${K}=${c}; max-age=7776000; path=/; SameSite=Lax` }
    u.searchParams.delete('invite'); history.replaceState(history.state, '', u.pathname + u.search + u.hash)
  } catch { /* storage blocked: they can still type it */ }
}
export function savedInvite() { try { const c = localStorage.getItem(K) || (document.cookie.match(/(?:^|; )sb-invite=([^;]+)/) || [])[1] || ''; return ok(c) ? c : '' } catch { return '' } }
