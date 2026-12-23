// LiveMap.jsx — the real map (MapLibre + OpenFreeMap tiles in our own colours, mapstyle.js). Loaded only when a map shows (Map.jsx wraps it).
import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import './map.css'
import { mapStyle, mapFonts, MAP } from './mapstyle'
import { reduced } from './fx'
import { cutOf } from './cuts'
const STYLE = import.meta.env.VITE_MAP_STYLE || null // tests only

// Pins are plain DOM, a real button each. Food on a white disc: the photo of its newest clip, else its cut-out, a little too big for the disc.
// Open ones wear a ring in the food's colour, hours unknown a plain one, closed ones are small and pale. Past the nearest ones: a dot.
const kindOf = (p, selected) => (p.cover ? '*' : p.cut || p.place.key === selected ? '+' : '.') + (p.state || 'open')[0]
const SAYS = { o: '', u: ', hours not listed', c: ', closed now' }
function pin(p, kind, onTap) {
  const c = cutOf(p.place), el = document.createElement(onTap ? 'button' : 'div'); if (onTap) el.type = 'button'; else el.setAttribute('role', 'img'); el.className = `sb-pin ${{ '*': 'sb-photo', '+': 'sb-cut', '.': '' }[kind[0]]}`; el.dataset.st = kind[1]; el.setAttribute('aria-label', p.place.name + SAYS[kind[1]]); el.style.setProperty('--color-gold', c.tone[0])
  const dot = document.createElement('span'); if (kind[0] !== '.') { const im = new Image(); im.decoding = 'async'; im.src = kind[0] === '*' ? p.cover : c.s; im.alt = ''; im.onerror = () => { if (im.src !== c.s) { im.src = c.s; el.classList.replace('sb-photo', 'sb-cut') } }; dot.appendChild(im) } el.appendChild(dot)
  if (onTap) el.addEventListener('click', e => { e.stopPropagation(); onTap(p.place.key) }); else el.style.cursor = 'default' // on the way to a place its pin is a picture, not a button that does nothing
  return el
}
const EMPTY = { type: 'FeatureCollection', features: [] }, path = c => (c?.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } } : EMPTY)

export default function LiveMap({ still, pins = [], user, selected, onPin, onMoved, route, pad, fitKey, fitPins = 8, onFail }) {
  const box = useRef(null), map = useRef(null), mk = useRef({}), you = useRef(null), refit = useRef(null), [ready, setReady] = useState(false), cb = useRef({}); cb.current = { onPin, onMoved, onFail }
  useEffect(() => {
    let dead = false, loaded = false, m = null, ro = null; const fail = () => { if (!dead && !loaded) { dead = true; cb.current.onFail?.() } }, t = setTimeout(fail, 12000)
    mapFonts().then(() => {
      if (dead || !box.current) return
      try { m = new maplibregl.Map({ container: box.current, style: STYLE || mapStyle(), center: [user.lng, user.lat], zoom: 14.8, minZoom: 9, maxZoom: 18, attributionControl: { compact: true }, interactive: !still, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: reduced() ? 0 : 160, localIdeographFontFamily: false }) } catch { fail(); return }
      map.current = m; m.touchZoomRotate.disableRotation(); m.keyboard?.disableRotation?.()
      m.on('error', e => { if (!loaded && !/glyph/i.test(e?.error?.message || '')) fail() })
      m.on('load', () => {
        loaded = true; clearTimeout(t); if (dead) return
        const layout = { 'line-join': 'round', 'line-cap': 'round' }, under = m.getLayer('street-names') ? 'street-names' : undefined
        for (const s of ['route', 'done']) m.addSource(s, { type: 'geojson', data: EMPTY })
        m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': MAP.ink, 'line-width': 11 } }, under)
        m.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': cutOf(pins[0]?.place).tone[0], 'line-width': 6.5 } }, under)
        m.addLayer({ id: 'done', type: 'line', source: 'done', layout, paint: { 'line-color': '#FFFBF2', 'line-width': 6.5 } }, under) // the part you have walked
        setReady(true)
      })
      m.on('dragend', () => { const c = m.getCenter(); cb.current.onMoved?.({ lat: c.lat, lng: c.lng, zoom: m.getZoom() }) })
      m.on('zoomend', e => { if (!e.originalEvent) return; const c = m.getCenter(); cb.current.onMoved?.({ lat: c.lat, lng: c.lng, zoom: m.getZoom() }) })
      m.on('click', () => cb.current.onPin?.(null))
      ro = new ResizeObserver(() => { m.resize(); if (!m.__moved) refit.current?.() }); ro.observe(box.current); m.on('dragstart', () => { m.__moved = true }); m.on('zoomstart', e => { if (e.originalEvent) m.__moved = true })
    })
    return () => { dead = true; clearTimeout(t); ro?.disconnect(); m?.remove(); map.current = null; mk.current = {}; you.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = pins.map(p => p.place.key + kindOf(p, selected)).join()
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const want = new Map(pins.map(p => [p.place.key + kindOf(p, selected), p]))
    Object.entries(mk.current).forEach(([k, x]) => { if (!want.has(k)) { x.remove(); delete mk.current[k] } })
    want.forEach((p, k) => { if (!mk.current[k]) mk.current[k] = new maplibregl.Marker({ element: pin(p, k.slice(-2), onPin && (key => cb.current.onPin?.(key))) }).setLngLat([p.place.lng, p.place.lat]).addTo(m) })
    Object.entries(mk.current).forEach(([k, x]) => { const on = k.slice(0, -2) === selected, el = x.getElement(); if (onPin) el.setAttribute('aria-pressed', on); el.toggleAttribute('data-on', on); el.style.zIndex = on ? 9 : { '*': 4, '+': 2, '.': 1 }[k.at(-2)] + (k.at(-1) === 'o' ? 2 : 0) })
  }, [ids, ready, selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const p = pins.find(x => x.place.key === selected); if (p && map.current && ready && !still && !route) map.current.easeTo({ center: [p.place.lng, p.place.lat], padding: { left: 0, right: 0, ...pad }, duration: reduced() ? 0 : 380 }) }, [selected, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current; if (!m || !ready || !user.real) return
    if (!you.current) { const el = document.createElement('div'); el.className = 'sb-you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'You are here'); you.current = new maplibregl.Marker({ element: el }).setLngLat([user.lng, user.lat]).addTo(m) } else you.current.setLngLat([user.lng, user.lat])
  }, [user.lat, user.lng, user.real, ready])
  useEffect(() => { const m = map.current; if (!m || !ready) return; m.getSource('route')?.setData(path(route?.coords)); m.getSource('done')?.setData(path(route?.done)) }, [ready, route?.coords, route?.done])
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const pts = [[user.lng, user.lat], ...(route ? route.coords || [] : pins.slice(0, fitPins).map(p => [p.place.lng, p.place.lat])), ...(route ? pins.map(p => [p.place.lng, p.place.lat]) : [])]
    const fit = () => { m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); m.fitBounds(pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0])), { padding: { top: 50, bottom: 50, left: 40, right: 40, ...pad }, maxZoom: route ? 16.6 : 16, duration: 0 }) }
    m.__moved = false; refit.current = fit; fit() // again when the room for the map changes, until a finger has moved it
  }, [ready, fitKey, !!route?.coords]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} style={{ position: 'absolute', inset: 0 }} data-testid="live-map" /> // inline: MapLibre's own stylesheet sets position: relative and would flatten it
}
