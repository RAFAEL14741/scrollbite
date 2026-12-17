// ShopMap.jsx — THE map component (owner: map builder). Every map on screen goes through this one component, so a
// live map (MapLibre + OpenFreeMap) can replace the drawn one later without touching the screens.
// Today: a drawn street map of the sample area with real pins placed from each place's lat/lng.
//
// Props:
//   pins      [{ place, visited, friends?: [{ person }] }]   (api.nearby() rows work as-is)
//   user      { lat, lng }            the "you are here" dot (default api.HOME)
//   routeTo   placeId | null          draw a walking route from user to this place (Go there)
//   selected  placeId | null          selected pin (bigger, gold fill, name label)
//   onPin     (placeId) => void       pin tapped
//   className / style                 size comes from the container (fills it)
// STUB: simple projection + straight route. The map builder replaces the drawing, keeps the props.
import { useLayoutEffect, useRef, useState } from 'react'
import { HOME } from './api'
import { PlaceIcon } from './ui'

export default function ShopMap({ pins = [], user = HOME, routeTo = null, selected = null, onPin, className = '', style }) {
  const box = useRef(null), [size, setSize] = useState({ w: 390, h: 500 })
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const m = () => setSize({ w: el.clientWidth || 390, h: el.clientHeight || 500 })
    m(); const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect()
  }, [])
  const pts = [...pins.map(p => p.place), user]
  const lat0 = Math.min(...pts.map(p => p.lat)), lat1 = Math.max(...pts.map(p => p.lat))
  const lng0 = Math.min(...pts.map(p => p.lng)), lng1 = Math.max(...pts.map(p => p.lng))
  const pad = 48, k = Math.min((size.w - pad * 2) / ((lng1 - lng0) * 0.766 || 1), (size.h - pad * 2) / ((lat1 - lat0) || 1))
  const xy = p => [size.w / 2 + (p.lng - (lng0 + lng1) / 2) * 0.766 * k, size.h / 2 - (p.lat - (lat0 + lat1) / 2) * k]
  const [ux, uy] = xy(user)
  const target = routeTo && pins.find(p => p.place.id === routeTo)?.place
  const [tx, ty] = target ? xy(target) : [0, 0]
  return (
    <div ref={box} className={`relative overflow-hidden bg-[#171615] ${className}`} style={style} data-testid="shop-map">
      <svg aria-hidden width={size.w} height={size.h} className="absolute inset-0">
        <g transform={`rotate(-30 ${size.w / 2} ${size.h / 2})`} stroke="#2B2926" strokeWidth="4">
          {Array.from({ length: 24 }, (_, i) => <path key={'h' + i} d={`M-600 ${i * 50 - 300}H${size.w + 600}`} />)}
          {Array.from({ length: 24 }, (_, i) => <path key={'v' + i} d={`M${i * 60 - 400} -600V${size.h + 600}`} />)}
          <path d={`M-600 ${size.h / 2}H${size.w + 600}`} stroke="#47423B" strokeWidth="11" />
        </g>
        {target && <path d={`M${ux} ${uy}L${ux} ${ty}L${tx} ${ty}`} fill="none" stroke="#D2A93A" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />}
      </svg>
      <div aria-label="You are here" role="img" className="absolute w-10 h-10 -ml-5 -mt-5 rounded-full bg-[rgb(243_239_230/.14)] grid place-items-center" style={{ left: ux, top: uy }}><span className="w-[18px] h-[18px] rounded-full bg-cream border-[3px] border-bg" /></div>
      {pins.map(({ place: p, visited }) => {
        const [x, y] = xy(p), on = selected === p.id || routeTo === p.id
        return (
          <button key={p.id} onClick={() => onPin?.(p.id)} aria-label={`${p.name}, ${visited ? 'been here' : 'new to you'}`} aria-pressed={on}
            className={`absolute w-[46px] h-[50px] -ml-[23px] -mt-[50px] grid place-items-center pb-1.5 rounded-[12px] ${on ? 'bg-gold text-on-gold' : visited ? 'bg-cream text-bg' : 'bg-surface text-gold border-2 border-gold'}`} style={{ left: x, top: y }}>
            <PlaceIcon kind={p.icon} size={20} />
          </button>)
      })}
    </div>)
}
