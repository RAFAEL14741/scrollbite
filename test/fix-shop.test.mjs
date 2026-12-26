// node test/fix-shop.test.mjs : closing early in words, breaks, far special days, the shop list that would not load, and the draft of a page on a bad connection.
import { registerHooks } from 'node:module'
import { mock } from 'node:test'
import assert from 'node:assert'
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value }), kept = {}
def('localStorage', { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] } })
def('document', { hidden: false, addEventListener() {}, removeEventListener() {} }); def('addEventListener', () => {}); def('removeEventListener', () => {})
let online = false, asked = 0; def('fetch', async () => { asked++; if (!online) throw new TypeError('Failed to fetch'); return new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }) })
const S = await import('../src/db/shops.js'), { parseHours } = await import('../src/hours.js')

// ---- the list of shops: a failure is not "no shops", and asking again works
assert.deepEqual(await S.myShops('u1'), []); const once = asked; await S.myShops('u1'); assert.ok(asked > once, 'a failed list is asked again')
online = true; await S.myShops('u1', true); const n = asked; await S.myShops('u1'); assert.equal(asked, n, 'a real empty list is kept')

// ---- closing early
mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: Date.parse('2026-12-22T19:00:00Z') }) // a Tuesday, 2pm in Philadelphia
const at = (h, m = 0, day = 1) => ({ day, mins: h * 60 + m, holiday: false }), today = '2026-12-22', week = Array(7).fill([[960, 1320]]), place = { hours: 'Mo-Su 11:00-23:00' }
const day = (ranges, why, w = null) => ({ week: w, days: [{ day: today, closed: false, ranges, why }] }), text = p => S.specialDays(p)[0].text
assert.equal(text(day([], 'early', week)), 'Closed'); assert.equal(text(day(null, null, week)), 'Normal hours'); assert.equal(S.shopState(place, day([], 'early', week), at(14)).open, false)
assert.equal(text(day([[0, 1351]], 'early')), 'Closed from 10:31pm'); assert.equal(text(day([[600, 900]], null)), '10am to 3pm'); assert.equal(text(day([[960, 1200]], 'early', week)), '4pm to 8pm')
assert.equal(S.shopState(place, day([[0, 1200]], 'early'), at(9)).label, 'Closed, opens 11am', 'not open since midnight'); assert.equal(S.shopState(place, day([[0, 1200]], 'early'), at(18)).label, 'Open until 8pm')
assert.equal(S.shopState({}, day([[0, 1200]], 'early'), at(18)).known, false); assert.deepEqual([S.shopState({}, day([[0, 1200]], 'early'), at(20))].map(s => [s.known, s.open, s.label])[0], [true, false, 'Closed today'])
assert.equal(S.shopState(place, day([[960, 1200]], 'kitchen', week), at(20, 5)).label, 'Kitchen closed'); assert.equal(S.shopState(place, day([], 'sold', week), at(14)).label, 'Sold out for today'); assert.equal(text(day([[960, 1200]], 'kitchen', week)), 'Kitchen closed')
mock.timers.setTime(Date.parse('2026-12-23T06:30:00Z')); const late = Array(7).fill([[660, 1560]]) // 1:30 at night, open until 2, the kitchen closed at 1
assert.equal(S.shopState(place, day([[660, 1500]], 'kitchen', late), at(1, 30, 2)).label, 'Kitchen closed'); assert.equal(S.shopState(place, day([[660, 1200]], 'kitchen', late), at(12, 0, 2)).open, true, 'tomorrow is a normal day')
mock.timers.setTime(Date.parse('2026-12-22T19:00:00Z'))
// ---- far days, and a break
const far = { days: [{ day: '2027-01-20', closed: true }] }; assert.equal(S.specialDays(far).length, 0); assert.equal(S.specialDays(far, 120)[0].text, 'Closed')
assert.deepEqual(S.withBreak([660, 1320]), [[660, 900], [1020, 1320]]); assert.deepEqual(S.withBreak([600, 1200]), [[600, 900], [1020, 1200]]); assert.equal(S.withBreak([600, 700]), null); assert.equal(S.withBreak([1320, 1560]), null, 'no second opening after midnight'); assert.equal(S.withBreak([1200, 1620]), null); assert.ok(S.withBreak([1020, 1560]))
for (let a = 0; a < 1440; a += 15) for (let b = a + 180; b <= a + 1440; b += 15) { const w = S.withBreak([a, b]); if (!w) continue; const [x, y] = w; assert.deepEqual(parseHours(S.weekText(Array(7).fill(w))), Array(7).fill(w), `${a} ${b} can be read back`); assert.ok(x[0] === a && y[1] === b && x[1] - a >= 45 && b - y[0] >= 45 && y[0] - x[1] >= 60, `${a} ${b}`) }

// ---- the draft of a page, with a server that can be slow or away. React as little of it as the hook needs.
const srv = { page: { live: true, tone: 'red', updated_at: 1 }, draft: null, fail: null, wait: null, saves: 0 }
def('SRV', { builder: async () => ({ page: srv.page, draft: srv.draft, cut: {}, waiting: srv.waiting || [] }), dropPhotos() {}, keepPage() {},
  saveDraft: async (id, d) => { srv.saves++; const f = srv.fail; if (srv.wait) await srv.wait; if (f) return { ok: false, reason: f }; srv.draft = d; return { ok: true } },
  savePage: async (id, p) => { if (srv.wait) await srv.wait; if (srv.fail) return { ok: false, reason: srv.fail, say: 'no' }; srv.page = { ...srv.page, ...p, updated_at: srv.page.updated_at + 1 }; srv.draft = null; return { ok: true, value: srv.page } } })
let cells = [], i = 0, first = true, effects = []
def('REACT', { useState: v => { const k = i++; if (!(k in cells)) cells[k] = v; return [cells[k], x => { cells[k] = typeof x === 'function' ? x(cells[k]) : x }] }, useRef: v => { const k = i++; return (cells[k] ??= { current: v }) }, useCallback: f => { const k = i++; return (cells[k] ??= f) }, useEffect: f => { i++; if (first) effects.push(f) } })
const js = t => 'data:text/javascript,' + encodeURIComponent(t)
registerHooks({ resolve: (s, c, next) => (c.parentURL?.includes('useDraft') && s === 'react' ? { url: js('export const { useCallback, useEffect, useRef, useState } = globalThis.REACT'), shortCircuit: true } : c.parentURL?.includes('useDraft') && s.includes('db/shops') ? { url: js('export const { builder, dropPhotos, keepPage, saveDraft, savePage } = globalThis.SRV'), shortCircuit: true } : next(s, c)) })
const { useDraft } = await import('../src/shop/useDraft.js'), draw = () => { i = 0; const d = useDraft({ id: 'p', uid: 'u', name: 'Rosa', say() {} }); first = false; return d }, rest = async () => { for (let k = 0; k < 40; k++) await Promise.resolve() }, tick = async ms => { mock.timers.tick(ms); await rest(); return draw() }
let offs = []; const open = async () => { cells = []; first = true; effects = []; draw(); offs = effects.map(f => f()); await rest(); return draw() }, close = () => offs.forEach(f => f?.())
let D = await open(); assert.equal(D.state, 'ok')
// a colour picked while "Put it live" runs stays
D.set({ known: 'the pie' }); D = await tick(700); assert.equal(srv.draft.known, 'the pie')
let go; srv.wait = new Promise(r => { go = r }); const out = D.publish(); await rest(); draw().set({ tone: 'green' }); go(); srv.wait = null; const r = await out; await rest(); D = draw()
assert.ok(r.ok); assert.equal(D.page.known, 'the pie'); assert.deepEqual(D.draft, { tone: 'green' }); assert.equal(D.n, 1); D = await tick(700); assert.equal(srv.draft.tone, 'green'); assert.equal(D.save, 'ok'); assert.equal(kept['sb-draft-p'], undefined)
// a failed save is tried again by itself, a refusal is not
srv.fail = 'server'; D.set({ line: 'Hi' }); D = await tick(700); assert.equal(D.save, 'no'); srv.fail = null; D = await tick(15000); assert.equal(D.save, 'ok'); assert.equal(srv.draft.line, 'Hi')
srv.fail = 'words'; D.set({ line: 'No' }); D = await tick(700); const s = srv.saves; D = await tick(60000); assert.equal(srv.saves, s, 'refused once, not asked again and again'); assert.equal(D.save, 'stuck', 'and it does not say that it keeps trying'); srv.fail = null
// a letter typed during a save is still to be saved
D.set({ line: 'A' }); srv.wait = new Promise(x => { go = x }); mock.timers.tick(700); await rest(); draw().set({ line: 'AB' }, false); go(); srv.wait = null; await rest(); assert.ok(kept['sb-draft-p'], 'the phone keeps it until it is saved'); D = await tick(700); assert.equal(srv.draft.line, 'AB'); assert.equal(D.save, 'ok')
// written without signal, closed (no endless tries), opened again with signal: it goes up at once
srv.fail = 'network'; D.set({ line: 'Kept' }); D = await tick(700); assert.equal(D.save, 'offline'); close(); await rest(); const z = srv.saves; mock.timers.tick(20000); await rest(); assert.equal(srv.saves, z)
srv.fail = null; D = await open(); await rest(); D = draw(); assert.equal(srv.draft.line, 'Kept'); assert.equal(D.save, 'ok'); assert.equal(kept['sb-draft-p'], undefined); close()
console.log('fix-shop ok')
process.exit(0)
