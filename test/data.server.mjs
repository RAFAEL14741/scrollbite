// node test/data.server.mjs : src/db.js and src/db/*.js against the fake server, also when it says no or does not know a function. SB_PORT=5520 (default) picks the port.
import assert from 'node:assert'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const PORT = +(process.env.SB_PORT || 5520) + 7, FAKE = `http://localhost:${PORT}`, real = globalThis.fetch
const srv = spawn(process.execPath, [fileURLToPath(new URL('./fake-supabase.mjs', import.meta.url)), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => srv.kill()); await new Promise(ok => srv.stdout.once('data', ok))
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }), box = {}
def('localStorage', { getItem: k => box[k] ?? null, setItem: (k, v) => { box[k] = String(v) }, removeItem: k => { delete box[k] } }); def('sessionStorage', localStorage); def('addEventListener', () => {}); def('location', new URL('https://sb.test/')); def('document', { hidden: false, addEventListener() {}, removeEventListener() {} })
let offline = false; const calls = []
// Without vite the app's own address is in there: everything is sent to the fake server, and anything else is an error. Nothing here ever reaches the real one.
def('fetch', (u, o) => { const x = new URL(String(u?.url || u)); if (offline) return Promise.reject(new TypeError('fetch failed')); if (x.hostname !== 'oawndumyoobvmcrxldpj.supabase.co') throw new Error('who is that: ' + x.host); calls.push(x.pathname); return real(FAKE + x.pathname + x.search, o) })
const db = await import('../src/db.js'), A = await import('../src/db/account.js'), T = await import('../src/db/truth.js'), G = await import('../src/db/guest.js'), P = await import('../src/places.js')
const post = (p, b) => real(FAKE + p, { method: 'POST', body: JSON.stringify(b) }), rows = async () => (await real(FAKE + '/__db')).json(), reset = async o => { await db.signOut(); await post('/__reset', { scene: 'full', ...o }) }
const as = async (who, pw = 'password1') => { await db.signIn(`test${who}@example.com`, pw); return (await db.sb.auth.getSession()).data.session.user.id }, no = (p, reason) => p.then(r => assert.deepEqual([r.ok, r.reason], [false, reason]))
const Y = new Date().getFullYear(), form = (n, o) => ({ code: 'TEST-CODE', email: `${n}@x.co`, password: 'password1', username: n, name: n, year: 1999, month: 4, ...o })

// ---- age, counted the way the server counts: to the end of the birth month, in Philadelphia
{ const d = s => new Date(s); assert.equal(db.ageMonths(2013, 12, d('2026-12-22T12:00:00Z')), 155); assert.equal(db.ageMonths(2013, 11, d('2026-12-22T12:00:00Z')), 156); assert.equal(db.ageMonths(2013, 12, d('2027-01-01T03:00:00Z')), 155); assert.equal(db.ageMonths(2013, 12, d('2027-01-01T06:00:00Z')), 156); assert.ok(A.tooYoung(Y - 12, 1) && !A.tooYoung(Y - 14, 1)) }

// ---- joining
await reset({}); await no(A.join(form('zoe', { month: null })), 'date'); await no(A.join(form('zoe', { month: 13 })), 'date'); await no(A.join(form('zoe', { year: Y + 1 })), 'date'); assert.ok(!A.wasTooYoung())
await no(A.join(form('zoe', { code: 'NOPE' })), 'code'); await no(A.join(form('zoe@gmail.com'.split('@')[0] + '.gmail')), 'username'); await no(A.join(form('test.ana')), 'username_taken'); await no(A.join(form('zoe', { email: 'testana@example.com' })), 'email_taken'); await no(A.join(form('zoe', { password: 'short' })), 'password')
assert.equal((await A.join(form('zoe'))).ok, true); assert.equal(A.justJoined(), 'zoe'); await db.signIn('zoe@x.co', 'password1')
assert.deepEqual(await A.myAccount(), { birthday: true, adult: true, email: 'zoe@x.co', email_ok: false, how: 'invite', ways: ['email'], devices: 1 }); await no(A.setBirthday(1990, 1), 'already')
{ const n = calls.length; await no(A.join(form('kiddo', { year: Y - 12, month: 6 })), 'age'); assert.equal(calls.length, n, 'too young never leaves the phone'); assert.ok(A.wasTooYoung()); await no(A.join(form('kiddo')), 'age'); delete box['sb-age-no'] }
for (let i = 0; i < 10; i++) await A.join(form('zed', { code: 'X' + i })); await no(A.join(form('zed')), 'slow')
await reset({ server: 'today' }); assert.equal((await A.join(form('old'))).ok, true, 'the account function that is live now takes the same form'); assert.equal((await rows()).profiles.at(-1).username, 'old')
offline = true; await no(A.join(form('zed')), 'network'); offline = false

// ---- birthday later
await reset({ born: null }); let me = await as('me'); assert.equal((await A.myAccount()).birthday, false); await no(A.setBirthday(Y, 13), 'date'); assert.equal((await A.setBirthday(2000, 2)).ok, true); assert.equal((await A.myAccount()).adult, true)
await reset({ born: null }); me = await as('me'); await no(A.setBirthday(Y - 11, 1), 'age'); assert.ok(!(await rows()).profiles.some(p => p.id === me), 'the account is gone'); delete box['sb-age-no']

// ---- who sees whom
await reset({ kid: true }); me = await as('me'); let feed = await db.getFeed(); const kidClip = feed.find(c => c.dish === 'Hot chocolate')
assert.ok(kidClip.anon && kidClip.author.anon && kidClip.author.name === 'A member' && !kidClip.author.username); assert.ok(feed.filter(c => c !== kidClip).every(c => !c.anon && c.author.username)); await assert.rejects(db.addComment(me, kidClip.id, 'hi'), e => e.code === '42501')
assert.deepEqual((await db.searchPeople('test.a')).map(p => p.username), ['test.ana']); assert.deepEqual((await db.searchPeople('test.ki')), []); assert.deepEqual((await db.searchPeople('Test.Kid')).map(p => p.username), ['test.kid'], 'the exact name finds everybody'); assert.equal((await db.getByUsername('test.kid')).name, 'Test Kid'); assert.deepEqual(await db.searchPeople('demo.maya'), [])
{ const n = calls.length; await db.searchPeople('test.kid'); await db.searchPeople('test.kid'); assert.equal(calls.slice(n).filter(c => /find_person/.test(c)).length, 0, 'asked once') }
for (let i = 0; i < 45; i++) await db.sb.rpc('find_person', { p_username: 'nobody' + i }); await assert.rejects(db.searchPeople('nobody.here'), /Too many/)
{ const l = await db.getCheckins(), mine = l.filter(c => c.user_id === me), them = l.filter(c => c.user_id !== me); assert.equal(mine.length, 1); assert.equal(them.length, 1, 'Ana was at two places; the visit 45 minutes ago is not told yet') } // Bo is not a friend, Cy neither
await reset({}); me = await as('me'); { const d = await rows(), ana = d.profiles.find(p => p.username === 'test.ana').id; assert.ok(d.checkins.some(c => c.user_id === ana)); const l = await db.getCheckins(); const old = l.filter(c => c.user_id === ana); assert.equal(old.length, 1); assert.match(old[0].day, /^\d{4}-\d\d-\d\d$/); assert.equal(old[0].created_at, old[0].day + 'T17:00:00+00:00'); assert.equal(Object.keys(old[0]).sort().join(), 'created_at,day,place_id,user_id') }

// ---- sharing visits, kept for the next one
const taq = (await db.getPlaces()).find(p => p.name === 'Test Taqueria'), cafe = (await db.getPlaces()).find(p => /Coffee/.test(p.name)), at = p => ({ lat: p.lat, lng: p.lng, accuracy: 10 }), wait = ms => new Promise(r => setTimeout(r, ms)), shares = async id => (await rows()).checkins.filter(c => c.user_id === id).map(c => c.shared)
assert.equal(await A.getSharing(), true); await A.setSharing(false); assert.deepEqual(await shares(me), [false]); assert.equal((await db.checkIn(taq.id, at(taq))).ok, true); await wait(250); assert.deepEqual(await shares(me), [false, false]); assert.equal(await A.getSharing(), false)
delete box['sb-share-visits']; await db.checkIn(cafe.id, at(cafe)); await wait(250); assert.deepEqual(await shares(me), [false, false, false], 'off is carried over on another phone'); await A.setSharing(true); assert.deepEqual(await shares(me), [true, true, true]); await assert.rejects(db.checkIn('demo-pizza', at(taq)), /demo/)

// ---- what people say
assert.equal((await T.visitMore(taq, { paid: 2 })).ok, true); assert.equal((await T.visitMore(taq, { good: 'date' })).ok, true); await no(T.visitMore({ id: '00000000-0000-4000-8000-00000000dead' }, { paid: 1 }), 'visit'); await no(T.visitMore(taq, { paid: 9 }), 'server')
{ const s = (await T.placeSays([taq.id, taq.id, 'demo-pizza', null]))[taq.id]; assert.deepEqual(s, { paid: [0, 1, 0, 0], payers: 1, price: 2, good: {} }); await db.signOut(); await as('bo'); await db.checkIn(taq.id, at(taq)).catch(() => {}); await T.visitMore(taq, { paid: 3 }); await T.visitMore(taq, { good: 'date' }); await as('ana'); await T.visitMore(taq, { paid: 3 }); await db.signOut(); assert.deepEqual((await T.placeSays([taq.id]))[taq.id], { paid: [0, 1, 2, 0], payers: 3, price: 3, good: { date: 2 } }, 'guests read it too'); assert.deepEqual(await T.placeSays([]), {}) }

// ---- wrong map: one person, a second one, Rafael
const news = async () => { await T.loadNews(); return P.byKey('node-101') }; P.put(taq)
await no(T.placeTell(taq, 'gone'), 'signin'); await as('ana'); assert.equal((await T.placeTell(taq, 'shut')).ok, true); assert.ok(P.byKey('node-101').shut); P.forgetAreas(); assert.ok((await news()).shut, 'everybody hears it at once'); assert.equal((await T.placeTell(taq, 'gone')).ok, true); assert.ok(P.byKey('node-101').gone, 'you do not see it again'); P.forgetAreas(); assert.ok(!(await news()).gone, 'one person is not enough')
await no(T.placeTell(taq, 'eaten'), 'bad'); await as('bo'); await T.placeTell(taq, 'gone'); await db.signOut(); P.forgetAreas(); assert.ok((await news()).gone); assert.ok((await rows()).checkins.some(c => c.place_id === taq.id), 'visits stay')
await post('/__owner', {}); await as('ana'); await assert.rejects(T.ownerPlaceGone(taq, false), /owner only/); await as('me'); await T.ownerPlaceGone(taq, false); assert.ok(!P.byKey('node-101').gone); await T.ownerPlaceGone(taq, true); assert.ok(P.byKey('node-101').gone); await T.ownerPlaceGone(taq, false)
for (let i = 0; i < 12; i++) await db.sb.rpc('place_tell', { p_place: i % 2 ? taq.id : cafe.id, p_what: ['shut', 'wrong', 'gone'][i % 3] })
{ const k = await T.ownerCounts(); assert.ok(Array.isArray(k.days) && Array.isArray(k.told)) }

// ---- take this down, without an account
await reset({}); feed = await db.guestFeed(); assert.ok(feed.every(c => c.anon && c.author.name === 'A member')); const f = { kind: 'intimate', contact: 'me@x.co', true: true, clip: feed[0].id, words: 'That is me' }
await no(T.askRemoval({ ...f, true: false }), 'true'); await no(T.askRemoval({ ...f, contact: 'x' }), 'contact'); await no(T.askRemoval({ ...f, kind: 'boring' }), 'kind'); assert.deepEqual(await T.askRemoval(f), { ok: true, number: 1001 }); assert.ok(!(await db.guestFeed()).some(c => c.id === feed[0].id), 'hidden at once')
assert.deepEqual(await T.askRemoval({ ...f, kind: 'copyright', clip: feed[1].id }), { ok: true, number: 1002 }); assert.ok((await db.guestFeed()).some(c => c.id === feed[1].id)); assert.equal((await T.askRemoval({ kind: 'me', contact: '215 555 0100', true: true, clip: 'not-a-clip', link: 'https://x' })).number, 1003); await T.askRemoval(f); await T.askRemoval(f); await no(T.askRemoval(f), 'slow'); offline = true; await no(T.askRemoval(f), 'network'); offline = false
await assert.rejects(T.ownerRemovals(), e => e.code === '42501'); await post('/__owner', {}); await as('me'); { const l = await T.ownerRemovals(); assert.equal(l.length, 5); assert.equal(Math.round((Date.parse(l[0].due) - Date.parse(l[0].at)) / 36e5), 48); assert.equal(l[0].hidden, true); await T.ownerRemovalDone(1001, 'Hidden'); assert.equal((await T.ownerRemovals()).length, 4) }

// ---- switches, and the red one
{ const x = await A.flags(); assert.equal(x.posting, true); assert.equal(x.email, false); await A.ownerFlag('posting', false); assert.equal(A.flagsNow().posting, false); await assert.rejects(A.ownerFlag('nonsense', true), /no such switch/); assert.equal((await A.ownerHealth()).files > 0, true)
  await as('ana'); const c = (await db.getFeed())[0]; await assert.rejects(db.addComment((await db.sb.auth.getSession()).data.session.user.id, c.id, 'hi'), e => e.code === '42501' && /red_switch/.test(e.message)); await assert.rejects(A.ownerFlag('chat', true), /owner only/) }
T.countIt('open'); T.countIt('open'); T.countIt('secret'); await wait(150); assert.deepEqual(Object.values((await rows()).counts), [{ open: 2 }])

// ---- codes by email, passwords, sign out everywhere
await reset({ flags: { email: true } }); assert.deepEqual(await A.forgotPassword('nobody@x.co'), { ok: true }, 'never says who is here'); assert.deepEqual(await A.forgotPassword('TestMe@example.com '), { ok: true }); await no(A.forgotPassword('testme@example.com'), 'slow')
await no(A.resetWithCode('testme@example.com', '000000', 'newpassword'), 'code'); await no(A.resetWithCode('testme@example.com', '123456', 'short'), 'password'); assert.deepEqual(await A.resetWithCode('testme@example.com', '123 456', 'newpassword'), { ok: true }); assert.equal((await A.myAccount()).email_ok, true); await db.signOut(); await assert.rejects(as('me')); await as('me', 'newpassword')
await no(A.changePassword('wrong one', 'another1pass'), 'old'); await no(A.changePassword('newpassword', 'newpassword'), 'same'); assert.deepEqual(await A.changePassword('newpassword', 'another1pass'), { ok: true })
await no(A.changeEmail('testana@example.com'), 'taken'); assert.equal((await A.changeEmail('me2@example.com')).ok, true); await no(A.confirmNewEmail('me2@example.com', '999999'), 'code'); assert.equal((await A.confirmNewEmail('me2@example.com', '123456')).ok, true); assert.equal((await A.myAccount()).email, 'me2@example.com')
assert.equal((await A.signOutEverywhere()).ok, true); assert.equal((await db.sb.auth.getSession()).data.session, null)
await as('ana'); assert.equal((await A.sendEmailCode()).ok, true); await no(A.proveEmail('1'), 'code'); assert.deepEqual(await A.proveEmail('123456'), { ok: true, profile: true }, 'this phone knew the password: it stays'); assert.equal((await A.myAccount()).email_ok, true); await db.signOut(); await as('ana')
{ const d = await A.downloadMyData(), o = JSON.parse(await d.blob.text()); assert.match(d.name, /^scrollbite-\d{4}-\d\d-\d\d\.json$/); assert.equal(o.email, 'testana@example.com'); assert.ok(o.files.length && o.files.every(u => u.startsWith('https://') && u.includes('/object/public/clips/'))); assert.ok(o.rows['public.checkins']) }

// ---- saves without an account
await reset({}); P.PLACES.clear(); const spot = { osm_id: 'node/104', name: 'No Hours Test Pizza', cuisine: 'Pizza', kind: 'food', lat: 40.0382, lng: -75.0415 }, two = P.put(spot), three = P.put({ ...spot, osm_id: 'node/106', name: 'Other' })
assert.equal(G.toggleGuestSave(two), true); assert.equal(G.toggleGuestSave(three), true); assert.ok(G.guestSaved(two)); assert.equal(G.toggleGuestSave({ id: 'demo-pizza', name: 'x' }), null); P.PLACES.clear(); assert.deepEqual(G.guestSaves().map(x => x.place.name), ['Other', 'No Hours Test Pizza']); assert.ok(P.byKey('node-106'), 'known again after a restart')
me = await as('me'); const saveOne = async p => { if (p.name === 'Other' && !saveOne.ok) throw new Error('network'); const row = await db.addPlace(me, p); await db.save(me, row.id) }
assert.equal(await G.moveGuestSaves(saveOne), 1); assert.deepEqual(G.guestSaves().map(x => x.key), ['node-106'], 'what did not get through waits'); saveOne.ok = true; assert.equal(await G.moveGuestSaves(saveOne), 1); assert.equal(await G.moveGuestSaves(saveOne), 0); assert.equal(box['sb-guest-saves'], undefined); assert.equal((await db.getSaves(me)).length, 4)

// ---- a server that knows none of this yet: nothing breaks, nothing pretends
await reset({ server: 'today' }); me = await as('me'); await no(T.placeTell(taq, 'gone'), 'off'); await no(T.visitMore(taq, { paid: 1 }), 'off'); await no(T.askRemoval(f), 'off'); assert.deepEqual(await T.placeSays([taq.id]), {}); assert.equal(await A.myAccount(), null); await no(A.setBirthday(2000, 1), 'off'); assert.equal(await T.loadNews(), false); T.countIt('go'); await wait(80); { const n = calls.length; T.countIt('go'); await T.loadNews(); assert.equal(calls.length, n, 'not asked again') }
assert.ok((await db.getCheckins()).some(c => c.user_id !== me)); assert.deepEqual((await db.searchPeople('test.b')).map(p => p.username), ['test.bo']); assert.equal((await db.searchPeople('test.nobody')).length, 0); assert.equal((await A.flags()).chat, false)
console.log('server ok'); process.exit(0)
