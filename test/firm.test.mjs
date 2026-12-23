import assert from 'node:assert'
import { silent } from '../src/firm.js'
const t = { x: 30, y: 48, at: 1000 }
assert.equal(silent(t, { x: 31, y: 49, at: 1080 }, 0), true, 'a tap without a click'); assert.equal(silent(t, { x: 31, y: 49, at: 1080 }, 1085), false, 'the click came')
assert.equal(silent(t, { x: 80, y: 49, at: 1080 }, 0), false, 'a swipe'); assert.equal(silent(t, { x: 31, y: 49, at: 1900 }, 0), false, 'a long press')
console.log('firm: only a tap the phone swallowed')
