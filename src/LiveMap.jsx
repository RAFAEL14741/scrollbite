// LiveMap.jsx — the real map (MapLibre + OpenFreeMap tiles). Loaded only when a map shows (Map.jsx wraps it).
import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MAP_STYLE } from './live'
import { reduced } from './fx'
const GOLD = '#D2A93A', BG = '#121110'

function tint(map) {
  for (const l of map.getStyle().layers || []) {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#141312')
      else if (l.type === 'fill' && /water/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#0E1416')
      else if (l.type === 'fill' && /park|wood|grass|landcover/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#16201A')
      else if (l.type === 'fill' && /building/.test(l.id)) map.setPaintProperty(l.id, 'fill-color', '#1C1B19')
      else if (l.type === 'line' && /road|highway|street|path|bridge|tunnel/.test(l.id)) map.setPaintProperty(l.id, 'line-color', /major|primary|trunk|motorway|secondary/.test(l.id) ? '#4A4640' : '#2F2C29')
      else if (l.type === 'symbol' && 'text-color' in (l.paint || {})) { map.setPaintProperty(l.id, 'text-color', '#A8A397'); map.setPaintProperty(l.id, 'text-halo-color', BG) }
    } catch { /* a layer without that property */ }
  }
}
// Pins are plain DOM: a photo pin for places with clips, a small dot for the rest.
function pin(p, onTap) {
  const el = document.createElement('button'); el.type = 'button'; el.className = p.cover ? 'sb-pin sb-photo' : 'sb-pin'; el.setAttribute('aria-label', p.place.name)
  const dot = document.createElement('span'); if (p.cover) { const im = new Image(); im.src = p.cover; im.alt = ''; dot.appendChild(im) } el.appendChild(dot)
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
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': BG, 'line-width': 11 } }); m.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': GOLD, 'line-width': 6 } })
      setReady(true)
    })
    m.on('dragend', () => { const c = m.getCenter(); cb.current.onMoved?.({ lat: c.lat, lng: c.lng }) })
    m.on('click', () => cb.current.onPin?.(null))
    const ro = new ResizeObserver(() => m.resize()); ro.observe(box.current)
    return () => { dead = true; clearTimeout(t); ro.disconnect(); m.remove(); map.current = null; mk.current = {}; you.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = pins.map(p => p.place.key + (p.cover ? '*' : '')).join()
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const want = new Map(pins.map(p => [p.place.key + (p.cover ? '*' : ''), p]))
    Object.entries(mk.current).forEach(([k, x]) => { if (!want.has(k)) { x.remove(); delete mk.current[k] } })
    want.forEach((p, k) => { if (!mk.current[k]) mk.current[k] = new maplibregl.Marker({ element: pin(p, key => cb.current.onPin?.(key)) }).setLngLat([p.place.lng, p.place.lat]).addTo(m) })
  }, [ids, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { Object.entries(mk.current).forEach(([k, x]) => { const on = k.replace('*', '') === selected; x.getElement().toggleAttribute('data-on', on); x.getElement().style.zIndex = on ? 5 : k.endsWith('*') ? 2 : 1 }); const p = pins.find(x => x.place.key === selected); if (p && map.current && !still) map.current.easeTo({ center: [p.place.lng, p.place.lat], padding: pad, duration: reduced() ? 0 : 380 }) }, [selected, ids, ready]) // eslint-disable-line react-hooks/exhaustive-deps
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
