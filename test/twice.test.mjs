// A quick double tap is one tap: node test/twice.test.mjs
import assert from 'node:assert/strict'
import { second } from '../src/twice.js'
const a = { t: 1000, x: 200, y: 700, at: '/place/node-1|0' }, b = o => ({ ...a, t: 1085, at: '/go/node-1|0', ...o })
assert.equal(second(null, a), false, 'the first tap always counts')
assert.equal(second(a, b()), true, 'the second half of a double tap, after a page came')
assert.equal(second(a, b({ at: '/place/node-1|1' })), true, 'or a sheet')
assert.equal(second(a, b({ at: a.at })), false, 'nothing moved on: both count (a heart, a plus)')
assert.equal(second(a, b({ t: 1400 })), false, 'after 0.28 s it is a new tap')
assert.equal(second(a, b({ x: 60, y: 40 })), false, 'somewhere else it is a new tap (Back right after the page came)')
console.log('twice: 6 ok')
