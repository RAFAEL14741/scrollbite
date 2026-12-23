// twice.js: a quick double tap is one tap. The first half already opened a page or a sheet under the finger, the second half must not press
// whatever happens to lie there now (seen: "Check in" twice as a guest pressed "Try it", "Go there" twice opened "Later tonight").
const at = () => location.pathname + '|' + document.querySelectorAll('[role=dialog]').length
let last = null
/** Is this tap the second half of one that already moved the screen on? a = the tap before, b = this one. */
export const second = (a, b) => !!a && b.t - a.t < 280 && Math.hypot(b.x - a.x, b.y - a.y) < 24 && a.at !== b.at
if (typeof addEventListener === 'function') addEventListener('click', e => {
  if (!e.isTrusted || !e.detail || (navigator.webdriver && !window.__twice)) return // the keyboard, a tap the app hands on by itself, or a robot that presses faster than a hand (test/taps.py turns it on)
  const me = { t: e.timeStamp, x: e.clientX, y: e.clientY, at: at() } // read before anything answers: where the first half was tapped
  if (second(last, me)) { e.preventDefault(); e.stopImmediatePropagation(); return }
  last = me
}, true)
if (typeof addEventListener === 'function') addEventListener('input', () => { last = null }, true) // something was typed or chosen in between: no double tap
