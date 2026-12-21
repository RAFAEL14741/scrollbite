import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { boot } from './api'
import { start } from './router'
import { installSprings } from './fx'
import { installMotion } from './motion'
import { installSound } from './sound'
installSound(); installSprings(); installMotion()
document.addEventListener('touchstart', () => {}, { passive: true }) // iOS Safari only applies :active when a touch listener exists

// Load the catalog (seed today, Supabase later), read the starting route, then render.
boot().then(() => {
  start()
  createRoot(document.getElementById('root')).render(<App />)
})

// ?fps on the URL shows a live frame meter (fps + worst frame gap), so lag can be measured on a real phone instead of guessed.
if (/[?&]fps\b/.test(location.search)) {
  const m = document.createElement('div')
  m.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top,0px) + 4px);z-index:99999;padding:3px 7px;border-radius:6px;background:rgb(0 0 0/.75);color:#7CFC8A;font:600 12px/1.3 ui-monospace,Menlo,monospace;pointer-events:none'
  document.body.appendChild(m)
  let n = 0, t0 = performance.now(), last = t0, worst = 0
  const tick = t => { n++; worst = Math.max(worst, t - last); last = t; if (t - t0 >= 500) { const f = Math.round(n * 1000 / (t - t0)); m.style.color = f >= 55 ? '#7CFC8A' : f >= 40 ? '#FFD84D' : '#FF6B5B'; m.textContent = `${f} fps · worst ${Math.round(worst)}ms`; n = 0; worst = 0; t0 = t } requestAnimationFrame(tick) }
  requestAnimationFrame(tick)
}
