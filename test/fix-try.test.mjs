// node test/fix-try.test.mjs : undo after "Start over" in the practice shop brings back everything it took, the draft and the typed ticket too.
import assert from 'node:assert'
const kept = {}
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v) }, removeItem: k => { delete kept[k] } } })
const P = await import('../src/practice/shop.js'), { SHOP } = await import('../src/demo.js'), T = 'sb-ticket-' + SHOP.id, D = 'sb-draft-' + SHOP.id
await P.call('shop_page', {}); kept[T] = '24'; const shop = kept['sb-practice-shop']; let undo = P.startOver()
assert.ok(!(T in kept)); undo(); assert.equal(kept[T], '24'); assert.ok(!(D in kept), 'what was not there stays away'); assert.equal(kept['sb-practice-shop'], shop)
kept[D] = '{"line":"Hi"}'; undo = P.startOver(); assert.ok(!(D in kept)); undo(); assert.equal(kept[D], '{"line":"Hi"}'); console.log('fix-try ok')
