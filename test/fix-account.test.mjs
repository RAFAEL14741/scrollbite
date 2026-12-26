// node test/fix-account.test.mjs : notifications stay off, plates survive a lost request, a test account takes no saved places, a half-done new password.
import assert from 'node:assert'
const bag = () => { const o = {}; return { getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = String(v) }, removeItem: k => { delete o[k] } } }
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value })
def('localStorage', bag()); def('sessionStorage', bag()); def('location', new URL('https://sb.test/')); def('addEventListener', () => {}); def('dispatchEvent', () => {})
let sub = null, answer = () => null; const asked = []
const pushManager = { getSubscription: async () => sub, subscribe: async o => (sub = { endpoint: 'https://push.test/1', options: o, toJSON: () => ({ endpoint: 'https://push.test/1', keys: { p256dh: 'a', auth: 'b' } }), unsubscribe: async () => { sub = null } }) }
def('navigator', { userAgent: 'test', onLine: true, serviceWorker: { ready: Promise.resolve({ pushManager }), getRegistration: async () => ({ pushManager }) } })
def('window', { PushManager: 1, Notification: 1 }); def('Notification', { permission: 'granted', requestPermission: async () => 'granted' })
def('fetch', async (u, o = {}) => { const what = `${o.method || 'GET'} ${String(u).split('/v1/')[1].split('?')[0]}`, body = o.body ? JSON.parse(o.body) : null; asked.push(what); const [status, x] = answer(what, body) || [200, null]; return new Response(status === 204 ? null : JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } }) })
const { sb } = await import('../src/db.js'); let email = 'me@sb.test', who = 'u1'; sb.auth.getSession = async () => ({ data: { session: { access_token: 't', user: { id: who, email } } } })

// ---- notifications: off stays off at the next start
{ const F = await import('../src/db/flags.js'), P = await import('../src/push.js'); let add = true
  answer = w => (w.endsWith('app_flags') ? [200, { push: true }] : w.endsWith('push_key') ? [200, 'A'.repeat(88)] : w.endsWith('push_add') ? [200, add] : [200, true]); await F.flags()
  await P.keepFresh(); assert.equal(sub, null, 'nobody asked: nothing is signed up')
  add = false; assert.equal(await P.turnOn(), 'again'); add = true; assert.equal(await P.turnOn(), 'ok')
  sub = null; await P.keepFresh(); assert.ok(sub, 'a lost address is renewed')
  who = 'u2'; asked.length = 0; await P.keepFresh(); assert.equal(sub, null, 'the next person does not take over the yes'); assert.ok(!asked.some(a => a.endsWith('push_add')))
  who = 'u1'; await P.keepFresh(); assert.equal(sub, null, 'the old yes is gone'); assert.equal(await P.turnOn(), 'ok'); assert.ok(sub)
  await P.turnOff(); assert.equal(sub, null); await P.keepFresh(); assert.equal(sub, null, 'off stays off') }

// ---- plates: the second request fails
{ const Q = await import('../src/db/quiet.js'); let rows, fail
  answer = (w, b) => { if (w === 'GET rest/v1/profile_plates' || w === 'GET profile_plates') return [200, rows]; if (w.startsWith('DELETE')) { rows = []; return [204] } if (fail-- > 0) return [400, { code: 'X', message: 'no' }]; rows = b; return [201, null] }
  const ids = () => rows.map(r => r.place_id), start = n => { rows = [{ pos: 1, place_id: 'a' }, { pos: 2, place_id: 'b' }]; fail = n }
  start(1); await Q.setPlates('u1', ['c']); assert.deepEqual(ids(), ['c'], 'tried once more')
  start(2); await assert.rejects(Q.setPlates('u1', ['c'])); assert.deepEqual(ids(), ['a', 'b'], 'the old ones are back')
  start(0); await Q.setPlates('u1', []); assert.deepEqual(ids(), []) }

// ---- what a guest saved does not go into a test account
{ const G = await import('../src/db/guest.js'), { MAIL } = await import('../src/try/mark.js'); G.toggleGuestSave({ osm_id: 'node/1', key: 'node-1', name: 'Casa Lola', kind: 'food', lat: 40, lng: -75 })
  email = 'x' + MAIL; assert.equal(await G.moveGuestSaves(async () => {}), 0); assert.equal(G.guestSaves().length, 1)
  email = 'me@sb.test'; assert.equal(await G.moveGuestSaves(async () => {}), 1); assert.equal(G.guestSaves().length, 0) }

// ---- a new password with a code
{ const A = await import('../src/db/account.js'); let code = { error: { code: 'otp_expired', message: 'expired', status: 403 } }, pw = { error: { code: 'same_password', message: 'same', status: 422 } }
  sb.auth.verifyOtp = async () => { assert.ok(A.resetting(), 'the form is held before anybody is signed in'); return code }; sb.auth.updateUser = async () => pw; sb.auth.signOut = async () => ({ error: null }); answer = () => [200, { ok: true }]
  assert.equal((await A.resetWithCode('a@b.co', '123456', 'longenough')).reason, 'code'); assert.equal(A.resetting(), false)
  code = { data: {}, error: null }; assert.equal((await A.resetWithCode('a@b.co', '123456', 'longenough')).reason, 'same'); assert.ok(A.codeTaken())
  pw = { data: {}, error: null }; assert.deepEqual(await A.newPassword('another one'), { ok: true }); A.endReset(); assert.equal(A.resetting(), false) }
console.log('fix-account: all good')
process.exit(0)
