// fix-watch.test.mjs — empty space in a video keeps no words, and a clip that did not load is loaded again. Run: node test/fix-watch.test.mjs
import assert from 'node:assert'
import { scrubVideo } from '../src/media.js'

const box = (t, body) => { const b = Buffer.from(body), h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8); h.write(t, 4, 'latin1'); return Buffer.concat([h, b]) }
const GEO = '+40.0362-075.0465/', head = box('ftyp', 'isom0000'), mdat = box('mdat', 'picture and sound')
for (const t of ['free', 'skip', 'wide']) {
  const raw = Buffer.concat([head, box(t, 'old udta ' + GEO), box('wide', ''), mdat, box('moov', Buffer.concat([box('mvhd', 'x'), box('trak', box('mdia', Buffer.concat([box('hdlr', '\0\0\0\0\0\0\0\0vide'), box(t, GEO)])))]))])
  const out = Buffer.from(await (await scrubVideo(new Blob([raw]), 'video/mp4')).arrayBuffer())
  assert.equal(out.length, raw.length); assert.equal(out.includes(GEO), false, t); assert.ok(out.includes('picture and sound')); assert.ok(out.includes('vide')); assert.equal(out.indexOf('mdat'), raw.indexOf('mdat'))
}

// ---- the players, with as little of a browser as they need
class V extends EventTarget { style = {}; at = {}; loads = 0; isConnected = true; setAttribute(k, v) { this.at[k] = v } getAttribute(k) { return this.at[k] ?? null } set src(u) { this.at.src = u; this.loads++ } pause() {} }
globalThis.document = { createElement: () => new V(), addEventListener() {} }
const { claim, players, isHeld, letGo } = await import('../src/sound.js')
const told = [], me = { mode: 'play', bad: (_e, v) => told.push(v) }, host = { appendChild(v) { v.parentNode = host } }
const v = claim(me, host, 'a.mp4'); claim(me, host, 'a.mp4'); assert.equal(v.loads, 1) // the same clip is not loaded twice
v.dispatchEvent(new Event('error')); assert.deepEqual(told, [v]); assert.equal(players().find(p => p.v === v).src, '')
assert.equal(claim(me, host, 'a.mp4'), v); assert.equal(v.loads, 2)
// a clip you paused yourself is known as such, so sound coming on does not start it
assert.equal(isHeld(v), false); me.held = true; assert.equal(isHeld(v), true); assert.equal(isHeld(null), false); assert.equal(isHeld(players().find(p => p.v !== v).v), false); letGo(me); assert.equal(isHeld(v), false)
console.log('fix-watch: ok')
