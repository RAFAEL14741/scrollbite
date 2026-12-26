// node test/logic.test.mjs : the plain rules behind the screens. Order of places, search, invites, links, password links, hidden data in videos.
import assert from 'node:assert'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// A browser, as little of it as these files need.
const bag = () => { const o = {}; return { getItem: k => o[k] ?? null, setItem: (k, v) => { o[k] = String(v) }, removeItem: k => { delete o[k] }, key: i => Object.keys(o)[i] ?? null, get length() { return Object.keys(o).length }, dump: () => JSON.stringify(o) } }
const def = (k, value) => Object.defineProperty(globalThis, k, { configurable: true, writable: true, value })
def('localStorage', bag()); def('sessionStorage', bag())
let jar = {}; def('document', { get cookie() { return Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') }, set cookie(s) { const [k, v] = s.split(';')[0].split('='); if (/max-age=0/.test(s)) delete jar[k]; else jar[k] = v }, addEventListener() {} })
const at = u => { const x = new URL(u); def('location', x); def('history', { state: null, trail: [], replaceState(st, _, to) { this.state = st; if (to) { def('location', new URL(to, location.href)); this.trail.push(location.href) } }, pushState(st, _, to) { this.replaceState(st, _, to) } }) }
def('addEventListener', () => {}); at('https://sb.test/')

const P = await import('../src/places.js'), H = await import('../src/hours.js'), F = await import('../src/feed.js'), I = await import('../src/invite.js'), M = await import('../src/media.js'), D = await import('../src/demo.js')
D.setAccount(null)
const now = { day: 1, mins: 19 * 60, holiday: false }, late = { day: 1, mins: 23 * 60 + 30, holiday: false }, me = { lat: 40.0362, lng: -75.0465, real: true, label: 'you' }
const place = (n, name, cuisine, dLat, hours = null, kind = 'food') => P.put({ osm_id: `node/${n}`, id: `id-${n}`, name, cuisine, kind, lat: me.lat + dLat, lng: me.lng, hours })
const taq = place(1, 'Casa Lola', 'Mexican', 0.004, 'Mo-Su 11:00-23:00'), dunno = place(2, 'Slice House', 'Pizza', 0.001), shut = place(3, 'Early Pizza', 'Pizza', 0.0005, 'Mo-Su 07:00-15:00'), tight = place(4, 'Almost Closed', 'Burger', 0.002, 'Mo-Su 07:00-19:10'), wing = place(5, 'The Corner', 'Bar', 0.003, 'Mo-Su 16:00-02:00', 'bars'); place(6, 'Far Tacos', 'Mexican', 0.2, 'Mo-Su 00:00-24:00')
const names = l => l.map(r => r.place.name)

// ---- open, then unknown, then closed
assert.deepEqual([taq, dunno, tight, shut].map(p => H.openRank(p, now, 5)), [0, 1, 2, 3]); assert.equal(H.openKind(tight, now), 'open'); assert.equal(H.openKind(tight, now, 5), 'closed')
assert.deepEqual(names(P.sortOpen([shut, dunno, tight, wing, taq], me, now)), ['The Corner', 'Casa Lola', 'Slice House', 'Almost Closed', 'Early Pizza'])
{ const g = P.groupOpen([shut, dunno, taq], me, now); assert.deepEqual([g.open, g.unknown, g.closed].map(names), [['Casa Lola'], ['Slice House'], ['Early Pizza']]) }
assert.deepEqual(names(P.openNear(me, now, 5)), ['The Corner', 'Casa Lola', 'Slice House']); assert.deepEqual(names(P.openNear(me, late, 1)), ['The Corner'])
assert.equal(P.nextOpen(shut, me, now).place.name, 'Casa Lola'); assert.equal(P.nextOpen(shut, me, late), null)

// ---- search: dishes, food words, and never a blank answer
const clips = [{ id: 'c1', user_id: 'u', place_id: 'id-2', dish: 'Double burger', caption: '', at: 5 }, { id: 'demo-c-b1', user_id: 'demo-u-dev', place_id: 'demo-burger', dish: 'Cheeseburger', at: 0 }], find = (q, o) => P.findPlaces(q, me, now, clips, o)
assert.deepEqual(names(find('tacos').hits), ['Casa Lola']); assert.deepEqual(names(find('Taco').hits), ['Casa Lola']); assert.equal(find('tacos').hits[0].why, 'food')
assert.deepEqual(names(find('wings').hits), ['The Corner']); assert.deepEqual(names(find('pizza').hits), ['Slice House', 'Early Pizza'])
assert.deepEqual(find('burger').hits.map(r => [r.place.name, r.why]), [['Slice House', 'dish'], ['Almost Closed', 'food']])
assert.deepEqual(names(find('casa').hits), ['Casa Lola']); assert.deepEqual(names(find('l\u00f2la').hits), ['Casa Lola'])
{ const r = find('sushi'); assert.deepEqual(r.hits, []); assert.ok(r.food); assert.deepEqual(names(r.near), ['The Corner', 'Casa Lola', 'Slice House']) }
assert.deepEqual(find('  ').near, []); assert.equal(P.foodWords('zzz'), null); assert.ok(P.foodWords('noodles').includes('ramen')); assert.ok(P.foodWords('ice cream').includes('gelato')); assert.equal(find('demo').hits.length, 0)
{ const craves = [{ id: 'burger', re: /burger/i }, { id: 'sushi', re: /sushi/i }], rows = [dunno, taq].map(p => ({ place: p, mi: P.miles(me, p) })), x = P.craveNear(craves, rows, 'ok', clips); assert.deepEqual(x.map(c => [c.crave.id, c.n, c.empty]), [['burger', 1, false], ['sushi', 0, true]]); assert.ok(!P.craveNear(craves, [], 'busy')[0].empty) }

// ---- where you are
const gps = (d, accuracy = 10) => ({ lat: me.lat + d, lng: me.lng, accuracy, at: Date.now() })
assert.equal(P.placeAt(gps(0)).name, 'Early Pizza'); assert.equal(P.placeAt(gps(0), undefined, 'node-2').name, 'Slice House'); assert.equal(P.placeAt(gps(0.1)), null); assert.equal(P.placeAt(gps(0, 900)), null); assert.equal(P.placeAt(null), null); assert.equal(P.placeAt({ ...gps(0), at: 1 }), null)
assert.equal(P.awayText(488), '1,600 feet'); assert.equal(P.awayText(3700), '2.3 miles'); for (const ua of ['iPhone', 'Android', 'x']) assert.equal(P.locationSteps(ua, false).length, 2)

// ---- demo places never mix with real ones
assert.equal(P.byKey('demo-pizza').name, 'Demo Pizza'); assert.equal(P.byKey('constructor'), null); P.put(P.byKey('demo-pizza')); assert.ok(![...P.PLACES.keys()].some(k => /demo/.test(k)))
{ const l = P.legOf(P.byKey('demo-pizza'), me, now); assert.ok(l.demo && l.ok && !l.real && l.dist === 'Demo Street'); assert.equal(P.mapsUrl(P.byKey('demo-pizza')), null) }
await D.setOn(false); assert.equal(P.byKey('demo-pizza'), null); await D.setOn(true)
// OpenStreetMap wins over what our own table says about calling and hours
P.put({ osm_id: 'node/9', name: 'Real', lat: 1, lng: 1, phone: '215', hours: null }); P.put({ osm_id: 'node/9', id: 'x', name: 'Real', lat: 1, lng: 1, phone: '666', website: 'https://evil.example' }); assert.equal(P.byKey('node-9').phone, '215'); P.PLACES.delete('node-9')

// ---- Watch: open first, demo after, your own practice clip on top only in the visit you made it
const feed = [{ id: 'a', user_id: 'u1', place_id: 'id-3', at: 9 }, { id: 'b', user_id: 'u2', place_id: 'id-2', at: 8 }, { id: 'c', user_id: 'u1', place_id: 'id-1', at: 1 }, { id: 'd', user_id: 'u1', place_id: 'id-6', at: 2 }]
assert.deepEqual(names(F.watchRows(feed, {}, me, now)), ['Casa Lola', 'Far Tacos', 'Slice House', 'Early Pizza']); assert.deepEqual(names(F.watchRows(feed, { u1: true }, me, now)), ['Slice House']); assert.deepEqual(names(F.watchRows(feed, {}, me, now, u => u === 'u2')), ['Slice House']); assert.equal(F.realNear(feed, {}, me), 3)
await D.addClip({ place_id: 'demo-tacos', sample: 'demo-c-t2', dish: 'Mine' }); { const l = F.demoRows(D.snapshot(), D.take(4)); assert.equal(l.length, 6); assert.deepEqual(l.map(r => r.lead), [false, true, false, false, false, false]); assert.equal(l[1].clips.length, 3); assert.equal(l[1].clips[0].dish, 'Mine'); assert.deepEqual(F.demoRows(D.snapshot(), D.take(0), u => u === 'demo-u-maya').map(r => r.k), ['demo-pizza', 'demo-tacos']) }
const T = s => Date.parse(s); assert.equal(F.dayOnly(T('2026-12-22T00:00:00Z'), T('2026-12-23T01:00:00Z')), 'today'); assert.equal(F.dayOnly(T('2026-12-22T00:00:00Z'), T('2026-12-22T02:00:00Z')), 'today'); assert.equal(F.dayOnly(T('2026-12-22T00:00:00Z'), T('2026-12-23T15:00:00Z')), 'yesterday'); assert.equal(F.dayOnly(0), '')

// ---- invites: every link carries yours, the owner's never leaves
at('https://rafael14741.github.io/scrollbite/?invite=bite-123#now=18:30'); I.catchInvite(); assert.equal(I.savedInvite(), 'BITE-123'); assert.ok(!/invite/.test(location.href)); assert.equal(location.hash, '#now=18:30')
assert.equal(I.shareUrl('/place/node-1'), 'https://rafael14741.github.io/scrollbite/place/node-1?invite=BITE-123'); assert.equal(I.shareUrl(), 'https://rafael14741.github.io/scrollbite/?invite=BITE-123'); assert.equal(I.shareUrl('/place/demo-pizza'), null); assert.equal(I.inviteUrl('X-99'), 'https://rafael14741.github.io/scrollbite/?invite=X-99')
at('https://sb.test/?sb=' + encodeURIComponent('/place/node-1?invite=FROM-404')); I.catchInvite(); assert.equal(I.savedInvite(), 'FROM-404'); assert.equal(location.search, '?sb=%2Fplace%2Fnode-1')
at('https://sb.test/?invite=OWNER-SECRET'); I.catchInvite(); assert.equal(I.savedInvite(), 'FROM-404'); assert.ok(!/OWNER/.test(location.href)); localStorage.setItem('sb-invite', 'OWNER-OLD'); jar['sb-invite'] = 'OWNER-OLD'; assert.equal(I.savedInvite(), ''); assert.ok(!/OWNER/.test(localStorage.dump() + document.cookie)); assert.equal(I.shareUrl('/place/node-1'), 'https://sb.test/place/node-1'); assert.equal(I.inviteUrl('OWNER-X'), null); assert.equal(I.saveInvite('owner-x'), false)
assert.equal(I.readInvite(' https://x.y/place/node-1?invite=ab-cd '), 'AB-CD'); assert.equal(I.readInvite('ab-cd'), 'AB-CD'); assert.equal(I.readInvite('hello there'), '')
I.saveDraft({ name: 'Kay', username: 'kay', email: 'k@x.co', password: 'hunter22', code: 'C-1' }); assert.deepEqual(I.joinDraft(), { name: 'Kay', username: 'kay', email: 'k@x.co' }); assert.ok(!/hunter22/.test(sessionStorage.dump())); I.clearDraft(); assert.equal(I.joinDraft().name, '')
for (const u of ['kaylagmail.com', 'kayla@x.y', 'kay.yahoo.com', 'k.gmail', 'demo.maya', 'ab', 'a b c']) assert.ok(I.usernameProblem(u), u); for (const u of ['kayla', 'kay.lee', 'demolition', 'comet', 'olive']) assert.equal(I.usernameProblem(u), '', u)

// ---- password links: the token leaves the address before anything runs, old links still open
const tok = 'ab'.repeat(32), fresh = async (u, n) => { at(u); const R = await import(`../src/router.js?${n}`); return [R, R.start()] }
for (const [i, u] of [`https://sb.test/#reset=${tok}`, `https://sb.test/reset/${tok}`, `https://sb.test/?sb=${encodeURIComponent('/reset/' + tok)}`].entries()) { const [R, p] = await fresh(u, i); assert.equal(p, '/reset', u); assert.equal(R.parse(p).key, tok); assert.equal(R.parse(p).page, 'reset'); assert.ok(!location.href.includes(tok)); assert.ok(!history.trail.slice(1).some(h => h.includes(tok)), 'never put back'); assert.ok(!JSON.stringify(history.state).includes(tok)) }
{ const [R, p] = await fresh('https://sb.test/place/node-5?invite=A#now=18:30', 9); assert.equal(p, '/place/node-5'); assert.equal(location.hash, '#now=18:30'); assert.equal(R.parse('/reset').key, '') }
assert.equal(I.resetUrl(tok), location.origin + '/#reset=' + tok)

// ---- hidden data in videos
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n); return b }, box = (t, ...c) => { const d = Buffer.concat(c.map(x => (typeof x === 'string' ? Buffer.from(x, 'latin1') : x))); return Buffer.concat([u32(d.length + 8), Buffer.from(t, 'latin1'), d]) }
const GEO = '+40.0362-075.0465/', trak = (type, off, sizes) => box('trak', box('tkhd', Buffer.alloc(84)), box('mdia', box('hdlr', u32(0), u32(0), type, Buffer.alloc(12)), box('minf', box('stbl', box('stsz', u32(0), u32(0), u32(sizes.length), ...sizes.map(u32)), box('stsc', u32(0), u32(1), u32(1), u32(sizes.length), u32(1)), box('stco', u32(0), u32(1), u32(off))))), box('udta', 'xyz' + GEO))
const head = box('ftyp', 'qt  '), film = 'PICTURES', mdat = box('mdat', film, GEO, GEO, 'SOUND')
const moov = box('moov', box('mvhd', Buffer.alloc(100)), trak('vide', head.length + 8, [film.length]), trak('meta', head.length + 8 + film.length, [GEO.length, GEO.length]), box('udta', box('\xa9xyz', GEO)), box('meta', 'com.apple.quicktime.location.ISO6709', GEO), box('smta', GEO))
const raw = Buffer.concat([head, mdat, moov, box('uuid', GEO), Buffer.from('SEFH stuck on behind' + GEO)]), out = Buffer.from(await (await M.scrubVideo(new Blob([raw]), 'video/mp4')).arrayBuffer())
assert.ok(!out.includes('40.0362') && !out.includes('ISO6709') && !out.includes('stuck')); assert.ok(out.includes(film) && out.includes('SOUND') && out.includes('vide')); assert.equal(out.subarray(0, head.length + 8 + film.length).compare(raw.subarray(0, head.length + 8 + film.length)), 0)
for (const bad of [Buffer.concat([head, mdat]), Buffer.from('not a video at all'), Buffer.concat([head, box('moov', box('cmov', 'x')), mdat])]) await assert.rejects(M.scrubVideo(new Blob([bad])), /could not be prepared/)
await assert.rejects(M.prepare(new File(['x'], 'a.webm', { type: 'video/webm' })), /does not work here/); await assert.rejects(M.prepare(new File(['x'], 'a.txt')), /Pick a video/)
if (spawnSync('ffmpeg', ['-version']).status === 0) { // a real file, when ffmpeg is here
  const dir = mkdtempSync(join(tmpdir(), 'sb-')), src = fileURLToPath(new URL('../src/parked/videos/s1.mp4', import.meta.url))
  for (const ext of ['mov', 'mp4']) for (const flags of ['use_metadata_tags', 'faststart+use_metadata_tags']) { const f = join(dir, 'a.' + ext), g = join(dir, 'b.' + ext); spawnSync('ffmpeg', ['-y', '-i', src, '-c', 'copy', '-metadata', `location=${GEO}`, '-metadata', `com.apple.quicktime.location.ISO6709=${GEO}`, '-movflags', flags, f]); assert.ok(existsSync(f)); const a = readFileSync(f); assert.ok(a.includes('40.0362'), 'the test file has a location'); const b = Buffer.from(await (await M.scrubVideo(new Blob([a]))).arrayBuffer()); assert.equal(b.length, a.length); assert.ok(!b.includes('40.0362')); (await import('node:fs')).writeFileSync(g, b); const sum = x => spawnSync('ffmpeg', ['-v', 'error', '-i', x, '-map', '0:v', '-f', 'md5', '-']); assert.equal(String(sum(g).stdout), String(sum(f).stdout)); assert.equal(String(sum(g).stderr), '') }
  rmSync(dir, { recursive: true })
}
console.log('logic ok')
