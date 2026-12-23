// guide.js — leading somebody there, inside the app: the phone's position again and again, the screen kept awake, the compass, a new route when they
// leave the line. The sums are way.js, the look is Guide.jsx. Everything stops when `on` goes false, when they are there, and while the app is hidden.
import { useCallback, useEffect, useRef, useState } from 'react'
import { guide } from './way'
import { getWay } from './routes'
import { countIt } from './db/truth'
import { buzz } from './fx'
import { isApple } from './inapp'

const KEY = 'sb-way', OK = 'sb-compass', ask = () => typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function'
/** The place this phone was being led to when the page went away (a reload, a phone that threw the tab out), so it goes on by itself. */
export const wasOn = () => { try { const [k, t] = JSON.parse(sessionStorage.getItem(KEY)) || []; return Date.now() - t < 90 * 6e4 ? k : null } catch { return null } }
export const keepOn = k => { try { if (k) sessionStorage.setItem(KEY, JSON.stringify([k, Date.now()])); else sessionStorage.removeItem(KEY) } catch { /* private mode: then it does not go on by itself */ } }
export const began = () => countIt('go')

/** The screen stays on while this is true. -> 'on' | 'off' (this phone cannot, or did not want to: low battery). */
function useAwake(on) {
  const [st, setSt] = useState('on')
  useEffect(() => {
    if (!on) return undefined; let lock = null, dead = false
    const get = async () => { if (document.hidden || dead || (lock && !lock.released)) return; try { lock = await navigator.wakeLock.request('screen'); if (dead) { lock.release().catch(() => {}); return } setSt('on') } catch { setSt('off') } }
    get(); document.addEventListener('visibilitychange', get); return () => { dead = true; document.removeEventListener('visibilitychange', get); lock?.release?.().catch(() => {}) }
  }, [on]); return st
}
/** Where the phone points. An iPhone asks first, and only after a tap: state 'ask' until then. */
function useCompass(on) {
  const [state, setState] = useState(() => (ask() ? 'ask' : 'on')), [a, setA] = useState(null), kept = useRef(null)
  useEffect(() => {
    if (!on || state !== 'on') return undefined; let t = 0
    const f = e => {
      const raw = Number.isFinite(e.webkitCompassHeading) ? e.webkitCompassHeading : e.absolute && Number.isFinite(e.alpha) ? 360 - e.alpha : null; if (raw === null || Date.now() - t < 220) return
      const v = (raw + (screen.orientation?.angle ?? window.orientation ?? 0) + 720) % 360, d = kept.current === null ? 99 : Math.abs(((v - kept.current + 540) % 360) - 180); if (d < 7) return
      t = Date.now(); kept.current = v; setA(v)
    }, k = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation'
    addEventListener(k, f); return () => { removeEventListener(k, f); kept.current = null; setA(null) }
  }, [on, state])
  const want = useCallback(async () => { try { const r = ask() ? await DeviceOrientationEvent.requestPermission() : 'granted'; setState(r === 'granted' ? 'on' : 'no'); localStorage.setItem(OK, r === 'granted' ? '1' : '0') } catch { /* not from a tap: the button stays */ } }, [])
  return { state, a, want, again: () => { try { if (state === 'ask' && (!isApple || localStorage.getItem(OK) === '1')) want() /* only an iPhone puts a question on the screen */ } catch { /* storage is off */ } } }
}

// (`on` of way.js, the spot on the line, is called line here.)
/** first = the route that is on the screen already (a way or null): no new question when it fits. seed = the last position the app heard ({ .., at }): used until the phone gives a new one. onThere() once, onDenied() when the location is refused.
 *  -> null while off, else now() of way.js and { offline, asking, failed, awake, compass, wantCompass, heading }. */
export function useGuide({ p, mode, on, first, seed, onThere, onDenied }) {
  const [, bump] = useState(0), g = useRef(null), q = useRef({}), awake = useAwake(on), comp = useCompass(on && mode === 'walk'), cb = useRef({}); cb.current = { onThere, onDenied, first, seed }
  const foot = mode === 'walk'
  if (on && g.current?.k !== p.key + mode) { g.current = Object.assign(guide(p, foot), { k: p.key + mode }); q.current = { at: 0, wait: 0, busy: false, failed: false, used: false, n: 0 } }
  if (!on) g.current = null
  useEffect(() => {
    if (!on) return undefined; const me = g.current; let id = null, dead = false, told = null
    const step = () => {
      if (dead) return; const t = Date.now(), x = q.current, old = cb.current.seed; if (!me.now(t).me && old?.at > t - 30000) me.fix({ heading: NaN, speed: 0, ...old }, t)
      const s = me.now(t)
      if (s.there) { dead = true; buzz([10, 40, 16]); cb.current.onThere(); return }
      if (s.me && !x.used) { x.used = true; const w = cb.current.first; if (w && w.foot === foot) { me.line(w); const n = me.now(t); if (n.on?.off < 40) { bump(v => v + 1); return } me.line(null) } }
      if (s.need && !x.busy && t - x.at > x.wait && navigator.onLine !== false) {
        x.busy = true; x.at = t
        getWay(s.me, p, mode, { exact: true, still: () => !dead }).then(r => { x.busy = false; if (dead) return; x.failed = !r.way; x.wait = r.way ? Math.min(30000, 6000 + 3000 * x.n++) : Math.min(60000, Math.max(6000, x.wait) * 1.6) /* somebody who wanders about must not flood a free server */; if (r.way) me.line(r.way); bump(v => v + 1) })
      }
      const close = s.next && s.to < (foot ? 25 : 90) ? s.next.m : null; if (close !== null && close !== told) { told = close; buzz(12) }
      bump(v => v + 1)
    }
    const look = () => { if (id !== null || !navigator.geolocation) return; id = navigator.geolocation.watchPosition(e => { const c = e.coords; me.fix({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy, heading: c.heading ?? NaN, speed: c.speed || 0 }, Date.now()); step() }, e => { if (e.code === 1) { dead = true; cb.current.onDenied() } }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }) }
    const rest = () => { if (id !== null) navigator.geolocation.clearWatch(id); id = null }, seen = () => (document.hidden ? rest() : look())
    const back = () => { q.current.wait = 0; step() }
    seen(); step(); const clock = setInterval(() => !document.hidden && step(), 1000); document.addEventListener('visibilitychange', seen); addEventListener('online', back)
    return () => { dead = true; rest(); clearInterval(clock); document.removeEventListener('visibilitychange', seen); removeEventListener('online', back) }
  }, [on, p.key, mode]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!on || !g.current) return { live: false, again: comp.again }
  const s = g.current.now(Date.now()), x = q.current
  return { ...s, live: true, line: s.on, offline: navigator.onLine === false, asking: x.busy, failed: x.failed, awake, compass: comp.state, wantCompass: comp.want, again: comp.again, heading: comp.a ?? s.turn }
}
