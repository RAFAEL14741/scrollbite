// LiveMap.jsx — the real map (MapLibre + OpenFreeMap tiles). Loaded only when a map shows (Map.jsx wraps it).
import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_STYLE } from './live'
import { reduced } from './fx'
import { cutOf } from './cuts'
const INK = '#22130C', PAPER = '#FBF3E3'

function tint(map) {
  for (const l of map.getStyle().layers || []) {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', PAPER)
      else if (l.type === 'fill' && /water/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#BFE0EE')
      else if (l.type === 'fill' && /park|wood|grass|landcover/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#D5E8BE')
      else if (l.type === 'fill' && /building/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#F1E4CB')
      else if (l.type === 'line' && /road|highway|street|path|bridge|tunnel/.test(l.id)) map.setPaintProperty(l.id, 'line-color', /major|primary|trunk|motorway|secondary/.test(l.id) ? '#FFFFFF' : '#FFFDF8')
      else if (l.type === 'symbol' && 'text-color' in (l.paint || {})) { map.setPaintProperty(l.id, 'text-color', '#6B5647'); map.setPaintProperty(l.id, 'text-halo-color', '#FFFBF2') }
    } catch { /* a layer without that property */ }
  }
}
// Pins are plain DOM: the photo of its newest clip, its food, or a dot in the food's colour. The picked one always shows its food.
const kindOf = (p, selected) => (p.cover ? '*' : p.cut || p.place.key === selected ? '+' : '.')
function pin(p, kind, onTap) {
  const c = cutOf(p.place), el = document.createElement('button'); el.type = 'button'; el.className = `sb-pin ${{ '*': 'sb-photo', '+': 'sb-cut', '.': '' }[kind]}`; el.setAttribute('aria-label', p.place.name); el.style.setProperty('--color-gold', c.tone[0])
  const dot = document.createElement('span'); if (kind !== '.') { const im = new Image(); im.src = kind === '*' ? p.cover : c.s; im.alt = ''; dot.appendChild(im) } el.appendChild(dot)
  el.addEventListener('click', e => { e.stopPropagation(); onTap(p.place.key) }); return el
}

export default function LiveMap({ still, pins = [], user, selected, onPin, onMoved, route, pad, fitKey, onFail }) {
  const box = useRef(null), map = useRef(null), mk = useRef({}), you = useRef(null), [ready, setReady] = useState(false), cb = useRef({}); cb.current = { onPin, onMoved, onFail }
  useEffect(() => {
    let dead = false, loaded = false
    const m = new maplibregl.Map({ container: box.current, style: MAP_STYLE, center: [user.lng, user.lat], zoom: 14.8, attributionControl: { compact: true }, interactive: !still, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 }); map.current = m
    m.touchZoomRotate.disableRotation()
    const fail = () => { if (!dead && !loaded) { dead = true; cb.current.onFail?.() } }, t = setTimeout(fail, 10000)
    m.on('error', () => { if (!loaded) fail() })
    m.on('load', () => {
      loaded = true; clearTimeout(t); tint(m)
      m.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      const layout = { 'line-join': 'round', 'line-cap': 'round' }
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': INK, 'line-width': 10 } }); m.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': cutOf(pins[0]?.place).tone[0], 'line-width': 6 } })
      setReady(true)
    })
    m.on('dragend', () => { const c = m.getCenter(); cb.current.onMoved?.({ lat: c.lat, lng: c.lng }) })
    m.on('click', () => cb.current.onPin?.(null))
    const ro = new ResizeObserver(() => m.resize()); ro.observe(box.current)
    return () => { dead = true; clearTimeout(t); ro.disconnect(); m.remove(); map.current = null; mk.current = {}; you.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = pins.map(p => p.place.key + kindOf(p, selected)).join()
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const want = new Map(pins.map(p => [p.place.key + kindOf(p, selected), p]))
    Object.entries(mk.current).forEach(([k, x]) => { if (!want.has(k)) { x.remove(); delete mk.current[k] } })
    want.forEach((p, k) => { if (!mk.current[k]) mk.current[k] = new maplibregl.Marker({ element: pin(p, k.slice(-1), key => cb.current.onPin?.(key)) }).setLngLat([p.place.lng, p.place.lat]).addTo(m) })
    Object.entries(mk.current).forEach(([k, x]) => { const on = k.slice(0, -1) === selected; x.getElement().toggleAttribute('data-on', on); x.getElement().style.zIndex = on ? 5 : { '*': 3, '+': 2, '.': 1 }[k.slice(-1)] })
  }, [ids, ready, selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const p = pins.find(x => x.place.key === selected); if (p && map.current && ready && !still && !route) map.current.easeTo({ center: [p.place.lng, p.place.lat], padding: pad, duration: reduced() ? 0 : 380 }) }, [selected, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current; if (!m || !ready || !user.real) return
    if (!you.current) { const el = document.createElement('div'); el.className = 'sb-you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'You are here'); you.current = new maplibregl.Marker({ element: el }).setLngLat([user.lng, user.lat]).addTo(m) } else you.current.setLngLat([user.lng, user.lat])
  }, [user.lat, user.lng, user.real, ready])
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    m.getSource('route')?.setData(route?.coords ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.coords } } : { type: 'FeatureCollection', features: [] })
    const pts = [[user.lng, user.lat], ...(route ? route.coords || [] : pins.slice(0, 10).map(p => [p.place.lng, p.place.lat])), ...(route ? pins.map(p => [p.place.lng, p.place.lat]) : [])]
    m.fitBounds(pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0])), { padding: { top: 50, bottom: 50, left: 40, right: 40, ...pad }, maxZoom: 16, duration: 0 })
  }, [ready, fitKey, route?.coords]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} style={{ position: 'absolute', inset: 0 }} data-testid="live-map" /> // inline: MapLibre's own stylesheet sets position: relative and would flatten it
}
