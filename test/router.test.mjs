// The history of a phone answers a step back LATE. Closing a sheet and going somewhere in the same moment must end with address and screen saying the same.
import assert from 'node:assert'
const L = {}, H = { list: [], at: -1 }
globalThis.addEventListener = (k, f) => (L[k] ||= []).push(f)
globalThis.location = { protocol: 'https:', pathname: '/', search: '', hash: '', href: 'https://x/' }
const setLoc = u => { const n = new URL(u, 'https://x'); Object.assign(location, { pathname: n.pathname, search: n.search, hash: n.hash }) }
globalThis.history = {
  get state() { return H.list[H.at]?.st ?? null }, get length() { return H.list.length },
  pushState(st, _, u) { H.list = H.list.slice(0, H.at + 1); H.list.push({ st, u: u || location.pathname }); H.at++; setLoc(H.list[H.at].u) },
  replaceState(st, _, u) { if (H.at < 0) { H.list = [{}]; H.at = 0 } H.list[H.at] = { st, u: u || H.list[H.at].u || '/' }; setLoc(H.list[H.at].u) },
  go(n) { setTimeout(() => { if (H.at + n < 0) return; H.at += n; setLoc(H.list[H.at].u); L.popstate.forEach(f => f({ state: H.list[H.at].st })) }, 25) }, back() { this.go(-1) } }
try { globalThis.sessionStorage = { getItem: () => null, setItem() {}, removeItem() {} } } catch { /* there */ }
const r = await import('../src/router.js'), wait = ms => new Promise(f => setTimeout(f, ms))
r.start(); let screen = '/'; r.listen(p => { screen = p }); const go = p => { r.push(p); screen = p }, end = async (want, len, what) => { await wait(80); assert.deepEqual([screen, r.current(), H.list[H.at].st.sb, H.at, r.hasLayer()], [want, want, want, len, false], what) }
go('/you'); r.pushLayer(); r.popLayer(); go('/place/node-1'); await end('/place/node-1', 2, 'a sheet closes and opens a page')
r.back(); await end('/you', 1, 'Back from it')
r.pushLayer(); go('/place/node-2'); await end('/place/node-2', 2, 'a page takes the sheet\'s place')
r.pushLayer(); r.popLayer(); r.back(); await end('/you', 1, 'a sheet closes and the page goes back')
r.pushLayer(); r.popLayer(); r.pushLayer(); await wait(80); assert.equal(H.list[H.at].st.layer, true, 'one sheet after another has its own entry'); r.popLayer(); await end('/you', 1, 'and closes')
r.pushLayer(); r.popLayer(); r.pushLayer(); r.popLayer(); await wait(80); await end('/you', 1, 'open, close, open, close in one breath')
r.pushLayer(); r.popLayer(); r.replace('/friends'); screen = '/friends'; await end('/friends', 1, 'a sheet closes and the page is replaced')
r.pushLayer(); r.popLayer(); r.pushLayer(); r.popLayer(); go('/map'); await end('/map', 2, 'twice and then a page')
console.log('router: the late step back never hits a new page')
