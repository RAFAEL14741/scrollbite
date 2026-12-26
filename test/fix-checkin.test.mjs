// node test/fix-checkin.test.mjs : clips that wait for signal, stop when they are deleted, and do not count the time a phone was locked.
import assert from 'node:assert'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'

const DB = `export const calls = globalThis.calls; export const uploadFile = (b, path, blob, type, on, signal) => globalThis.upload(path, signal); export const addClip = async r => { calls.push('clip ' + r.id) }; export const deleteClip = c => globalThis.away(c); export const noNet = NONET; export const removeFile = (b, path) => { calls.push('gone ' + path) }`.replace('NONET', () => /export const noNet = (.+)/.exec(readFileSync(new URL('../src/db.js', import.meta.url), 'utf8'))[1]) // the real one
const fake = { './db.js': DB, './db/flags.js': 'export const flags = async () => ({ posting: true })', './demo.js': 'export const isDemo = () => false' }
registerHooks({ resolve: (s, c, next) => (c.parentURL?.endsWith('/src/uploads.js') && fake[s] ? { url: 'data:text/javascript,' + encodeURIComponent(fake[s]), shortCircuit: true } : next(s, c)) })
globalThis.calls = []; globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} }
const timers = [], real = setTimeout; globalThis.setTimeout = (f, ms) => { timers.push({ f, ms }); return timers.length }; globalThis.clearTimeout = n => { if (timers[n - 1]) timers[n - 1].f = null }
const settle = () => new Promise(ok => real(ok, 20)), job = id => ({ id, me: 'me', key: 'k', place: { name: 'Casa Lola' }, kind: 'video', blob: {}, type: 'video/mp4', ext: 'mp4', poster: null })
const U = await import('../src/uploads.js'); U.setHooks({ ensure: async () => 'place' })

// ---- weak signal: it goes on by itself, a little later every time
let bad = 2; globalThis.upload = async () => { if (bad-- > 0) throw new Error('network') }
U.enqueue(job('a')); await settle(); assert.equal(U.snapshot()[0].state, 'stuck'); assert.equal(timers.at(-1).ms, 3000)
timers.at(-1).f(); await settle(); assert.equal(timers.at(-1).ms, 10000); assert.deepEqual(calls, [])
document.hidden = true; timers.at(-1).f(); await settle(); assert.equal(U.snapshot()[0].state, 'stuck') // away: it waits
document.hidden = false; timers.at(-1).f(); await settle(); assert.deepEqual(calls, ['clip a']); assert.equal(U.snapshot().length, 0)

// ---- the server says no for good: no timer
let n = timers.length; globalThis.upload = async () => { throw Object.assign(new Error('big'), { code: 'big' }) }
U.enqueue(job('b')); await settle(); assert.equal(timers.length, n); await U.drop('b')

// ---- the storage refuses it: no timer either, a tap tries again
calls.length = 0; globalThis.upload = async () => { throw Object.assign(new Error('upload 403'), { code: 'server' }) }
U.enqueue(job('d')); await settle(); assert.equal(U.snapshot()[0].state, 'stuck'); assert.equal(timers.length, n)
globalThis.upload = async () => {}; U.retry('d'); await settle(); assert.deepEqual(calls, ['clip d']); assert.equal(U.snapshot().length, 0)

// ---- deleted after the server may have it: it goes there first, and stays here while that does not work
calls.length = 0; globalThis.upload = async () => { throw new Error('network') }; globalThis.away = async () => { throw new Error('network') }
globalThis.indexedDB = { open: () => { const r = {}; queueMicrotask(() => { r.result = { close() {}, transaction: () => { const t = { objectStore: () => ({ getAll: () => ({ result: [{ ...job('e'), poster: {} }] }), put() {}, delete() {} }) }; queueMicrotask(() => t.oncomplete()); return t } }; r.onsuccess() }); return r } }
await U.resume('me'); await settle(); assert.equal(await U.drop('e'), false); assert.equal(U.snapshot()[0].state, 'stuck'); assert.equal(U.snapshot()[0].soft, false)
let gone; globalThis.away = c => { gone = c; U.retry('e'); return Promise.resolve() } // a retry in the middle sends nothing
globalThis.upload = async () => { calls.push('sent') }; assert.equal(await U.drop('e'), true); await settle(); assert.deepEqual(gone, { id: 'e', media_path: 'me/e.mp4', poster_path: 'me/e-cover.jpg' }); assert.deepEqual(calls, []); assert.equal(U.snapshot().length, 0)
delete globalThis.indexedDB

// ---- signed out in the middle: stopped, never published, what went up goes away
let done; calls.length = 0; let cut = null; globalThis.upload = (_, signal) => { cut = signal; return new Promise(ok => { done = ok }) }
U.enqueue(job('c')); await settle(); await U.wipe(); assert.equal(cut.aborted, true); done(); await settle()
assert.deepEqual(calls, ['gone me/c.mp4']); assert.equal(U.snapshot().length, 0)

// ---- a locked phone is not a slow phone
const { patience } = await import('../src/shrink.js')
{ const p = patience(45000, 12000, 0); assert.equal(p.slow(500, false), false); assert.equal(p.slow(60000, false), false); for (let t = 60500; t <= 71500; t += 500) assert.equal(p.slow(t, false), false); assert.equal(p.slow(72000, false), true) }
{ const p = patience(45000, 12000, 0); for (let t = 500; t <= 30000; t += 500) assert.equal(p.slow(t, true), false) } // hidden, and still ticking
console.log('fix-checkin: ok')
