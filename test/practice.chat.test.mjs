// node test/practice.chat.test.mjs : the practice chat (src/practice). What she says fits, never comes twice in a row, survives a restart, and nothing asks the network.
import assert from 'node:assert'
import { mock } from 'node:test'
let kept = {}, calls = 0
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] }, key: i => Object.keys(kept)[i] ?? null, get length() { return Object.keys(kept).length } } })
globalThis.fetch = async () => { calls++; throw new Error('network') }
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-22T22:00:00Z') })
const demo = await import('../src/demo.js'), L = await import('../src/practice/lines.js'), { LINES } = await import('../src/chat/lines.js'); demo.setAccount(null)
let n = 0; const boot = () => import(`../src/practice/chat.js?${++n}`), bodies = l => l.map(m => m.body).reverse(); let c = await boot(), k = 0
const say = x => c.chatSay({ chat: 'practice', id: `practice-m-${++k}`, ...x }), all = () => c.getMessages('practice'), wait = ms => mock.timers.tick(ms), last = async () => (await all())[0]

// ---- the lines: enough of them, fit for everybody, no made-up facts about real places
const pools = [...Object.values(L.PLACE), ...Object.values(L.SAY), L.WON], every = [...pools.flat(), L.HELLO, L.ASK, L.EVERYBODY]
pools.forEach(p => { assert.ok(p.length >= 2); assert.equal(new Set(p).size, p.length) }); assert.equal(new Set(every).size, every.length)
every.forEach(t => { assert.ok(t.length <= 200, t); assert.doesNotMatch(t, /[\u2013\u2014]| - /, 'a dash: ' + t); assert.doesNotMatch(t, /\b(sexy|cute|love you|babe|beer|wine|drunk|calorie|diet|fat|skinny|weight|damn|hell)\b/i, t); assert.doesNotMatch(t, /how old|where do you live|your (name|number|address|school)/i, t) })
assert.deepEqual(Object.keys(LINES).filter(x => !L.SAY[x]), [], 'every ready line has an answer'); Object.keys(demo.places).forEach(p => assert.ok(L.PLACE[p.slice(5)], p))
for (const [t, want] of [['7:30?', 'time'], ['tomorrow at 8', 'time'], ['Do you like it spicy?', 'ask'], ['tacos??', 'food'], ['hahaha', 'ha'], ['lol', 'ha'], ['hey', 'hi'], ['thanks!', 'thanks'], ['Tonight?', 'tonight'], ['I\u2019m in', 'in'], ['are you a real person', 'made'], ['where do you live', 'private'], ['how old are you?', 'private'], ['i want to kill myself', 'heavy'], ['he hits me', 'heavy'], ['this traffic is killing me', 'any'], ['ok', 'yes'], ['nah', 'nope'], ['you are stupid', 'rude'], ['my cat sat on it', 'any'],
  // a cry for help, however it is typed. "Die of hunger" gets the serious answer on purpose
  ...['i wanna die', 'kms', 'I dont want to live anymore', 'I don\u2019t wanna be here', 'I want to be dead', 'my friend wants to die', 'my stepdad beats me', 'someone is touching me', 'he scares me', 'i feel unsafe at home', 'i am being abused', 'i want to die of hunger',
    'I dont feel safe at home', 'i want to end it all', 'i want to kill my self', 'i wana die', 'i want 2 die', 'i got hit by my dad', 'he beats me at home', 'they beat me', 'he beat me to the ground', 'he touches me there', 'he hits me there'].map(t => [t, 'heavy']),
  ...['Is this a real person?', 'is this AI?', 'is it real?', 'are you actually a real person', 'r u a bot', 'is maya real', 'am i talking to a real person', 'are you an actual person', 'am i talking to ai', 'are you a computer', 'are you for real', 'you real?', 'u a bot?'].map(t => [t, 'made']),
  ['is this a real taco place?', 'food'], ['is it real cheese?', 'ask'], ['is this a real place?', 'ask'], ['you beat me to it', 'any'], ['you beat me there', 'any'], ['you\'ll beat me here', 'any'], ['she beat me to the last slice', 'any'], ['she always beats me to it', 'any'], ['I was talking to a person at the counter', 'any'], ['that beat is good', 'any'], ['I do not want to go', 'any']]) assert.equal(L.kindOf(t), want, t)
L.SAY.heavy.forEach(t => assert.match(t, /988/))

// ---- the shapes of the server (messages of chat.js, plan_json)
let l = await all(); assert.equal(l.length, 2); assert.deepEqual(Object.keys(l[0]).sort(), ['at', 'body', 'clip_id', 'created_at', 'from_id', 'id', 'kind', 'marks', 'place_id', 'ready', 'send_id']); assert.equal(l[0].place_id, 'demo-pizza')
assert.equal((await say({ body: 'my number is 215 555 0101' })).reason, 'contact'); assert.equal((await say({ body: ' ' })).reason, 'empty'); assert.equal((await say({ place: '7b1a2c3d-0000-4000-8000-000000000000' })).reason, 'empty', 'a real place never gets in')
await say({ place: 'demo-tacos' }); assert.equal((await all()).length, 3); wait(2000); assert.equal((await all()).length, 3, 'she takes a moment'); wait(1500); l = await all(); assert.ok(L.PLACE.tacos.includes(l[0].body)); assert.deepEqual(l[1].marks, [{ user_id: 'demo-u-maya', mark: 'yum' }])
await say({ place: 'demo-tacos', clip: 'demo-c-t1' }); wait(3500); assert.ok(L.SAY.image.includes((await last()).body))
// a restart while she is typing: it comes, once
await say({ ready: 'in', body: LINES.in }); const before = (await all()).length; c = await boot(); wait(9000); l = await all(); assert.equal(l.length, before + 2); assert.equal(l[0].body, L.EVERYBODY); assert.ok(L.SAY.in.includes(l[1].body)); c = await boot(); wait(9000); assert.equal((await all()).length, before + 2)
// never the same line twice in a row, whatever you write, and the hint comes once
for (let i = 0; i < 40; i++) { await say(i % 3 ? { body: ['blah', 'hey', 'what?', 'lol'][i % 4] } : { ready: 'tonight', body: 'Tonight?' }); wait(6000) }
const hers = (await c.getMessages('practice')).filter(m => m.from_id === 'demo-u-maya').map(m => m.body); hers.forEach((b, i) => i && assert.notEqual(b, hers[i - 1])); assert.ok(hers.filter(b => b === L.EVERYBODY).length <= 1)
assert.equal((await all()).length, 40); assert.ok((await c.getMessages('practice', (await all()).at(-1).created_at)).length > 0, 'the older ones')
// take back: the answer on its way goes too
await say({ body: 'wrong chat' }); const id = (await last()).id, len = (await all()).length; await c.chatTakeBack(id); wait(9000); assert.ok(!(await all()).some(m => m.id === id)); assert.ok(L.SAY[L.kindOf('lol')] && len)
await c.chatMark((await last()).id, 'laugh'); assert.equal((await last()).marks[0].mark, 'laugh'); await c.chatMark((await last()).id, null); assert.equal((await last()).marks.length, 0)

// ---- the plan
let r = await c.planMake(['demo-tacos', 'demo-pizza', 'demo-noodles'], Date.now() + 3 * 36e5, []); assert.ok(r.ok); assert.match(r.token, /^practice-[A-Za-z0-9-]{11,31}$/); assert.match(r.token, /^[A-Za-z0-9_-]{20,40}$/, 'fits where the token of a link goes')
let p = await c.planSee(r.token); assert.deepEqual(Object.keys(p).sort(), ['changed', 'chat', 'closes_at', 'eat_at', 'host', 'id', 'mine', 'now', 'ok', 'options', 'state', 'tie', 'votes', 'winner', 'yours']); assert.equal(p.state, 'open'); assert.equal(p.votes.length, 0)
await c.planVote(r.token, { answer: 'vote', picks: ['demo-pizza'], name: 'You' }); wait(7000); p = await c.planSee(r.token); assert.deepEqual(p.votes.map(v => v.name), ['You', 'Maya', 'Dev', 'Nia']); assert.equal(p.state, 'open'); p.votes.forEach(v => assert.ok(v.picks.length)); assert.ok(p.mine.picks.includes('demo-pizza'))
p = await c.planPick(p.id, 'demo-pizza'); assert.equal(p.state, 'settled'); assert.equal(p.winner, 'demo-pizza'); assert.equal(p.changed, false); wait(3000); assert.match((await last()).body, /Demo Pizza/); assert.equal((await c.planPick(p.id, 'demo-tacos')).changed, true); assert.equal((await c.planPick(p.id, 'demo-sushi')).reason, 'closed')
assert.equal(c.look().plan.name, 'Demo Tacos'); assert.equal((await c.planSee('practice-nothing-here-000')).reason, 'gone'); wait(6 * 36e5); assert.equal((await c.planSee(r.token)).state, 'over'); assert.equal(c.look().plan, null)
r = await c.planMake(['demo-burger', 'demo-curry'], Date.now(), []); p = await c.planSee(r.token); await c.planOff(p.id); wait(9000); p = await c.planSee(r.token); assert.equal(p.state, 'off'); assert.equal(p.votes.length, 0, 'nobody votes in a plan that is off')
for (const set of [['demo-burger'], ['demo-curry', 'demo-brunch'], ['demo-donuts', 'demo-coffee', 'demo-sushi', 'demo-grill']]) { r = await c.planMake(set, Date.now() + 36e5, []); wait(7000); p = await c.planSee(r.token); const has = set.map(x => p.votes.filter(v => v.picks.includes(x)).length); assert.equal(Math.max(...has), 3, 'there is a winner to look at'); wait(3 * 36e5) }

// ---- whose it is: a guest who joins goes on, somebody else starts over, signing out (storage gone) and Start over too
const len2 = (await all()).length; demo.setAccount('u1'); assert.equal((await all()).length, len2); assert.ok((await all()).some(m => m.from_id === 'u1')); demo.setAccount('u2'); assert.equal((await all()).length, 2, 'another person sees nothing of it')
await say({ body: 'hey' }); await c.startOver(); wait(9000); assert.equal((await all()).length, 2); await say({ body: 'hey' }); assert.ok(Object.keys(kept).some(x => /^sb-demo-v1:practice/.test(x))); await demo.wipe(true); assert.equal(c.look().thread.last, null, 'the owner switched the demo off: gone with the rest')
assert.equal(calls, 0); console.log(`practice ok: ${every.length} lines, no request`)
