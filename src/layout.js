// layout.js — which layout the screen gets. One place, used by the shell and by sheets.
//   phone : a phone column (max 480px), bottom tab bar. Also portrait screens narrower than 768px.
//   land  : a phone turned sideways (short and wide): slim left rail, Watch card photo-left / info-right.
//   wide  : tablet and desktop (768px up): left navigation rail, centred content columns, side panels, dialogs.
// The shell sets data-layout on its root; CSS reads it through the `wide:` and `land:` variants (index.css).
import { useSyncExternalStore } from 'react'

const Q = { wide: '(min-width: 768px) and (min-height: 500px)', land: '(min-width: 560px) and (max-height: 499px)' }
const mq = typeof matchMedia === 'function' ? { wide: matchMedia(Q.wide), land: matchMedia(Q.land) } : null

const read = () => (!mq ? 'phone' : mq.wide.matches ? 'wide' : mq.land.matches ? 'land' : 'phone')
// Kept, because every part of every screen asks, and asking the browser can make it lay the page out.
let now = read()
const news = () => { now = read() }
if (mq) { mq.wide.addEventListener('change', news); mq.land.addEventListener('change', news); addEventListener('resize', news) }
export const layoutNow = () => now
const subscribe = fn => {
  if (!mq) return () => {}
  mq.wide.addEventListener('change', fn); mq.land.addEventListener('change', fn)
  return () => { mq.wide.removeEventListener('change', fn); mq.land.removeEventListener('change', fn) }
}
export const useLayout = () => useSyncExternalStore(subscribe, layoutNow, () => 'phone')
