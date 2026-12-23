import { createRoot } from 'react-dom/client'
import './index.css'
import './find.css'
import './people.css'
import App from './App.jsx'
import { start } from './router'
import { catchInvite } from './invite'
import { installSprings } from './fx'
import { installMotion } from './motion'
import { installSound } from './sound'
installSound(); installSprings(); installMotion()
document.addEventListener('touchstart', () => {}, { passive: true }) // iOS Safari only applies :active when a touch listener exists

// How much of the screen the keyboard covers, as --kb: sheets and pages lift themselves by it.
const vv = window.visualViewport
if (vv) {
  const kb = () => { const h = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)), on = h > 90; document.documentElement.style.setProperty('--kb', on ? h + 'px' : '0px'); document.documentElement.toggleAttribute('data-kb', on) }
  vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb)
}
document.addEventListener('focusin', e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) setTimeout(() => e.target.scrollIntoView?.({ block: 'nearest' }), 320) })

catchInvite()
start()
createRoot(document.getElementById('root')).render(<App />)
import('./blackbox').then(m => m.record()).catch(() => {}) // a tap that does nothing, a jump to the top, a page that starts again: the phone tells us
// First visit: saving the app for offline waits until the first clip plays (or 8 seconds), so it never competes with it for the line.
if (import.meta.env.MODE !== 'production') { let went = false; const reg = () => { if (went) return; went = true; import('./sw-client').then(m => m.register()) }; if (navigator.serviceWorker?.controller) reg(); else { addEventListener('playing', () => setTimeout(reg, 1500), { capture: true, once: true }); setTimeout(reg, 8000) } }

// ?fps on the URL shows a live frame meter (fps + worst frame gap), so lag can be measured on a real phone instead of guessed.
if (/[?&]fps\b/.test(location.search)) {
  const m = document.createElement('div')
  m.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top,0px) + 4px);z-index:99999;padding:3px 7px;border-radius:6px;background:rgb(0 0 0/.75);color:#7CFC8A;font:600 12px/1.3 ui-monospace,Menlo,monospace;pointer-events:none'
  document.body.appendChild(m)
  let n = 0, t0 = performance.now(), last = t0, worst = 0
  const tick = t => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 >= 500) { const f = Math.round(n * 1000 / (t - t0)); m.style.color = f >= 55 ? '#7CFC8A' : f >= 40 ? '#FFD84D' : '#FF6B5B'; m.textContent = `${f} fps · worst ${Math.round(worst)}ms`; n = 0; worst = 0; t0 = t } requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}
