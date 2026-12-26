// Friends, chats and plans: which line answered which place, and who eats, in words.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { answerOf } from '../src/chat/lines.js'
import { whoIn } from '../src/plan/words.js'

const place = (id, from = 'ana') => ({ id, from_id: from, kind: 'place', body: null }), line = (id, body, more) => ({ id, from_id: 'me', kind: 'ready', body, ...more })
// Place A, place B, then "Been there" tapped on A: B keeps its buttons.
let all = [place('A'), place('B'), line('1', 'Been there')]
assert.equal(answerOf(all, 0, 'me', { A: '1' }), 'Been there'); assert.equal(answerOf(all, 1, 'me', { A: '1' }), null)
all = [...all, line('2', 'I\u2019m in')]
assert.equal(answerOf(all, 1, 'me', { A: '1', B: '2' }), 'I\u2019m in'); assert.equal(answerOf(all, 0, 'me', { A: '1', B: '2' }), 'Been there')
// Older chats know no links: the nearest place above the line. A line taken back answers nothing.
assert.equal(answerOf(all.slice(0, 3), 0, 'me'), null); assert.equal(answerOf(all.slice(0, 3), 1, 'me'), 'Been there')
assert.equal(answerOf(all.slice(0, 2), 0, 'me', { A: '1' }), null)
// Other lines, their lines, and the answer to a place sent in another way do not count.
assert.equal(answerOf([place('A'), line('1', 'On my way'), { id: '2', from_id: 'ana', kind: 'ready', body: 'I\u2019m in' }, line('3', "I'm in", { send_id: 's' })], 0, 'me'), null)
assert.equal(answerOf([place('A'), place('mine', 'me'), line('1', "I'm in")], 0, 'me'), "I'm in")

assert.equal(whoIn([], false), 'Nobody is in yet.'); assert.equal(whoIn(['You'], true), 'Nobody else yet.'); assert.equal(whoIn(['You'], false), 'You are in.')
assert.equal(whoIn(['Ana'], true), 'Ana is in.'); assert.equal(whoIn(['You', 'Ana'], false), 'You and Ana are in.')

// A vote kept for later: a busy server does not lose it, a real no does, and a newer one that waits stays.
const kept = {}; globalThis.localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] } }
const src = readFileSync(new URL('../src/db/plans.js', import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
let answer, during; const db = new Function('ask', 'isPractice', 'act', 'put', 'isDemo', 'placeOf', 'appBase', src + '; return { planVote, waitingVote }')(async () => { await during?.(); return answer }, () => false)
const T = 'x'.repeat(24), v = { name: 'Al', picks: [], answer: 'none' }, v2 = { ...v, answer: 'out' }
answer = { ok: false, reason: 'server' }; await db.planVote(T, v); assert.equal(db.waitingVote(T), null)
answer = { ok: false, reason: 'network' }; await db.planVote(T, v); assert.equal(db.waitingVote(T), v)
for (const reason of ['server', 'slow', 'network']) { answer = { ok: false, reason }; await db.planVote(T, v, true); assert.equal(db.waitingVote(T), v) }
answer = { ok: true }; during = async () => { during = null; answer = { ok: false, reason: 'network' }; await db.planVote(T, v2); answer = { ok: true } }
await db.planVote(T, v, true); assert.equal(db.waitingVote(T), v2)
answer = { ok: false, reason: 'closed' }; await db.planVote(T, v2, true); assert.equal(db.waitingVote(T), null)

// A message that failed goes out by itself, with no chat open. At sign-out nothing of yours stays.
const load = (f, names, args, vals) => new Function(...args, readFileSync(new URL(f, import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '') + '; return { ' + names + ' }')(...vals)
const waits = [], tick = () => new Promise(r => setImmediate(r)); let says = { ok: false, reason: 'network' }, tried = 0
const out = load('../src/chat/out.js', 'push, setWho, snapshot', ['chatSay', 'isPractice', 'setTimeout', 'clearTimeout', 'document', 'addEventListener'], [async () => { tried++; return says }, () => false, (f, ms) => { waits.push([f, ms]); return waits.length }, () => {}, { hidden: false }, undefined])
out.setWho('me'); out.push({ chat: 'c', body: 'On my way' }); await tick(); assert.equal(tried, 1); assert.equal(waits[0][1], 4000)
says = { ok: false, reason: 'server' }; waits[0][0](); await tick(); assert.equal(tried, 2); assert.equal(waits[1][1], 8000)
says = { ok: true }; waits[1][0](); await tick(); assert.equal(out.snapshot()[0].st, 'sent'); assert.equal(waits.length, 2)
kept['sb-answers-v1'] = '{"A":"1"}'; out.setWho(null); assert.equal(kept['sb-answers-v1'], undefined); assert.equal(out.snapshot().length, 0)

// An inbox answer from before you read the chat does not bring the number back. A newer line does.
let give; const row = at => [{ id: 'c', unread: 2, last: { at: new Date(at).toISOString() } }]
const box = load('../src/inbox.js', 'askInbox, readChat, snap, put', ['myChats', 'flagsNow', 'document'], [() => new Promise(r => { give = r }), () => ({ chat: true }), undefined])
box.put({ uid: 'me' }); let p = box.askInbox(); give(row(1000)); await p; assert.equal(box.snap().n, 2)
p = box.askInbox(); box.readChat('c', 1000); assert.equal(box.snap().n, 0); give(row(1000)); await p; assert.equal(box.snap().n, 0)
p = box.askInbox(); give(row(2000)); await p; assert.equal(box.snap().n, 2)
console.log('fix-people ok')
