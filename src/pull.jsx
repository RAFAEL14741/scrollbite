import { useEffect, useRef, useState } from 'react'
import { buzz, reduced } from './fx'

const FIRE = 64 // px of (damped) pull needed to refresh

// Pull-to-refresh on a scroll container: touch drag down at the top, or scroll-wheel up while already at the top.
export function usePull(ref, onRefresh, on = true) {
  const [pull, setPull] = useState(0)
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const cb = useRef(onRefresh), busyRef = useRef(false)
  cb.current = onRefresh
  useEffect(() => {
    const el = ref.current
    if (!el || !on) return
    let y0 = null, d = 0, acc = 0, wt, armed = false
    const atTop = () => el.scrollTop <= 0
    const fire = () => {
      busyRef.current = true; setBusy(true); setDrag(false); setPull(FIRE); buzz(8)
      // The arrow spins until the server really answered (at least 400ms so it never blinks).
      Promise.all([Promise.resolve(cb.current()).catch(() => {}), new Promise(r => setTimeout(r, reduced() ? 100 : 400))]).then(() => { busyRef.current = false; setBusy(false); setPull(0) })
    }
    const ts = e => { if (busyRef.current) return; y0 = atTop() ? e.touches[0].clientY : null; d = 0; armed = false; if (y0 != null) el.addEventListener('touchmove', tm, { passive: false }) }
    const tm = e => {
      if (y0 == null) return
      const dy = e.touches[0].clientY - y0
      if (dy <= 0 || !atTop()) { if (d) { d = 0; setPull(0); setDrag(false) } if (dy < 0) { y0 = null; el.removeEventListener('touchmove', tm) } return }
      e.preventDefault() // stop the page from scrolling/bouncing while we pull
      d = Math.min(110, dy * 0.5); setDrag(true); setPull(d)
      if (d >= FIRE && !armed) { armed = true; buzz(4) } else if (d < FIRE) armed = false
    }
    const te = () => { el.removeEventListener('touchmove', tm); if (y0 == null) return; y0 = null; setDrag(false); if (d >= FIRE) fire(); else setPull(0); d = 0 }
    const wh = e => {
      if (busyRef.current || !atTop() || e.deltaY >= 0) { acc = 0; return }
      acc += -e.deltaY; clearTimeout(wt)
      if (acc >= 240) { acc = 0; fire(); return }
      setDrag(true); setPull(Math.min(FIRE - 4, acc * 0.3))
      wt = setTimeout(() => { acc = 0; setDrag(false); if (!busyRef.current) setPull(0) }, 260)
    }
    el.addEventListener('touchstart', ts, { passive: true })
    el.addEventListener('touchend', te); el.addEventListener('touchcancel', te)
    el.addEventListener('wheel', wh, { passive: true })
    return () => {
      clearTimeout(wt)
      el.removeEventListener('touchstart', ts); el.removeEventListener('touchmove', tm)
      el.removeEventListener('touchend', te); el.removeEventListener('touchcancel', te); el.removeEventListener('wheel', wh)
    }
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
