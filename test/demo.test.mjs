// node test/demo.test.mjs : the labelled demo. It fades, answers once, matches its own numbers and never leaves the phone.
import assert from 'node:assert'
import { mock } from 'node:test'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

// A phone: storage that outlives the app, a clock we move, and a network that only counts.
let kept = {}, calls = 0
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] }, key: i => Object.keys(kept)[i] ?? null, get length() { return Object.keys(kept).length } } })
globalThis.fetch = async () => { calls++; throw new Error('network') }
for (const k of ['XMLHttpRequest', 'WebSocket', 'EventSource']) globalThis[k] = class { constructor() { calls++; throw new Error('network') } }
mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-22T18:00:00Z') })
let boots = 0
const boot = async who => { const m = await import(`../src/demo.js?${++boots}`); const heard = []; m.onAnswer(x => heard.push(x)); if (who !== undefined) m.setAccount(who); return Object.assign({ heard }, m) } // the app opened again
const { PEOPLE, PLACES, CLIPS, COMMENTS, RATINGS, SENDS, ANSWERS } = await import('../src/demo/data.js'), { FILES } = await import('../src/demo/media.js')
const src = f => new URL(`../src/${f}`, import.meta.url), text = f => readFileSync(src(f), 'utf8')

// ---- the data
let d = await boot()
for (const [n, left] of [[0, 12], [1, 10], [2, 9], [4, 6], [6, 3], [7, 1], [8, 0], [50, 0]]) { assert.equal(d.count(n), left, `${n} real places`); assert.equal(d.take(n).length, left) }
assert.equal(d.take(7)[0].name, 'Demo Pizza')
assert.equal(PEOPLE.length, 6); assert.equal(PLACES.length, 12); assert.equal(CLIPS.length, 21)
const ids = [PEOPLE, PLACES, CLIPS, SENDS, Object.values(RATINGS).flat()].flat().map(x => x.id)
assert.equal(new Set(ids).size, ids.length); ids.forEach(i => { assert.match(i, /^demo-/); assert.ok(d.isDemo(i)) })
for (const real of ['node-123', '7b1a2c3d-0000-4000-8000-000000000000', null, undefined, '', {}, { id: null, key: 'way-9' }]) assert.equal(d.isDemo(real), false)
assert.ok(d.isDemo(PLACES[0]) && d.isDemo({ key: 'demo-pizza' }) && d.isDemoName('demo.maya') && !d.isDemoName('demolition'))
const person = new Set(PEOPLE.map(p => p.id)), place = new Set(PLACES.map(p => p.id)), clip = new Set(CLIPS.map(c => c.id))
PLACES.forEach(p => { assert.match(p.name, /^Demo /); assert.match(p.street, /^\d+ Demo Street$/); assert.ok(CLIPS.some(c => c.place_id === p.id)); for (const k of ['lat', 'lng', 'hours', 'phone', 'website', 'osm_id']) assert.equal(p[k], null) })
PEOPLE.forEach(p => { assert.match(p.username, /^demo\./); p.been.forEach(x => assert.ok(place.has(x))) })
CLIPS.forEach(c => { assert.ok(c.dish && c.caption, c.id); assert.ok(person.has(c.user_id) && place.has(c.place_id)); assert.ok(c.likes <= PEOPLE.length - 1); assert.equal(c.comments, (COMMENTS[c.id] || []).length) })
Object.entries(COMMENTS).forEach(([c, l]) => { assert.ok(clip.has(c)); l.forEach(x => assert.ok(person.has(x.user_id) && x.body)) })
Object.entries(RATINGS).forEach(([p, l]) => { assert.ok(place.has(p)); l.forEach(r => assert.ok(person.has(r.user_id) && r.stars >= 1 && r.stars <= 5)) })
Object.entries(ANSWERS.comments).forEach(([c, a]) => assert.equal(a.user_id, CLIPS.find(x => x.id === c).user_id, 'the one who filmed it answers'))
PLACES.forEach(p => ['demo-u-maya', 'demo-u-dev'].forEach(u => assert.ok(["I'm in", 'Saved it', 'Been there', 'Not for me'].includes(ANSWERS.sends[p.id][u]))))

// ---- the media: all there, each used once, none that crave.js shows as an example photo
assert.deepEqual(Object.keys(FILES).sort(), [...clip].sort())
const files = Object.values(FILES).map(f => f[0]), path = f => new URL(f, src('demo/')), hash = u => createHash('sha256').update(readFileSync(u)).digest('hex')
Object.values(FILES).flat().forEach(f => assert.ok(existsSync(path(f)), f))
CLIPS.forEach(c => assert.equal(c.kind, /\.mp4$/.test(FILES[c.id][0]) ? 'video' : 'image'))
assert.equal(new Set(files.map(f => hash(path(f)))).size, 21)
const examples = text('crave.js').match(/photos\/\{([^}]+)\}/)?.[1].split(',') || [] // none since the cut-outs replaced them
const shown = new Set(examples.map(x => hash(src(`parked/photos/${x}.webp`)))); files.forEach(f => assert.ok(!shown.has(hash(path(f))), `${f} is an example photo`))
assert.ok(!files.some(f => /\/r1\./.test(f)))
assert.deepEqual(readdirSync(src('demo/')).filter(f => /^demo_/.test(f)).sort(), files.filter(f => f.startsWith('./')).map(f => f.slice(2)).sort())
const globs = [...text('demo/media.js').matchAll(/glob\('([^']+)'/g)].map(m => new RegExp('^' + m[1].replace(/\./g, '\\.').replace('*', '\\w+').replace(/\{([^}]+)\}/g, (_, l) => `(${l.replace(/,/g, '|')})`) + '$'))
Object.values(FILES).flat().forEach(f => assert.ok(globs.some(g => g.test(f)), `${f} is not loaded by media.js`))

// ---- a guest practises
await assert.rejects(d.like(null, 'demo-c-p1'), /not ready/)
await d.setOn(true); d.setAccount(null)
const p1 = () => d.snapshot().clips.find(c => c.id === 'demo-c-p1'), list = async () => d.getComments('demo-c-p1')
assert.equal(d.snapshot(), d.snapshot()); assert.equal(d.snapshot().take(4).length, 6)
await d.like(null, 'demo-c-p1'); assert.equal(p1().likes, 6); await d.unlike(null, 'demo-c-p1'); assert.equal(p1().likes, 5); await d.like(null, 'demo-c-p1')
await d.addComment(null, 'demo-c-p1', ' Yum '); await d.addComment(null, 'demo-c-p1', 'Really')
assert.equal((await list()).length, 4); assert.equal((await list())[2].body, 'Yum'); assert.equal((await list())[2].user_id, null)
mock.timers.tick(4900); assert.equal(d.heard.length, 0); mock.timers.tick(200)
assert.equal(d.heard.length, 1); assert.equal(d.heard[0].person.name, 'Maya'); assert.equal(p1().comments, 5); assert.equal((await list()).length, 5)
await d.addComment(null, 'demo-c-p1', 'Again'); mock.timers.tick(20000); assert.equal(d.heard.length, 1); assert.equal(p1().comments, 6)
for (const c of CLIPS) assert.equal(d.snapshot().clips.find(x => x.id === c.id).comments, (await d.getComments(c.id)).length)
await d.addComment(null, 'demo-c-k2', 'Hello'); mock.timers.tick(20000); assert.equal(d.heard.length, 1) // not everyone replies
await d.addComment(null, 'demo-c-b2', 'Oops'); await d.deleteComment((await d.getComments('demo-c-b2'))[0].id); mock.timers.tick(20000); assert.equal((await d.getComments('demo-c-b2')).length, 0) // nothing left to answer
await d.addComment(null, 'demo-c-b2', 'Fries'); mock.timers.tick(20000); assert.equal((await d.getComments('demo-c-b2')).length, 2)

// people, sends, ratings, check-in
const v = () => d.snapshot(), to = (to_id, place_id) => d.send({ from_id: null, to_id, place_id })
assert.ok(v().isFriend('demo-u-maya') && v().followsMe('demo-u-dev') && !v().isFriend('demo-u-dev'))
await assert.rejects(to('demo-u-dev', 'demo-tacos')); await d.follow(null, 'demo-u-dev'); assert.ok(v().isFriend('demo-u-dev')); await d.follow(null, 'demo-u-sam'); assert.ok(v().iFollow('demo-u-sam') && !v().isFriend('demo-u-sam'))
await assert.rejects(to('demo-u-maya', 'node-1')); await assert.rejects(to('7b1a2c3d-0000-4000-8000-000000000000', 'demo-pizza')); await assert.rejects(d.save(null, 'node-1')); await assert.rejects(d.addComment(null, 'real', 'x'))
assert.equal(v().sends.filter(s => s.to_id === null && !s.answer).length, 1); await d.answer('demo-s-maya', "I'm in"); assert.equal(v().sends.find(s => s.id === 'demo-s-maya').answer, "I'm in")
await d.save(null, 'demo-pizza'); await d.addReview(null, 'demo-pizza', 4, 'Nice'); await d.addReview(null, 'demo-pizza', 5, 'Nicer'); assert.equal((await d.getReviews('demo-pizza')).length, 3); assert.equal((await d.getReviews('demo-pizza'))[0].stars, 5)
assert.deepEqual(await d.checkIn('demo-pizza'), { ok: true }); assert.equal(v().checkins.length, 1)
const own = await d.addClip({ place_id: 'demo-pizza', sample: 'demo-c-p2', dish: 'Mine' }); assert.match(own, /^demo-c-/)

// ---- closing the app 2 seconds after sending: the answer is there once
const before = d.heard.length; await to('demo-u-dev', 'demo-tacos'); mock.timers.tick(2000)
const saved = structuredClone(kept); mock.timers.reset(); mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-23T09:00:00Z') }); assert.equal(d.heard.length, before); kept = saved
d = await boot(null); assert.deepEqual(d.heard.map(x => x.text), ["I'm in"]); assert.equal(v().sends[0].answer, "I'm in"); mock.timers.tick(60000); assert.equal(d.heard.length, 1)
d = await boot(null); mock.timers.tick(60000); assert.equal(d.heard.length, 0); assert.equal((await list()).filter(c => c.user_id === 'demo-u-maya').length, 2) // one in the list, one answer
{ const s = d.withComment(d.EMPTY, { id: 'demo-m-x', clip_id: 'demo-c-p1', body: 'x', at: 0 }, 0), one = d.deliver(s, 5000), two = d.deliver({ ...one.state, due: s.due }, 5000); assert.equal(one.landed.length, 1); assert.equal(two.landed.length, 0); assert.equal(two.state.due.length, 0); assert.equal(d.merge(one.state, s).due.length, 0) }

// ---- joining takes the practice along, signing out leaves a clean guest
await d.addComment(null, 'demo-c-t1', 'On its way'); d.setAccount('u1')
assert.ok(v().likes['demo-c-p1'] && v().saves['demo-pizza'] && v().isFriend('demo-u-dev')); assert.equal(v().checkins[0].user_id, 'u1'); assert.equal((await list())[2].user_id, 'u1'); assert.ok(!('sb-demo-v1:guest' in kept))
mock.timers.tick(6000); assert.equal(d.heard.length, 1); d.setAccount('u1')
d.setAccount(null); assert.deepEqual([v().likes, v().saves, v().checkins, v().sends.length], [{}, {}, [], 1]); await d.save(null, 'demo-curry'); d.setAccount('u1'); assert.deepEqual(Object.keys(v().saves).sort(), ['demo-curry', 'demo-pizza'])

// ---- hide, show, done, off
d.hide(); assert.equal(v().take(0).length, 0); assert.ok(!v().active); d.show(); assert.equal(v().take(0).length, 12); d.finish(); assert.ok(v().done)
await d.setOn(false); assert.deepEqual(Object.keys(kept), ['sb-demo-on']); assert.ok(!v().active && !v().done && !v().likes['demo-c-p1'])
d = await boot(null); assert.ok(!v().on); kept = {}; d = await boot(null); assert.ok(v().on, 'never read before: on')
kept = { 'sb-demo-on': '1', 'sb-demo-v1:guest': '{"likes":[],"due":3,"comments":"x"' }; d = await boot(null); assert.equal(v().take(0).length, 12); kept['sb-demo-v1:guest'] = '{"likes":[],"due":3}'; d = await boot(null); assert.deepEqual(v().likes, {})

// ---- nothing left the phone, and nothing here could
assert.equal(calls, 0)
assert.deepEqual([...text('demo.js').matchAll(/from '([^']+)'/g)].map(m => m[1]), ['react', './demo/data.js', './demo/media.js'])
for (const f of ['demo.js', 'demo/data.js', 'demo/media.js']) assert.doesNotMatch(text(f), /\b(fetch|XMLHttpRequest|WebSocket|sendBeacon)\b|https?:/, f)
const real = {}; assert.equal(d.from('node-1', real), real); assert.notEqual(d.from('demo-pizza', real), real); assert.equal((await d.from('demo.maya', real).getByUsername('demo.maya')).id, 'demo-u-maya')
const dbNames = [...text('db.js').matchAll(/^export (?:const|async function|function) (\w+)/gm)].map(m => m[1]); Object.keys(d.from('demo-x', real)).forEach(k => assert.ok(dbNames.includes(k), `${k} is not in db.js`))
console.log('demo ok')
