// LiveMap.jsx — the real map (MapLibre + OpenFreeMap tiles in our own colours, mapstyle.js). Loaded only when a map shows (Map.jsx wraps it).
import { useEffect, useRef, useState } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import './map.css'
import { mapStyle, mapFonts, MAP } from './mapstyle'
import { reduced } from './fx'
import { cutOf } from './cuts'
import { miles } from './places'
const STYLE = import.meta.env.VITE_MAP_STYLE || null // tests only
// What the route server asks for (routing.openstreetmap.de/about.html): its name, OpenStreetMap's, and where to put the map right.
const CREDIT = 'Route <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">FOSSGIS</a>, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">\u00a9 OpenStreetMap</a>, <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">fix the map</a>'

// Pins are plain DOM, a real button each. Food on a white disc: the photo of its newest clip, else its cut-out, a little too big for the disc.
// Open ones wear a ring in the food's colour, hours unknown a plain one, closed ones are small and pale. Past the nearest ones: a dot.
const kindOf = (p, selected) => (p.cover ? '*' : p.cut || p.place.key === selected ? '+' : '.') + (p.state || 'open')[0]
const SAYS = { o: '', u: ', hours not listed', c: ', closed now' }
function pin(p, kind, onTap) {
  const c = cutOf(p.place), el = document.createElement(onTap ? 'button' : 'div'); if (onTap) el.type = 'button'; else el.setAttribute('role', 'img'); el.className = `sb-pin ${{ '*': 'sb-photo', '+': 'sb-cut', '.': '' }[kind[0]]}`; el.dataset.st = kind[1]; el.setAttribute('aria-label', p.place.name + (kind[1] === 'u' && p.place.hours ? ', hours not sure today' : SAYS[kind[1]])); el.style.setProperty('--color-gold', c.tone[0])
  const dot = document.createElement('span'); if (kind[0] !== '.') { const im = new Image(); im.decoding = 'async'; im.src = kind[0] === '*' ? p.cover : c.s; im.alt = ''; im.onerror = () => { if (im.src !== c.s) { im.src = c.s; el.classList.replace('sb-photo', 'sb-cut') } }; dot.appendChild(im) } el.appendChild(dot)
  if (onTap) el.addEventListener('click', e => { e.stopPropagation(); onTap(p.place.key) }); else el.style.cursor = 'default' // on the way to a place its pin is a picture, not a button that does nothing
  return el
}
const EMPTY = { type: 'FeatureCollection', features: [] }, path = c => (c?.length > 1 ? { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } } : EMPTY)

// cam = { c: [lng, lat], turn, zoom, n } while it leads you there (guide.js): the map goes along with you, what is ahead of you is up. A finger on the map
// stops that (onHold), the next n starts it again. The dot and the map move in one loop, so they never shake against each other.
export default function LiveMap({ still, pins = [], user, selected, onPin, onMoved, onMoving, route, pad, fitKey, fitPins = 8, onFail, cam = null, onHold }) {
  const box = useRef(null), map = useRef(null), mk = useRef({}), you = useRef(null), refit = useRef(null), [ready, setReady] = useState(false), cb = useRef({}); cb.current = { onPin, onMoved, onMoving, onFail, onHold, cam }
  useEffect(() => {
    let dead = false, loaded = false, got = false, lost = false, m = null, ro = null, t = 0; const fail = () => { if (!dead && !loaded) { dead = true; cb.current.onFail?.() } }
    const wait = () => { clearTimeout(t); if (!loaded && !document.hidden) t = setTimeout(fail, 12000) }; wait(); document.addEventListener('visibilitychange', wait) // a hidden page draws nothing: the 12 seconds start again when you are back
    mapFonts().then(() => {
      if (dead || !box.current) return
      try { m = new maplibregl.Map({ container: box.current, style: STYLE || mapStyle(), center: [user.lng, user.lat], zoom: 14.8, minZoom: 9, maxZoom: 18, attributionControl: route ? false : { compact: true }, interactive: !still, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: reduced() ? 0 : 160, localIdeographFontFamily: false, pixelRatio: Math.min(devicePixelRatio || 1, 2) }) } catch { fail(); return }
      if (route) m.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: CREDIT }), 'bottom-left') // at the left: the clip you chose lies over the right corner
      map.current = m; m.touchZoomRotate.disableRotation(); m.keyboard?.disableRotation?.()
      m.on('data', e => { if (e.tile) got = true })
      m.on('error', e => { if (e.tile) { lost = true; return } if (!loaded && !/glyph/i.test(e?.error?.message || '')) fail() })
      m.on('load', () => {
        if (lost && !got) { fail(); return } // one lost tile is a gap, all of them is no map
        loaded = true; clearTimeout(t); if (dead) return
        const layout = { 'line-join': 'round', 'line-cap': 'round' }, under = m.getLayer('street-names') ? 'street-names' : undefined
        for (const s of ['route', 'done']) m.addSource(s, { type: 'geojson', data: EMPTY })
        m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout, paint: { 'line-color': MAP.ink, 'line-width': 11 } }, under)
        m.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': cutOf(pins[0]?.place).tone[0], 'line-width': 6.5 } }, under)
        m.addLayer({ id: 'done', type: 'line', source: 'done', layout, paint: { 'line-color': '#FFFBF2', 'line-width': 6.5 } }, under) // the part you have walked
        if (route) setTimeout(() => { const c = box.current?.querySelector('.maplibregl-compact-show'); c?.classList.remove('maplibregl-compact-show'); c?.removeAttribute('open') }, 6000) // read, then out of the way behind its i
        setReady(true)
      })
      m.on('moveend', e => { if (e.originalEvent && m.__moved) { const c = m.getCenter(); cb.current.onMoved?.({ lat: c.lat, lng: c.lng, zoom: m.getZoom() }) } cb.current.onMoving?.(false) }) // where it comes to rest, after the glide; the arrow keys too. Our own moves carry no originalEvent
      m.on('click', () => cb.current.onPin?.(null))
      const held = () => { if (!m.__moved) cb.current.onHold?.(); m.__moved = true }; ro = new ResizeObserver(() => { m.resize(); if (!m.__moved) refit.current?.() }); ro.observe(box.current); m.on('movestart', e => { if (e.originalEvent) { held(); cb.current.onMoving?.(true) } })
    })
    return () => { dead = true; clearTimeout(t); document.removeEventListener('visibilitychange', wait); ro?.disconnect(); m?.remove(); map.current = null; mk.current = {}; you.current = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const ids = pins.map(p => p.place.key + kindOf(p, selected)).join()
  useEffect(() => {
    const m = map.current; if (!m || !ready) return
    const want = new Map(pins.map(p => [p.place.key + kindOf(p, selected), p])), focus = Object.keys(mk.current).find(k => mk.current[k].getElement() === document.activeElement)
    Object.entries(mk.current).forEach(([k, x]) => { if (!want.has(k)) { x.remove(); delete mk.current[k] } })
    want.forEach((p, k) => { if (!mk.current[k]) mk.current[k] = new maplibregl.Marker({ element: pin(p, k.slice(-2), onPin && (key => cb.current.onPin?.(key))) }).setLngLat([p.place.lng, p.place.lat]).addTo(m) })
    Object.entries(mk.current).forEach(([k, x]) => { const on = k.slice(0, -2) === selected, el = x.getElement(); if (onPin) el.setAttribute('aria-pressed', on); el.toggleAttribute('data-on', on); el.style.zIndex = on ? 9 : { '*': 4, '+': 2, '.': 1 }[k.at(-2)] + (k.at(-1) === 'o' ? 2 : 0) })
    if (focus && !mk.current[focus]) Object.entries(mk.current).find(([k]) => k.slice(0, -2) === focus.slice(0, -2))?.[1].getElement().focus({ preventScroll: true }) // it was made anew: the keyboard stays on it
  }, [ids, ready, selected]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const p = pins.find(x => x.place.key === selected); if (p && map.current && ready && !still && !route) map.current.easeTo({ center: [p.place.lng, p.place.lat], padding: { left: 0, right: 0, ...pad }, duration: reduced() ? 0 : 380 }) }, [selected, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = map.current; if (!m || !ready || !user.real || cam) return
    if (user.rough) { you.current?.remove(); you.current = null; return } // the phone is not sure: no dot that says "here"
    if (!you.current) { const el = document.createElement('div'); el.className = 'sb-you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'You are here'); you.current = new maplibregl.Marker({ element: el }).setLngLat([user.lng, user.lat]).addTo(m) } else you.current.setLngLat([user.lng, user.lat])
  }, [user.lat, user.lng, user.real, user.rough, ready, !cam])
  useEffect(() => { const m = map.current; if (!m || !ready) return; m.getSource('route')?.setData(path(route?.coords)); m.getSource('done')?.setData(path(route?.done)) }, [ready, route?.coords, route?.done])
  // On the way: from where the map is to where you are now, in half a second or so, then it rests until the next position (a phone's battery).
  const roll = useRef(0), was = useRef(null), at = cam?.c ? `${cam.c[0].toFixed(6)},${cam.c[1].toFixed(6)},${Math.round(cam.turn / 4)},${cam.zoom},${cam.n}` : ''
  useEffect(() => {
    const m = map.current; if (!m || !ready || !cam?.c) return undefined
    if (!you.current) { const el = document.createElement('div'); el.className = 'sb-you'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'You are here'); you.current = new maplibregl.Marker({ element: el }).setLngLat(cam.c).addTo(m) }
    const el = you.current.getElement(); el.dataset.way = ''; you.current.setRotationAlignment('map')
    if (was.current?.n !== cam.n) m.__moved = false
    const from = { c: was.current ? you.current.getLngLat().toArray() : cam.c, turn: m.getBearing(), zoom: m.getZoom(), dot: was.current?.turn ?? cam.turn }, by = (a, b) => ((b - a + 540) % 360) - 180, room = () => ({ top: Math.round(box.current.clientHeight * (pad?.ahead ?? 0.3)), bottom: 0, left: 0, right: 0 }), t0 = performance.now(), ms = reduced() || !was.current ? 0 : 650, first = !was.current; was.current = cam; cancelAnimationFrame(roll.current)
    const eye = k => { you.current.setLngLat([from.c[0] + (cam.c[0] - from.c[0]) * k, from.c[1] + (cam.c[1] - from.c[1]) * k]).setRotation(from.dot + by(from.dot, cam.turn) * k); if (!m.__moved) m.jumpTo({ center: you.current.getLngLat(), bearing: from.turn + by(from.turn, cam.turn) * k, zoom: first ? cam.zoom : from.zoom + (cam.zoom - from.zoom) * k, padding: room() }) }
    refit.current = () => eye(1)
    const go = t => { const x = ms ? Math.min(1, (t - t0) / ms) : 1; eye(1 - (1 - x) ** 2); if (x < 1) roll.current = requestAnimationFrame(go) }
    go(t0); return undefined
  }, [ready, at]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cam || !was.current) return; cancelAnimationFrame(roll.current); was.current = null; if (you.current) { delete you.current.getElement().dataset.way; you.current.setRotation(0) } }, [!cam]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => cancelAnimationFrame(roll.current), [])
  useEffect(() => {
    const m = map.current; if (!m || !ready || cam) return
    const pts = [[user.lng, user.lat], ...(route ? route.coords || [] : pins.filter(p => miles(user, p.place) <= 3).slice(0, fitPins).map(p => [p.place.lng, p.place.lat])), ...(route ? pins.map(p => [p.place.lng, p.place.lat]) : [])]
    const fit = () => { m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); m.fitBounds(pts.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(pts[0], pts[0])), { padding: { top: 50, bottom: 50, left: 40, right: 40, ...pad }, maxZoom: route ? 16.6 : 16, bearing: 0, duration: 0 }) }
    m.__moved = false; refit.current = fit; fit() // again when the room for the map changes, until a finger has moved it
  }, [ready, fitKey, !!route?.coords, !cam]) // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={box} style={{ position: 'absolute', inset: 0 }} data-testid="live-map" /> // inline: MapLibre's own stylesheet sets position: relative and would flatten it
}
