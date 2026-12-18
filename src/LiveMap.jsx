// LiveMap.jsx — the real map (MapLibre + OpenFreeMap dark tiles, free, no key). Same props as the drawn map, so
// ShopMap.jsx picks this one when the tiles load and falls back to the drawn map when they do not (offline, no WebGL).
// Extra prop: stops [placeId...] draws a walking route through several places in order (Walk tonight).
// Pins are React (portals into MapLibre markers), so they look exactly like the drawn map's pins.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MILES, byId } from './api'
import { openState } from './hours'
import { useApp } from './store'
import { Icon, PlaceIcon } from './ui'
import { MAP_STYLE, getRoute } from './live'

const PIN_PATH = 'M16 3h14a12 12 0 0 1 12 12v14a12 12 0 0 1 -12 12H29L23 47L17 41H16a12 12 0 0 1 -12 -12v-14a12 12 0 0 1 12 -12z'
const GOLD = '#D2A93A', BG = '#121110'
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Make OpenFreeMap's dark style sit on Window Black: darker land, warm grey roads, gold-free (gold is for us).
function tint(map) {
  for (const l of map.getStyle().layers || []) {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#141312')
      else if (l.type === 'fill' && /water/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#0E1416')
      else if (l.type === 'fill' && /park|wood|grass|landcover/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#16201A')
      else if (l.type === 'fill' && /building/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#1C1B19')
      else if (l.type === 'line' && /road|highway|street|path|bridge|tunnel/.test(l.id)) map.setPaintProperty(l.id, 'line-color', /major|primary|trunk|motorway|secondary/.test(l.id) ? '#4A4640' : '#2F2C29')
      else if (l.type === 'symbol' && l.paint && 'text-color' in (l.paint || {})) { map.setPaintProperty(l.id, 'text-color', '#A8A397'); map.setPaintProperty(l.id, 'text-halo-color', BG) }
    } catch { /* a layer without that property */ }
  }
}

function PinBody({ row, on, dest, n }) {
  const { place: p, visited, friends } = row
  const f = friends?.[0]?.person, gold = on || dest
  return (
    <span className="block w-[46px] h-[50px] relative origin-[50%_94%] transition-transform duration-[220ms] ease-out" style={{ transform: gold ? 'translateY(-3px) scale(1.17)' : 'none' }}>
      <svg aria-hidden width="46" height="50" viewBox="0 0 46 50" className="absolute left-0 top-0">
        <path d={PIN_PATH} strokeLinejoin="round" strokeWidth={gold ? 2.5 : 2}
          style={{ fill: gold ? 'var(--color-gold)' : visited ? 'var(--color-cream)' : 'var(--color-surface)', stroke: gold || visited ? 'var(--color-bg)' : 'var(--color-gold)' }} />
      </svg>
      {n ? <span className="absolute left-0 top-[9px] w-[46px] text-center display text-[18px] leading-6 text-on-gold">{n}</span>
        : <span className="absolute left-[13px] top-[12px] flex"><PlaceIcon kind={p.icon} size={20} color={gold || visited ? 'var(--color-bg)' : 'var(--color-gold)'} sw={gold ? 2.2 : 2.4} /></span>}
      {f && !n && <span aria-hidden className="absolute -left-1 -top-[5px] w-[22px] h-[22px] rounded-full border-2 border-bg grid place-items-center text-mini font-bold text-ink" style={{ background: f.color || '#5C4E7A' }}>{f.name[0]}</span>}
    </span>)
}

function CalloutOpen({ id }) {
  const { now } = useApp(), st = openState(id, now)
  return st.open ? <span className="text-neon">Open</span> : <span>Closed</span>
}

export default function LiveMap({ still = false, pins = [], user, routeTo = null, routeMode = 'walk', stops = null, selected = null, onPin, onBackground, onOpenPlace, onGoThere, inset, recenter = 0, onFail, onRoute, className = '', style }) {
  const box = useRef(null), map = useRef(null), markers = useRef({}), userMk = useRef(null), callMk = useRef(null)
  const [ready, setReady] = useState(false), [, force] = useState(0)
  const pad = useMemo(() => ({ top: (inset?.top || 0) + 50, bottom: (inset?.bottom || 0) + 40, left: (inset?.left || 0) + 40, right: (inset?.right || 0) + 40 }), [inset?.top, inset?.bottom, inset?.left, inset?.right])
  const cbs = useRef({}); cbs.current = { onPin, onBackground, onFail, onRoute }

  // ---- create the map once
  useEffect(() => {
    let dead = false, loaded = false
    const m = new maplibregl.Map({ container: box.current, style: MAP_STYLE, center: [user.lng, user.lat], zoom: 14.6, attributionControl: { compact: true }, interactive: !still, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 })
    m.touchZoomRotate.disableRotation()
    map.current = m
    const fail = () => { if (!dead && !loaded) { dead = true; cbs.current.onFail?.() } }
    const timer = setTimeout(fail, 9000)
    m.on('error', e => { if (!loaded) fail(); else if (e?.error) { /* a missing tile later on is fine */ } })
    m.on('load', () => {
      loaded = true; clearTimeout(timer); tint(m)
      m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': BG, 'line-width': 11 } })
      m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': GOLD, 'line-width': 6 } })
      setReady(true)
    })
    m.on('click', e => { if (!e.originalEvent?.target?.closest?.('.sb-mk')) cbs.current.onBackground?.() })
    const ro = new ResizeObserver(() => m.resize()); ro.observe(box.current)
    return () => { dead = true; clearTimeout(timer); ro.disconnect(); m.remove(); map.current = null; markers.current = {} }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- markers: one element per pin, React renders into it through a portal
  const ids = pins.map(r => r.place.id).join(',')
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const want = new Set(pins.map(r => r.place.id))
    for (const id of Object.keys(markers.current)) if (!want.has(id)) { markers.current[id].mk.remove(); delete markers.current[id] }
    for (const r of pins) {
      if (markers.current[r.place.id]) continue
      const el = document.createElement('button'); el.type = 'button'; el.className = 'sb-mk'
      el.setAttribute('aria-label', `${r.place.name}${r.visited ? ', been here' : ''}`)
      el.addEventListener('click', e => { e.stopPropagation(); cbs.current.onPin?.(r.place.id) })
      const mk = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, 3] }).setLngLat([r.place.lng, r.place.lat]).addTo(m)
      markers.current[r.place.id] = { mk, el }
    }
    if (!userMk.current) {
      const el = document.createElement('div'); el.className = 'sb-you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'You are here')
      userMk.current = new maplibregl.Marker({ element: el }).setLngLat([user.lng, user.lat]).addTo(m)
    }
    force(x => x + 1)
  }, [ids, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { userMk.current?.setLngLat([user.lng, user.lat]) }, [user.lat, user.lng])
  useEffect(() => { for (const [id, { el }] of Object.entries(markers.current)) el.style.zIndex = id === selected || id === routeTo ? 5 : 1 }, [selected, routeTo, ids])

  // ---- fit the view to you + the pins (or the route) on load and on recenter
  const fit = (pts, animate) => {
    const m = map.current; if (!m || !pts.length) return
    const b = pts.reduce((bb, p) => bb.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0]))
    m.fitBounds(b, { padding: pad, maxZoom: 16, duration: animate && !reduced() ? 600 : 0 })
  }
  const routeKey = stops ? stops.join('>') : routeTo ? routeTo + routeMode : ''
  useEffect(() => {
    if (!ready || routeKey) return
    const near = pins.filter(r => (r.miles ?? MILES[r.place.id]) <= 1.2).slice(0, 8)
    fit([[user.lng, user.lat], ...(near.length ? near : pins.slice(0, 4)).map(r => [r.place.lng, r.place.lat])], recenter > 0)
  }, [ready, recenter, ids, user.lat, user.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- routes: you -> place (Go there), or through several stops (Walk tonight). Real streets when the router answers.
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const src = m.getSource('route'); if (!src) return
    if (!routeKey) { src.setData({ type: 'FeatureCollection', features: [] }); return }
    let on = true
    const pts = stops ? stops.map(id => byId[id]) : [user, byId[routeTo]]
    Promise.all(pts.slice(1).map((p, i) => getRoute(pts[i], p, stops ? 'walk' : routeMode))).then(legs => {
      if (!on) return
      const coords = legs.flatMap(l => l.coords)
      src.setData({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } })
      fit([[user.lng, user.lat], ...coords], true)
      cbs.current.onRoute?.(legs)
    })
    return () => { on = false }
  }, [routeKey, ready, user.lat, user.lng]) // eslint-disable-line react-hooks/exhaustive-deps

  // ---- callout under the selected pin
  const selRow = !routeTo && !stops && selected ? pins.find(r => r.place.id === selected) : null
  const callOn = !!selRow && !!(onOpenPlace || onGoThere) && ready
  const [callEl] = useState(() => { const d = document.createElement('div'); d.className = 'sb-call'; return d })
  useEffect(() => {
    const m = map.current; if (!m) return
    if (!callOn) { callMk.current?.remove(); callMk.current = null; return }
    if (!callMk.current) callMk.current = new maplibregl.Marker({ element: callEl, anchor: 'top', offset: [0, 12] })
    callMk.current.setLngLat([selRow.place.lng, selRow.place.lat]).addTo(m)
    m.easeTo({ center: [selRow.place.lng, selRow.place.lat], padding: pad, duration: reduced() ? 0 : 400 })
  }, [callOn, selected]) // eslint-disable-line react-hooks/exhaustive-deps

  const stopN = id => (stops ? stops.indexOf(id) + 1 : 0)
  return (
    <div className={`relative isolate overflow-hidden bg-[#141312] ${className}`} style={style} data-testid="shop-map" data-live="1">
      <div ref={box} className="w-full h-full" style={{ position: "absolute", inset: 0 }} />
      {Object.entries(markers.current).map(([id, { el }]) => { const r = pins.find(x => x.place.id === id); return r ? createPortal(<PinBody row={r} on={id === selected} dest={id === routeTo} n={stopN(id)} />, el, id) : null })}
      {callOn && createPortal(
        <div className="flex items-center rounded-md bg-bg border-[1.5px] border-gold shadow-[0_6px_18px_rgb(0_0_0/.5)]" data-testid="map-callout" onClick={e => e.stopPropagation()}>
          {onOpenPlace && <button type="button" onClick={() => onOpenPlace(selected)} aria-label={`${selRow.place.name}, open the place page`} className="min-w-0 max-w-[180px] h-11 pl-3.5 pr-2 text-left flex flex-col justify-center">
            <span className="block text-[14px] leading-[17px] font-extrabold truncate" style={{ fontStretch: '112%' }}>{selRow.place.name}</span>
            <span className="block text-mini text-soft font-semibold whitespace-nowrap">{selRow.miles ?? MILES[selected]} mi · <CalloutOpen id={selected} /></span>
          </button>}
          {onGoThere && <button type="button" onClick={() => onGoThere(selected)} aria-label={`Go there: ${selRow.place.name}`} className="shrink-0 h-11 m-1 px-3.5 rounded-[9px] bg-gold text-on-gold text-[14px] font-extrabold inline-flex items-center gap-1.5"><Icon.Go size={16} />Go there</button>}
        </div>, callEl)}
    </div>)
}
