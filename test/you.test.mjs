// node test/you.test.mjs — the rules behind Settings and Join that need no screen.
import assert from 'node:assert/strict'
const ia = await import('../src/inapp.js')
assert.equal(ia.inApp('Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23F77 Instagram 410.0.0'), 'Instagram')
assert.equal(ia.inApp('Mozilla/5.0 (iPhone) musical_ly_42 BytedanceWebview/d8a21c6'), 'TikTok')
assert.equal(ia.inApp('Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1'), '')
console.log('you: ok')
