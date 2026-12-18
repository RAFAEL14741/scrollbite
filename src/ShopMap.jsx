// ShopMap.jsx — THE map component (owner: map builder). Every map on screen goes through this one component, so a
// live map (MapLibre + OpenFreeMap) can replace the drawn one later without touching the screens.
// Today: a drawn dark street map of the sample area (named streets at 30/60 degrees, park blocks, area label) with
// real pins placed from each place's lat/lng through ONE projection function (project()).
//
// Props (all generic, a live map can take the same):
//   pins        [{ place, visited, open?, friends?: [{ person }] }]   (api.nearby() rows work as-is)
//   user        { lat, lng }            the "you are here" dot (default api.HOME)
//   routeTo     placeId | null          draw a route along the streets from user to this place (Go there)
//   routeMode   'walk' | 'drive'        walk uses every street, drive prefers the main avenues
//   selected    placeId | null          selected pin (lifted, gold, callout)
//   onPin       (placeId) => void       pin tapped
//   onBackground ()                     empty map tapped (deselect)
//   onOpenPlace / onGoThere (placeId)   if given, the selected pin shows a callout card with these two actions
//   inset       { top, right, bottom, left }  px of the box covered by other UI (header, sheet): fit + centering use the rest
//   recenter    number                  change it to fit the view again (the locate button)
//   className / style                   size comes from the container (fills it)
// Drag to pan, pinch / wheel / double tap to zoom, arrow keys + and - on the keyboard. Pins stay one size.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { HOME, MILES } from './api'
import { openState } from './hours'
import { useApp } from './store'
import { Icon, PlaceIcon } from './ui'
import LiveMap from './LiveMap'

// The real map when it can load (WebGL + the free tiles), the drawn map otherwise. ?drawnmap forces the drawn one.
const canLive = () => { try { if (/[?&]drawnmap/.test(location.search)) return false; const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } }
let liveFailed = false
export default function ShopMap(props) {
  const [live, setLive] = useState(() => !liveFailed && canLive())
  if (!live) return <DrawnMap {...props} />
  return <LiveMap {...props} user={props.user || HOME} onFail={() => { liveFailed = true; setLive(false) }} />
}

// ------------------------------------------------------------------ projection (the one place lat/lng become pixels)
const PPM = 280                                  // world px per mile at zoom 1
const MI_LNG = 69.17 * Math.cos((HOME.lat * Math.PI) / 180)
const MI_LAT = 69.05
/** lat/lng -> world px, origin = HOME, x east, y south. Every pin, the user dot and the route go through this. */
export const project = p => [(p.lng - HOME.lng) * MI_LNG * PPM, -(p.lat - HOME.lat) * MI_LAT * PPM]

// ------------------------------------------------------------------ the drawn streets (grid frame, turned -30 degrees)
const TH = (-30 * Math.PI) / 180, C = Math.cos(TH), S = Math.sin(TH)
const U0 = 170, V0 = 330                         // grid point that HOME sits on (Castor Ave, between two blocks)
const toWorld = ([u, v]) => { const a = u - U0, b = v - V0; return [C * a - S * b, S * a + C * b] }
const toGrid = ([x, y]) => [C * x + S * y + U0, -S * x + C * y + V0]

const H_MINOR = [-360, -310, -260, -210, -160, -110, -60, -10, 40, 90, 215, 260, 305, 410, 460, 510, 610, 660, 710, 760, 810, 860, 910, 960]
const V_MINOR = [-480, -430, -380, -330, -280, -230, -180, -130, -80, 20, 120, 225, 340, 460, 520, 580, 640, 690, 740, 790]
const H_MID = [{ v: 560, w: 9, c: '#3D3934' }, { v: 360, w: 11, c: '#47423B' }]
const V_MID = [{ u: -30, w: 7, c: '#3D3934' }, { u: 70, w: 7, c: '#3D3934' }, { u: 170, w: 7, c: '#3D3934' }, { u: 280, w: 11, c: '#3D3934' }, { u: 400, w: 8, c: '#3D3934' }]
const PARKS = [[290, 420, 104, 84], [-22, 568, 84, 62], [-120, 112, 80, 40], [440, 266, 70, 90]]
const BLOCKS = [[128, 470, 86, 34], [-74, 268, 90, 34], [185, 100, 80, 70], [-180, 410, 90, 50], [470, 560, 100, 40], [-110, 620, 70, 44], [300, 640, 80, 60], [190, 700, 70, 40], [-400, 310, 90, 60], [520, 60, 60, 50]]
// Named streets drawn on the map: label text, direction (h = along the 30 degree rise, v = across at 60), and the line.
const NAMED = [
  { name: 'FRANKFORD AVE', h: true, at: 360 }, { name: 'ROOSEVELT BLVD', h: true, at: 167 }, { name: 'HOLME AVE', h: true, at: 560 },
  { name: 'PRINCETON AVE', at: -30 }, { name: 'UNRUH ST', at: 70 }, { name: 'CASTOR AVE', at: 170 }, { name: 'COTTMAN AVE', at: 280 }, { name: 'RHAWN ST', at: 400 },
]
// Streets a route may use (the rail line at 636 is not one).
const H_ALL = [...H_MINOR, ...H_MID.map(l => l.v), 158, 176].sort((a, b) => a - b)
const V_ALL = [...V_MINOR, ...V_MID.map(l => l.u)].sort((a, b) => a - b)
const H_MAIN = [167, 360, 560], V_MAIN = [-30, 170, 280, 400]
const nearest = (list, x) => list.reduce((b, v) => (Math.abs(v - x) < Math.abs(b - x) ? v : b), list[0])

/** Route along the streets, in grid coords: stub to the nearest street, along it to a main avenue, across, then in. */
function routeGrid(from, to, mode) {
  const [su, sv] = from, [pu, pv] = to
  const vs = mode === 'drive' ? V_MAIN : V_ALL, hs = mode === 'drive' ? H_MAIN : H_ALL
  const su2 = nearest(vs, su), ub = nearest(vs, pu)
  const lo = Math.min(sv, pv), hi = Math.max(sv, pv)
  const inRange = (mode === 'drive' ? H_MAIN : [360, 560, 167]).filter(v => v >= lo && v <= hi)
  const va = inRange.length ? inRange.reduce((b, v) => (Math.abs(v - pv) < Math.abs(b - pv) ? v : b)) : nearest(hs, pv)
  const raw = [[su, sv], [su2, sv], [su2, va], [ub, va], [ub, pv], [pu, pv]]
  const out = []
  for (const p of raw) { const l = out[out.length - 1]; if (!l || Math.hypot(p[0] - l[0], p[1] - l[1]) > 0.5) out.push(p) }
  return out
}

const KMIN = 0.45, KMAX = 3.5, FIT_MIN = 0.7, FIT_MAX = 1.8, LIMIT = 700
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const PIN_PATH = 'M16 3h14a12 12 0 0 1 12 12v14a12 12 0 0 1 -12 12H29L23 47L17 41H16a12 12 0 0 1 -12 -12v-14a12 12 0 0 1 12 -12z'

// ------------------------------------------------------------------ pin
function Pin({ row, on, dest, isOpen, x, y, onPin, z }) {
  const { place: p, visited, friends } = row
  const ref = useRef(null)
  const f = friends?.[0]?.person
  useEffect(() => {
    if (reduced() || !ref.current?.animate) return
    ref.current.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' })
  }, [])
  const gold = on || dest
  const label = `${p.name}${dest ? ', destination' : visited ? ', been here' : ', new to you'}${f ? `, ${f.name} went` : ''}${isOpen ? ', open now' : ''}`
  const body = (
    <span ref={ref} className="absolute inset-0 block">
      <span className="absolute left-0 top-0 block w-[46px] h-[50px] origin-[50%_94%] transition-transform duration-[220ms] ease-out" style={{ transform: gold ? 'translateY(-3px) scale(1.17)' : 'none' }}>
        <svg aria-hidden width="46" height="50" viewBox="0 0 46 50" className="absolute left-0 top-0">
          <path d={PIN_PATH} strokeLinejoin="round" strokeWidth={gold ? 2.5 : 2}
            style={{ fill: gold ? 'var(--color-gold)' : visited ? 'var(--color-cream)' : 'var(--color-surface)', stroke: gold || visited ? 'var(--color-bg)' : 'var(--color-gold)' }} />
        </svg>
        <span className="absolute left-[13px] top-[12px] flex"><PlaceIcon kind={p.icon} size={20} color={gold || visited ? 'var(--color-bg)' : 'var(--color-gold)'} sw={gold ? 2.2 : 2.4} /></span>
        {f && <span aria-hidden className="absolute -left-1 -top-[5px] w-[22px] h-[22px] rounded-full border-2 border-bg grid place-items-center text-mini font-bold text-ink" style={{ background: f.color || '#5C4E7A' }}>{f.name[0]}</span>}
      </span>
    </span>)
  const style = { transform: `translate3d(${x - 23}px, ${y - 47}px, 0)`, zIndex: z }
  const cls = 'absolute left-0 top-0 w-[46px] h-[50px] block'
  if (!onPin) return <div role="img" aria-label={label} className={cls} style={style}>{body}</div>
  return <button type="button" onClick={() => onPin(p.id)} aria-label={label} aria-pressed={on} className={cls} style={style}>{body}</button>
}

// ------------------------------------------------------------------ the map
function DrawnMap({ pins = [], user = HOME, routeTo = null, routeMode = 'walk', selected = null, onPin, onBackground, onOpenPlace, onGoThere, inset, recenter = 0, className = '', style }) {
  const { now } = useApp()
  const box = useRef(null), callRef = useRef(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [view, setViewState] = useState({ x: 0, y: 0, k: 1 })
  const vref = useRef(view), touched = useRef(false), anim = useRef(0), first = useRef(true), dragged = useRef(false)
  const insetRef = useRef({}); insetRef.current = { top: inset?.top || 0, right: inset?.right || 0, bottom: inset?.bottom || 0, left: inset?.left || 0 }
  const [callW, setCallW] = useState(0)
  const setView = useCallback(v => { vref.current = v; setViewState(v) }, [])

  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const m = () => setSize(o => (o.w === el.clientWidth && o.h === el.clientHeight ? o : { w: el.clientWidth, h: el.clientHeight }))
    m(); const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect()
  }, [])

  const userW = useMemo(() => project(user), [user])
  const route = useMemo(() => {
    const t = routeTo && pins.find(r => r.place.id === routeTo)?.place
    if (!t) return null
    return routeGrid(toGrid(userW), toGrid(project(t)), routeMode).map(toWorld)
  }, [routeTo, routeMode, pins, userW])

  const visRect = useCallback(() => {
    const i = insetRef.current
    return { l: i.left, t: i.top, r: Math.max(i.left + 40, size.w - i.right), b: Math.max(i.top + 40, size.h - i.bottom) }
  }, [size.w, size.h])

  const tween = useCallback((to, ms = 320) => {
    cancelAnimationFrame(anim.current)
    if (reduced() || !ms) { setView(to); return }
    const from = vref.current, t0 = performance.now()
    const step = t => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 4)
      setView({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k + (to.k - from.k) * e })
      if (p < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }, [setView])

  const fitView = useCallback(() => {
    const r = visRect(), pts = [userW, ...(route || pins.map(x => project(x.place)))]
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1])
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    const pad = { l: 40, r: 40, t: 70, b: 26 }
    const aw = Math.max(60, r.r - r.l - pad.l - pad.r), ah = Math.max(60, r.b - r.t - pad.t - pad.b)
    const k = clamp(Math.min(aw / Math.max(1, x1 - x0), ah / Math.max(1, y1 - y0)), FIT_MIN, route ? FIT_MAX : 1.5)
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    return { k, x: (r.l + pad.l + (r.r - pad.r - r.l - pad.l) / 2) - cx * k, y: (r.t + pad.t + (r.b - pad.b - r.t - pad.t) / 2) - cy * k }
  }, [visRect, userW, route, pins])

  // Fit when the set of pins / the route changes (animated after the first), or on resize while the user has not touched the map.
  const idsKey = pins.map(x => x.place.id).join(',') + '|' + (routeTo || '') + routeMode + (user.label || '')
  const fitRef = useRef(fitView); fitRef.current = fitView
  useLayoutEffect(() => {
    if (!size.w) return
    touched.current = false
    const to = fitRef.current()
    if (first.current) { first.current = false; setView(to) } else tween(to)
  }, [idsKey, recenter, size.w, size.h, setView, tween])
  const insKey = `${inset?.top}|${inset?.bottom}|${inset?.left}|${inset?.right}`
  const selRef = useRef(selected); selRef.current = selected
  const centerOn = useCallback(id => {
    const row = pins.find(x => x.place.id === id); if (!row) return
    const r = visRect(), [wx, wy] = project(row.place), k = Math.max(vref.current.k, 0.9)
    tween({ k, x: (r.l + r.r) / 2 - wx * k, y: (r.t + r.b) / 2 - wy * k + 14 })
  }, [pins, visRect, tween])
  useLayoutEffect(() => {
    if (!size.w || first.current) return
    if (selRef.current) centerOn(selRef.current); else if (!touched.current) tween(fitRef.current())
  }, [insKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (selected) centerOn(selected) }, [selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(anim.current), [])

  // ---- gestures
  const ptrs = useRef(new Map()), g = useRef(null)
  const bound = v => {
    const cx = (size.w / 2 - v.x) / v.k, cy = (size.h / 2 - v.y) / v.k
    return { ...v, x: v.x + (cx - clamp(cx, -LIMIT, LIMIT)) * v.k, y: v.y + (cy - clamp(cy, -LIMIT, LIMIT)) * v.k }
  }
  const zoomAt = (px, py, k2) => {
    const v = vref.current, k = clamp(k2, KMIN, KMAX), wx = (px - v.x) / v.k, wy = (py - v.y) / v.k
    return bound({ k, x: px - wx * k, y: py - wy * k })
  }
  const rel = e => { const b = box.current.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
  const down = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    cancelAnimationFrame(anim.current)
    ptrs.current.set(e.pointerId, rel(e))
    g.current = { v0: vref.current, moved: false }
    if (ptrs.current.size === 2) { const [a, b] = [...ptrs.current.values()]; g.current.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; g.current.m0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; g.current.moved = true; g.current.v0 = vref.current }
    else g.current.p0 = rel(e)
  }
  const move = e => {
    if (!ptrs.current.has(e.pointerId) || !g.current) return
    ptrs.current.set(e.pointerId, rel(e))
    const gs = g.current
    if (ptrs.current.size >= 2 && gs.d0) {
      const [a, b] = [...ptrs.current.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const k = clamp(gs.v0.k * (d / gs.d0), KMIN, KMAX), wx = (gs.m0[0] - gs.v0.x) / gs.v0.k, wy = (gs.m0[1] - gs.v0.y) / gs.v0.k
      touched.current = true; dragged.current = true
      setView(bound({ k, x: m[0] - wx * k, y: m[1] - wy * k })); return
    }
    const p = ptrs.current.get(e.pointerId)
    if (!gs.moved) {
      if (Math.hypot(p[0] - gs.p0[0], p[1] - gs.p0[1]) < 6) return
      gs.moved = true; try { box.current.setPointerCapture(e.pointerId) } catch { /* pointer already gone */ }
    }
    touched.current = true; dragged.current = true
    setView(bound({ ...gs.v0, x: gs.v0.x + p[0] - gs.p0[0], y: gs.v0.y + p[1] - gs.p0[1] }))
  }
  const up = e => {
    ptrs.current.delete(e.pointerId)
    if (ptrs.current.size === 1 && g.current) { const [id, p] = [...ptrs.current.entries()][0]; g.current = { v0: vref.current, moved: true, p0: p, id } }
    if (!ptrs.current.size) { g.current = null; setTimeout(() => { dragged.current = false }, 0) }
  }
  useEffect(() => {
    const el = box.current; if (!el) return
    const wheel = e => {
      e.preventDefault(); touched.current = true; cancelAnimationFrame(anim.current)
      const b = el.getBoundingClientRect()
      setView(zoomAt(e.clientX - b.left, e.clientY - b.top, vref.current.k * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }) // eslint-disable-line react-hooks/exhaustive-deps
  const dbl = e => { touched.current = true; const [x, y] = rel(e); tween(zoomAt(x, y, vref.current.k * 1.7), 220) }
  const key = e => {
    const v = vref.current, st = 80
    const m = { ArrowLeft: { x: v.x + st }, ArrowRight: { x: v.x - st }, ArrowUp: { y: v.y + st }, ArrowDown: { y: v.y - st } }[e.key]
    if (e.target !== box.current) return
    if (m) { e.preventDefault(); touched.current = true; tween(bound({ ...v, ...m }), 160) }
    else if (e.key === '+' || e.key === '=') { e.preventDefault(); touched.current = true; tween(zoomAt(size.w / 2, size.h / 2, v.k * 1.4), 200) }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); touched.current = true; tween(zoomAt(size.w / 2, size.h / 2, v.k / 1.4), 200) }
  }

  // ---- screen positions
  const { x: vx, y: vy, k } = view
  const sp = ([wx, wy]) => [vx + wx * k, vy + wy * k]
  const [ux, uy] = sp(userW)
  const rows = pins.map(r => ({ r, xy: sp(project(r.place)) }))
  const routePts = route?.map(sp)
  const routeD = routePts ? 'M' + routePts.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') : null
  const routeEl = useRef(null)
  useEffect(() => {
    const el = routeEl.current; if (!el || !routeD || reduced() || !el.animate) return
    el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 600, easing: 'cubic-bezier(.23,1,.32,1)', delay: 150, fill: 'backwards' })
  }, [routeTo, routeMode, !!routeD, size.w > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- pin names next to the nearest few (no overlaps with pins, other names or the edge)
  const names = useMemo(() => {
    if (!size.w || selected || routeTo) return []
    const r = visRect(), taken = rows.map(({ xy: [x, y] }) => [x - 25, y - 50, x + 25, y + 2]), out = []
    for (const { r: row, xy: [x, y] } of rows) {
      if (out.length >= 3) break
      if (x < r.l || x > r.r || y < r.t + 40 || y > r.b) continue
      const w = Math.min(150, row.place.name.length * 7.4 + 6), right = x + 27 + w < size.w - 6
      const box = right ? [x + 27, y - 36, x + 27 + w, y - 18] : [x - 27 - w, y - 36, x - 27, y - 18]
      if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1] && !(t[0] === x - 25 && t[1] === y - 50))) continue
      taken.push(box); out.push({ id: row.place.id, name: row.place.name, x: right ? box[0] : box[2], y: box[1], right })
    }
    return out
  }, [rows.map(q => q.xy.map(Math.round).join(',')).join('|'), selected, routeTo, size.w]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- street labels: constant size, slid along each street to the spot furthest from pins, you and the route
  const obstacles = useMemo(() => {
    const o = rows.map(({ xy: [x, y] }) => [x, y - 22, 46]); o.push([ux, uy, 40]); names.forEach(n => o.push([n.x + (n.right ? 50 : -50), n.y + 8, 52]))
    if (routePts) for (let i = 1; i < routePts.length; i++) {
      const [a, b] = [routePts[i - 1], routePts[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20))
      for (let j = 0; j <= n; j++) o.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n, 18])
    }
    return o
  }, [view, pins, route, names]) // eslint-disable-line react-hooks/exhaustive-deps
  const labels = useMemo(() => {
    if (!size.w || k < 0.5) return []
    const r = visRect(), out = []
    for (const s of NAMED) {
      const p0 = sp(toWorld(s.h ? [0, s.at] : [s.at, 0])), p1 = sp(toWorld(s.h ? [1, s.at] : [s.at, 1]))
      let dx = p1[0] - p0[0], dy = p1[1] - p0[1]; const len = Math.hypot(dx, dy); dx /= len; dy /= len
      let t0 = -1e5, t1 = 1e5   // clip the line to the free rectangle (slab method)
      for (const [o, d, lo, hi] of [[p0[0], dx, r.l + 12, r.r - 12], [p0[1], dy, r.t + 12, r.b - 12]]) {
        if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) { t0 = 1; t1 = 0 } } else { const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)) }
      }
      const half = s.name.length * 4.2 + 6
      if (t1 - t0 < half * 2 + 10) continue
      const cx = (r.l + r.r) / 2, cy = (r.t + r.b) / 2
      let best = null
      for (let t = t0 + half; t <= t1 - half; t += 16) {
        const x = p0[0] + dx * t, y = p0[1] + dy * t
        let m = 1e9
        for (const [ox, oy, rad] of obstacles) m = Math.min(m, Math.hypot(ox - x, oy - y) - rad)
        for (const l of out) m = Math.min(m, Math.hypot(l.x - x, l.y - y) - 70)
        const sc = Math.min(m, 40) - Math.hypot(x - cx, y - cy) * 0.02
        if (!best || sc > best.sc) best = { sc, x, y }
      }
      if (!best || best.sc < 14) continue
      let ang = (Math.atan2(dy, dx) * 180) / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180
      out.push({ name: s.name, x: best.x, y: best.y, ang })
    }
    return out
  }, [size.w, size.h, view, visRect, obstacles]) // eslint-disable-line react-hooks/exhaustive-deps

  // the area name (MAYFAIR): first of a few spots near you that no pin covers
  const hoodAt = useMemo(() => {
    const cands = [[40, 125], [-120, 100], [130, -80], [-130, -110], [0, 200], [-60, 60], [150, 90], [-200, 0], [200, -30], [-40, -160], [60, 260], [-160, 220]].map(c => sp(c))
    return cands.find(([x, y]) => labels.every(l => Math.hypot(l.x - x, l.y - y) > 90) && rows.every(({ xy: [px, py] }) => Math.abs(px - x) > 95 || py - y > 14 || y - py > 80) && y > (visRect().t + 20) && y < visRect().b - 10 && x > 50 && x < size.w - 50) || null
  }, [view, pins, labels]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- callout under the selected pin
  const selRow = !routeTo && selected ? rows.find(q => q.r.place.id === selected) : null
  const callOn = !!selRow && !!(onOpenPlace || onGoThere)
  useLayoutEffect(() => { if (callOn && callRef.current) setCallW(callRef.current.offsetWidth) }, [callOn, selected, now])
  const callLeft = selRow ? clamp(selRow.xy[0] - callW / 2, 8, Math.max(8, size.w - 8 - callW)) : 0

  const hood = user.label || HOME.label
  const ready = size.w > 0
  return (
    <div ref={box} className={`relative isolate overflow-hidden bg-[#171615] outline-offset-[-3px] ${className}`} style={{ touchAction: 'none', ...style }} data-testid="shop-map"
      role="group" aria-label="Map of nearby places. Drag to move, pinch to zoom." tabIndex={0}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={dbl} onKeyDown={key} onClickCapture={e => { if (dragged.current) { e.stopPropagation(); e.preventDefault() } }}
      onClick={e => { if (e.target === e.currentTarget) onBackground?.() }}>
      {ready && <>
        <svg aria-hidden width={size.w} height={size.h} className="absolute inset-0 pointer-events-none">
          <rect width={size.w} height={size.h} fill="#171615" />
          <g transform={`translate(${vx} ${vy}) scale(${k}) rotate(-30) translate(${-U0} ${-V0})`} fill="none">
            {PARKS.map((b, i) => <rect key={'p' + i} x={b[0]} y={b[1]} width={b[2]} height={b[3]} rx="4" fill="#172219" />)}
            {BLOCKS.map((b, i) => <rect key={'b' + i} x={b[0]} y={b[1]} width={b[2]} height={b[3]} rx="3" fill="#1D1C1A" />)}
            {H_MINOR.map(v => <path key={'h' + v} d={`M-1400 ${v}H1700`} stroke="#2B2926" strokeWidth="4" />)}
            {V_MINOR.map(u => <path key={'v' + u} d={`M${u} -1000V1700`} stroke="#2B2926" strokeWidth="4" />)}
            <path d="M-1400 636H1700" stroke="#34312D" strokeWidth="2" /><path d="M-1400 636H1700" stroke="#34312D" strokeWidth="7" strokeDasharray="1.5 9" />
            {V_MID.map(l => <path key={'vm' + l.u} d={`M${l.u} -1000V1700`} stroke={l.c} strokeWidth={l.w} />)}
            {H_MID.map(l => <path key={'hm' + l.v} d={`M-1400 ${l.v}H1700`} stroke={l.c} strokeWidth={l.w} />)}
            <path d="M-1400 158H1700M-1400 176H1700" stroke="#47423B" strokeWidth="9" /><path d="M-1400 167H1700" stroke="#1F1E1C" strokeWidth="3" />
          </g>
          {routeD && <g key={routeTo + routeMode} className="route">
            <path d={routeD} fill="none" stroke="#121110" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
            <path ref={routeEl} d={routeD} pathLength="1" strokeDasharray="1" strokeDashoffset="0" fill="none" stroke="#D2A93A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          </g>}
          {labels.map(l => <text key={l.name} x={l.x} y={l.y} transform={`rotate(${l.ang.toFixed(1)} ${l.x.toFixed(1)} ${l.y.toFixed(1)})`} textAnchor="middle" dominantBaseline="central"
            fontSize="12" fontWeight="600" letterSpacing="1" fill="#A8A397" stroke="#171615" strokeWidth="3" paintOrder="stroke" fontFamily="Archivo, system-ui, sans-serif">{l.name}</text>)}
        </svg>
        {hoodAt && !routeTo && <span aria-hidden className="absolute left-0 top-0 text-mini font-bold tracking-[.14em] text-[#8E8A80] pointer-events-none whitespace-nowrap"
          style={{ transform: `translate3d(${hoodAt[0]}px, ${hoodAt[1]}px, 0) translateX(-50%)` }}>{hood.toUpperCase()}</span>}
        <div role="img" aria-label="You are here" className="absolute left-0 top-0 w-10 h-10 rounded-full bg-[rgb(243_239_230/.14)] grid place-items-center pointer-events-none" style={{ transform: `translate3d(${ux - 20}px, ${uy - 20}px, 0)` }}>
          <span className="w-[18px] h-[18px] rounded-full bg-cream border-[3px] border-bg" />
        </div>
        {names.map(n => (
          <span key={n.id} aria-hidden className="absolute left-0 top-0 text-mini font-bold text-ink whitespace-nowrap pointer-events-none"
            style={{ transform: `translate3d(${n.x}px, ${n.y}px, 0)${n.right ? '' : ' translateX(-100%)'}`, lineHeight: '16px', textShadow: '0 0 3px #121110, 0 0 3px #121110, 0 0 6px #121110' }}>{n.name}</span>))}
        {[...rows].sort((a, b) => (a.r.place.id === selected) - (b.r.place.id === selected) || a.xy[1] - b.xy[1]).map(({ r, xy: [x, y] }, i) => {
          const isSel = r.place.id === selected, dest = r.place.id === routeTo
          const isOpen = r.open ?? openState(r.place.id, now).open
          return <Pin key={r.place.id} row={r} on={isSel} dest={dest} isOpen={isOpen} x={x} y={y} z={isSel || dest ? 60 : 10 + i} onPin={routeTo ? undefined : onPin} />
        })}
        {callOn && (
          <div ref={callRef} className="absolute left-0 top-0 z-[70] max-w-[calc(100%-16px)] flex items-center rounded-md bg-bg border-[1.5px] border-gold shadow-[0_6px_18px_rgb(0_0_0/.5)]"
            style={{ transform: `translate3d(${callLeft}px, ${selRow.xy[1] + 10}px, 0)` }} data-testid="map-callout">
            {onOpenPlace && <button type="button" onClick={() => onOpenPlace(selected)} aria-label={`${selRow.r.place.name}, open the place page`} className="min-w-0 h-11 pl-3.5 pr-2 text-left flex flex-col justify-center">
              <span className="block text-[14px] leading-[17px] font-extrabold truncate" style={{ fontStretch: '112%' }}>{selRow.r.place.name}</span>
              <span className="block text-mini text-soft font-semibold whitespace-nowrap">{selRow.r.miles ?? MILES[selected]} mi · <CalloutOpen id={selected} /></span>
            </button>}
            {onGoThere && <button type="button" onClick={() => onGoThere(selected)} aria-label={`Go there: ${selRow.r.place.name}`} className="shrink-0 h-11 m-1 px-3.5 rounded-[9px] bg-gold text-on-gold text-[14px] font-extrabold inline-flex items-center gap-1.5">
              <Icon.Go size={16} />Go there</button>}
          </div>)}
      </>}
    </div>)
}
function CalloutOpen({ id }) {
  const { now } = useApp(), st = openState(id, now)
  return st.open ? <span className="text-neon">Open</span> : <span>Closed</span>
}
