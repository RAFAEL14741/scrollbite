import { useEffect, useRef, useState } from 'react'
import { buzz, reduced } from './fx'

const FIRE = 64 // px the arrow has travelled when it is ready
// A refresh is asked for, never an accident: the list rested at its very top for half a second, one finger goes straight down, slowly, and far.
const REST = 500, DEAD = 16, SLOW = 450, FAR = 0.36 // DEAD px mean nothing yet (a tap wobbles), then 180 px more fill the arrow, not faster than SLOW ms

/** Pull-to-refresh on a scroll container, with a finger only. It listens and never holds a touch back (no preventDefault): a tap stays a tap, a scroll stays the
 *  browser's own. The bounce of the list itself is off (.feed in index.css), so nothing moves twice. */
export function usePull(ref, onRefresh, on = true) {
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const cb = useRef(onRefresh), busyRef = useRef(false)
  cb.current = onRefresh
  useEffect(() => {
    const el = ref.current
    if (!el || !on) return undefined
    let g = null, moved = 0 // g = { x, y, t, d, live, armed }, moved = when the list last scrolled
    const drop = () => { if (g?.live) { setPull(0); setDrag(false) } g = null }
    const fire = () => {
      busyRef.current = true; setBusy(true); setDrag(false); setPull(FIRE); buzz(8)
      // The arrow spins until the server really answered (at least 400ms so it never blinks).
      Promise.all([Promise.resolve(cb.current()).catch(() => {}), new Promise(r => setTimeout(r, reduced() ? 100 : 400))]).then(() => { busyRef.current = false; setBusy(false); setPull(0) })
    }
    const ts = e => { drop(); const t = e.touches[0]; if (!busyRef.current && e.touches.length === 1 && el.scrollTop <= 0 && performance.now() - moved > REST) g = { x: t.clientX, y: t.clientY, t: performance.now(), d: 0 } }
    const tm = e => {
      if (!g) return
      const dx = Math.abs(e.touches[0].clientX - g.x), dy = e.touches[0].clientY - g.y
      if (el.scrollTop > 0 || e.touches.length > 1) { drop(); return }
      if (!g.live) { if (Math.max(dx, Math.abs(dy)) < DEAD) return; if (dy < dx * 2) { g = null; return } g.live = true; setDrag(true) }
      g.d = Math.max(0, Math.min(110, (dy - DEAD) * FAR)); setPull(g.d)
      const was = g.armed; g.armed = g.d >= FIRE && performance.now() - g.t > SLOW; if (g.armed && !was) buzz(4)
    }
    const te = () => { if (!g) return; const go = g.armed; if (go) { g = null; fire() } else drop() }
    const sc = () => { moved = performance.now() }, o = { passive: true }
    el.addEventListener('touchstart', ts, o); el.addEventListener('touchmove', tm, o); el.addEventListener('touchend', te, o); el.addEventListener('touchcancel', drop, o); el.addEventListener('scroll', sc, o)
    return () => { drop(); el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm); el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', drop); el.removeEventListener('scroll', sc) }
  }, [ref, on])
  return { pull, busy, drag }
}

export function PullIndicator({ pull, busy, drag, top = 64 }) {
  return (
    <div className="absolute left-1/2 z-40 pointer-events-none" style={{ top, transform: `translate(-50%, ${pull - 56}px)`, opacity: Math.min(1, pull / 36), transition: drag ? 'none' : 'transform .36s var(--ease-app), opacity .2s' }}>
      <div data-testid="pull" data-armed={pull >= FIRE || undefined} className="w-10 h-10 rounded-full bg-white shadow-float grid place-items-center" style={{ scale: pull >= FIRE && !busy ? '1.14' : '1', transition: 'scale var(--dur-pop) var(--spring-pop)' }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#22130C" strokeWidth="3.2" strokeLinecap="round" aria-hidden className={busy ? 'spin' : ''} style={busy ? undefined : { transform: `rotate(${pull * 4}deg)` }}><path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" /></svg>
      </div>
      <span className="sr-only" role="status">{busy ? 'Refreshing' : ''}</span>
    </div>
  )
}
