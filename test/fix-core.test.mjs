// What must hold after Safari threw the page away, on a dead line, and when somebody else signs in on the same phone.
import assert from 'node:assert'
const L = {}, H = { list: [], at: -1 }, box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) } }
globalThis.addEventListener = (k, f) => (L[k] ||= []).push(f)
globalThis.location = { protocol: 'https:', hostname: 'x', pathname: '/', search: '', hash: '', href: 'https://x/' }
const put = (n, st, u) => { H.at = n; H.list[n] = { st, u: u || H.list[n]?.u || '/' }; location.pathname = H.list[n].u }
globalThis.history = {
  get state() { return H.list[H.at]?.st ?? null }, pushState(st, _, u) { H.list = H.list.slice(0, H.at + 1); put(H.at + 1, st, u) }, replaceState(st, _, u) { put(Math.max(0, H.at), st, u) },
  go(n) { setTimeout(() => { if (H.at + n < 0) return; H.at += n; location.pathname = H.list[H.at].u; L.popstate.forEach(f => f({ state: H.list[H.at].st })) }, 10) }, back() { this.go(-1) } }
globalThis.sessionStorage = box(); globalThis.localStorage = box()
const wait = ms => new Promise(f => setTimeout(f, ms)); let n = 0, screen
const load = async () => { L.popstate = []; L.hashchange = []; const r = await import('../src/router.js?load=' + ++n); r.start(); screen = r.current(); r.listen(p => { screen = p }); return r }

let r = await load(); r.replace('/friends'); r.push('/place/node-1'); r.push('/place/node-2')
r = await load(); assert.equal(H.list.length, 3, 'a reload adds no entry'); assert.deepEqual([screen, r.baseTab(), r.trail().length], ['/place/node-2', 'friends', 2])
r.back(); await wait(30); assert.equal(screen, '/place/node-1', 'Back goes to the page before'); r.back(); await wait(30); assert.equal(screen, '/friends', 'and then to the tab')
r.push('/place/node-3'); r.pushLayer(); r = await load(); await wait(30); assert.deepEqual([r.current(), r.hasLayer(), H.at], ['/place/node-3', false, 1], 'the entry of a dead sheet goes away')
r.back(); await wait(30); assert.equal(screen, '/friends', 'one Back is enough')
sessionStorage.setItem('sb-stack', 'broken'); r.push('/place/node-4'); sessionStorage.setItem('sb-stack', 'broken'); r = await load(); assert.deepEqual([r.current(), r.previous()], ['/place/node-4', '/'], 'nothing kept: Watch under it, as before')

// The server, as far as db.js needs it.
const { sb, keptUser, getSharing, setSharing, checkIn, getMe, why } = await import('../src/db.js')
let rows = [], sent = [], wrote = [], alive = true
sb.auth.getSession = async () => ({ data: { session: alive ? { access_token: 'mine', user: { id: 'a' } } : null } })
globalThis.fetch = async (u, o) => {
  sent.push(new Headers(o.headers).get('authorization')); u = String(u)
  if (o.method === 'PATCH') { wrote.push(JSON.parse(o.body)); return new Response(null, { status: 204 }) }
  return new Response(JSON.stringify(/check_in/.test(u) ? { ok: true } : rows), { status: 200, headers: { 'content-type': 'application/json' } }) }
const login = id => localStorage.setItem('scrollbite-auth', JSON.stringify({ access_token: 'x', refresh_token: 'r', user: { id } }))
const visit = async l => { rows = l; wrote = []; await checkIn('p', { lat: 1, lng: 1, accuracy: 5 }); await wait(30); return wrote }
assert.equal(keptUser(), null); login('a'); assert.equal(keptUser().id, 'a')
await setSharing(true); assert.deepEqual(await visit([{ id: 2, shared: false }, { id: 1, shared: true }]), [{ shared: true }], 'her own yes holds for new visits')
assert.deepEqual(await visit([{ id: 2, shared: true }, { id: 1, shared: false }]), [{ shared: false }], 'off from another phone wins')
rows = [{ shared: false }]; assert.equal(await getSharing(), false, 'the visits say it'); rows = []; assert.equal(await getSharing(), true, 'no visits yet: the wish')
login('b'); assert.equal(await getSharing(), null, 'a yes of somebody else is not a yes'); assert.deepEqual(await visit([{ id: 3, shared: false }]), [], 'and changes nothing')
localStorage.setItem('sb-share-visits', 'yes'); rows = []; assert.equal(await getSharing(), null, 'an old answer without a name is unknown')
// No signal: the login is still kept, auth-js has no session.
alive = false; sent = []; const e = await getMe('b').then(() => null, x => x); assert.ok(e && /^No connection/.test(why(e, '')), 'no connection'); assert.equal(sent.length, 0, 'never as a guest')
localStorage.removeItem('scrollbite-auth'); await getMe('b').catch(() => {}); assert.match(sent[0], /^Bearer sb_publishable/, 'nobody signed in: the public key')

// Deleting a clip, or signing out, stops the upload that runs.
alive = true; const { uploadFile } = await import('../src/db.js'); let xhr = [], cut = new AbortController()
globalThis.XMLHttpRequest = class { upload = {}; constructor() { xhr.push(this) } open() {} setRequestHeader() {} send() { this.sent = true } abort() { this.cut = true; this.onabort() } }
let up = uploadFile('clips', 'a/1.mp4', 'x', 'video/mp4', null, cut.signal).then(() => 'ok', x => x.code); await wait(5); assert.equal(xhr[0].sent, true); cut.abort(); assert.deepEqual([await up, xhr[0].cut], ['stopped', true], 'stopped halfway')
assert.equal(await uploadFile('clips', 'a/2.mp4', 'x', 'video/mp4', null, cut.signal).catch(x => x.code), 'stopped'); assert.equal(xhr.length, 1, 'stopped before it began: nothing is sent')
up = uploadFile('clips', 'a/3.jpg', 'x', 'image/jpeg'); await wait(5); xhr[1].status = 200; xhr[1].onload(); await up // without a signal, as before

// "Nobody" is not remembered: they may be signing up right now. Somebody is.
const { getByUsername, fn } = await import('../src/db.js'), one = u => getByUsername(u), old = globalThis.fetch; let there = [], calls = 0
globalThis.fetch = async u => { u = String(u); if (/find_person/.test(u)) calls++; return new Response(JSON.stringify(/find_person/.test(u) ? there : []), { status: 200, headers: { 'content-type': 'application/json' } }) }
assert.equal(await one('newbie'), null); there = [{ id: 'n', username: 'newbie' }]; assert.equal((await one('newbie'))?.id, 'n', 'found once they are there'); await one('newbie'); assert.equal(calls, 2, 'and then remembered')
let hit; globalThis.fetch = async (u, o) => { hit = [String(u), o.method, o.body, new Headers(o.headers).get('authorization')]; return new Response('{"ok":true}', { status: 200 }) }
assert.deepEqual(await (await fn('orders', { action: 'order' })).json(), { ok: true }); assert.match(hit[0], /\/functions\/v1\/orders$/); assert.deepEqual(hit.slice(1), ['POST', '{"action":"order"}', 'Bearer mine']); globalThis.fetch = old

// Signing out: the demo orders go too, from the phone and from memory.
const S = await import('../src/orders/standin.js'), { SHOP } = await import('../src/orders/demo-shop.js'), { slots } = await import('../src/orders/rules.js'), realNow = Date.now; Date.now = () => Date.UTC(2026, 11, 25, 17, 3)
const buy = async token => { const r = await S.place({ key: SHOP.key, lines: [{ dish: SHOP.dishes.find(d => !d.off).id, n: 1 }], pickup: slots(Date.now(), SHOP)[2], name: 'Sam', token }); assert.ok(r.ok, r.say); return r.id }
let id = await buy('t1'); assert.ok(localStorage.getItem('sb-orders')); S.forget(); assert.equal(localStorage.getItem('sb-orders'), null); assert.equal((await S.order(id)).ok, false)
const set = localStorage.setItem; localStorage.setItem = () => { throw new Error('full') }; id = await buy('t2'); assert.ok((await S.order(id)).ok, 'kept in memory'); S.forget(); assert.equal((await S.order(id)).ok, false, 'memory is empty too'); localStorage.setItem = set; Date.now = realNow
console.log('fix-core: Back after a reload, no guest while signed in, sharing only when she said so, a deleted clip stops going up, nobody is not remembered, orders go on sign out'); process.exit(0)
