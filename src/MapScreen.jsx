// MapScreen.jsx — the Map tab (owner: map builder), the C-Map screen.
// A full-bleed drawn street map with pins, a header (area picker + search), filter chips floating on the map, and a
// "Near you" sheet that drags between peek / half / full. Search and the chips really filter the pins AND the list.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { nearby, MILES } from './api'
import { placePhoto } from './photos'
import ShopMap from './ShopMap'
import { PlaceList } from './Discover'
import { radiusOf, radiusText } from './MapSheets'
import { Icon, Chip, StatusTag, OpenStatus } from './ui'

const HEADER = 124, FREE_TOP = 184, TRANS = 'transform 300ms cubic-bezier(.32,.72,0,1)'
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function Empty({ filtered, onClear, onWider, radius }) {
  return (
    <div className="px-5 pt-3 pb-4 flex flex-col items-start gap-1" data-testid="map-empty">
      <p className="text-t4 font-bold" style={{ fontStretch: '112%' }}>{filtered ? 'No places match' : `Nothing ${radiusText(radius)}`}</p>
      <p className="text-cap text-muted">{filtered ? 'Try fewer filters or a different word.' : 'Try a wider area.'}</p>
      <button type="button" onClick={filtered ? onClear : onWider} className="btn-tertiary mt-1 h-11 px-0 text-[14px] font-bold text-gold">{filtered ? 'Clear search and filters' : 'Change area'}</button>
    </div>)
}

export default function MapScreen() {
  const { s, setSheet, openPlace, nav, now } = useApp()
  const [q, setQ] = useState(''), [filter, setFilter] = useState([]), [snap, setSnap] = useState(() => (typeof window !== 'undefined' && window.innerHeight < 700 ? 'low' : 'peek')), [sel, setSel] = useState(null), [recenter, setRecenter] = useState(0)
  const box = useRef(null), sheet = useRef(null), cards = useRef(null), drag = useRef(null), swallow = useRef(false)
  const [H, setH] = useState(() => (typeof window === 'undefined' ? 700 : window.innerHeight - 106))
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const m = () => setH(el.clientHeight || 700)
    m(); const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect()
  }, [])

  const radius = radiusOf(s)
  const all = nearby({ filter, query: q, checkins: s.checkins, friends: s.friends, now })
  const rows = useMemo(() => all.filter(r => r.miles <= radius), [all.map(r => r.place.id + r.visited + r.open + r.friends.length).join(','), radius]) // eslint-disable-line react-hooks/exhaustive-deps
  const selId = rows.some(r => r.place.id === sel) ? sel : null
  const flip = f => setFilter(x => x.includes(f) ? x.filter(y => y !== f) : [...x, f])
  const filtered = !!q.trim() || filter.length > 0
  const clear = () => { setQ(''); setFilter([]) }

  // sheet geometry: the sheet is one tall box moved with translateY; "visible" = how many px show above the tab bar
  const full = Math.max(260, H - FREE_TOP)
  const compact = H < 600, peekV = compact ? 218 : 248
  const vis = { low: 60, peek: peekV, mid: Math.min(full - 40, Math.max(peekV + 80, Math.round(H * 0.55))), full }
  const yOf = k => full - vis[k]
  const mapBottom = snap === 'full' ? vis.mid : vis[snap]

  const go = k => { setSnap(k); const el = sheet.current; if (el) { el.style.transition = reduced() ? 'none' : TRANS; el.style.transform = `translate3d(0,${yOf(k)}px,0)` } }
  const onQ = v => { setQ(v); if (v.trim() && (snap === 'peek' || snap === 'low')) go('mid') }
  const onDown = e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    drag.current = { id: e.pointerId, y0: e.clientY, from: yOf(snap), t: performance.now(), last: e.clientY, v: 0, moved: false }
  }
  const onMove = e => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    if (!d.moved) { if (Math.abs(e.clientY - d.y0) < 6) return; d.moved = true; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* gone */ } sheet.current.style.transition = 'none' }
    const now2 = performance.now(), dt = Math.max(1, now2 - d.t)
    d.v = 0.8 * d.v + 0.2 * ((e.clientY - d.last) / dt); d.t = now2; d.last = e.clientY
    const y = Math.min(yOf('low') + 24, Math.max(0, d.from + e.clientY - d.y0))
    d.y = y; sheet.current.style.transform = `translate3d(0,${y}px,0)`
  }
  const onUp = e => {
    const d = drag.current; if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.moved) return
    swallow.current = true; setTimeout(() => { swallow.current = false }, 0)
    const target = d.y + d.v * 220, order = ['full', 'mid', 'peek', 'low']
    go(order.reduce((b, k) => (Math.abs(yOf(k) - target) < Math.abs(yOf(b) - target) ? k : b), 'peek'))
  }

  // keep the selected card in view in the peek row
  useEffect(() => {
    const row = cards.current, c = row?.querySelector(`[data-card="${selId}"]`)
    if (c && snap !== 'mid' && snap !== 'full') row.scrollTo({ left: Math.max(0, c.offsetLeft - 20), behavior: reduced() ? 'auto' : 'smooth' })
  }, [selId, snap])

  const chips = [['new', 'New to you', <Chip.Box key="b" />], ['friends', 'Friends went', <Icon.Friends key="f" size={16} />], ['open', 'Open now', <Chip.Dot key="d" />]]
  const title = q.trim() ? 'Results' : filter.length ? 'Matching places' : 'Near you'
  const empty = <Empty filtered={filtered} onClear={clear} onWider={() => setSheet({ type: 'area' })} radius={radius} />
  return (
    <div ref={box} className="relative overflow-hidden bg-bg" style={{ height: 'calc(100dvh - var(--navfull))' }} data-testid="map-screen">
      <ShopMap pins={rows} selected={selId} recenter={recenter} inset={{ top: FREE_TOP, bottom: mapBottom }} className="!absolute inset-0"
        onPin={id => setSel(x => (x === id ? null : id))} onBackground={() => setSel(null)}
        onOpenPlace={id => openPlace(id)} onGoThere={id => nav(`/go/${id}`)} />

      <div className="absolute left-0 right-0 top-0 z-30 bg-bg border-b border-hair" style={{ height: HEADER }}>
        <div className="absolute left-3 right-3 top-3 h-11 flex items-center justify-between">
          <button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 min-w-0 flex items-center gap-1.5 px-2 text-ui font-bold">
            <Icon.Pin size={20} /><span className="truncate">{s.hood} · {radiusText(radius)}</span><Icon.ChevronDown size={16} className="shrink-0" />
          </button>
          <button type="button" aria-label="Show my location" onClick={() => { setSel(null); setRecenter(n => n + 1) }} className="w-11 h-11 grid place-items-center shrink-0"><Icon.Locate size={22} /></button>
        </div>
        <label className="absolute left-5 right-5 top-[62px] h-12 rounded-md bg-raised border border-line flex items-center gap-2.5 pl-3.5 pr-1 focus-within:border-soft">
          <Icon.Search size={20} className="text-soft shrink-0" />
          <input value={q} onChange={e => onQ(e.target.value)} placeholder="Search places or food" aria-label="Search places or food" enterKeyHint="search" className="flex-1 min-w-0 bg-transparent outline-none text-ui font-medium" />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-11 h-11 grid place-items-center text-soft shrink-0"><Icon.Close size={18} /></button>}
        </label>
      </div>

      <div className="absolute left-0 right-0 z-20 flex gap-2 px-5 overflow-x-auto hide-scroll pointer-events-none" style={{ top: HEADER + 12 }} role="group" aria-label="Filters">
        {chips.map(([id, label, icon]) => <Chip key={id} on={filter.includes(id)} icon={icon} onClick={() => flip(id)} className="pointer-events-auto">{label}</Chip>)}
      </div>

      <div ref={sheet} className="absolute left-0 right-0 bottom-0 z-20 rounded-t-xl bg-surface will-change-transform" data-snap={snap} data-testid="map-sheet"
        style={{ height: full, transform: `translate3d(0,${yOf(snap)}px,0)`, transition: TRANS }}>
        <div onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onClickCapture={e => { if (swallow.current) { e.stopPropagation(); e.preventDefault() } }} style={{ touchAction: 'none' }}>
          <div className="h-[14px] relative">
            <button type="button" aria-label={snap === 'full' ? 'Show less' : 'Show more places'} onClick={() => go(snap === 'full' ? 'low' : snap === 'low' ? 'peek' : 'full')} className="absolute left-1/2 -translate-x-1/2 top-0 w-24 h-11 z-10 grid place-items-start justify-items-center pt-2"><span className="block w-9 h-1 rounded-full bg-line" /></button>
          </div>
          <div className="flex items-center justify-between pl-5 pr-3 h-11 mt-1">
            <h2 className="text-t4 font-bold" style={{ fontStretch: '112%' }}>{title}</h2>
            {rows.length > 0 && <button type="button" onClick={() => go(snap === 'full' ? 'low' : 'full')} className="h-11 px-2 text-[14px] font-semibold text-soft">{snap === 'full' ? 'Map' : 'See all'}</button>}
          </div>
        </div>
        {snap === 'peek' || snap === 'low' ? (
          rows.length === 0 ? empty :
          <div ref={cards} className="flex gap-3 px-5 pt-1 pb-3 overflow-x-auto hide-scroll" data-testid="near-cards">
            {rows.map(({ place: p, visited }) => (
              <button type="button" key={p.id} data-card={p.id} onClick={() => openPlace(p.id, { from: null })}
                className={`shrink-0 w-[156px] rounded-lg bg-bg p-1.5 text-left ${p.id === selId ? 'outline outline-[1.5px] outline-gold' : ''}`}>
                <span className={`relative block w-full ${compact ? 'h-[72px]' : 'h-[100px]'} rounded-[10px] overflow-hidden`}><img src={placePhoto(p.id, true)} alt="" className="w-full h-full object-cover" /><StatusTag visited={visited} size="sm" className="absolute left-2 top-2" /></span>
                <span className="block px-1 pt-2.5 pb-2">
                  <span className="block text-[14px] leading-[18px] font-extrabold truncate" style={{ fontStretch: '112%' }}>{p.name}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-mini leading-4 text-faint min-w-0"><span className="truncate shrink">{p.cuisine} · {MILES[p.id]} mi</span><span aria-hidden>·</span><OpenStatus placeId={p.id} short className="shrink-0" /></span>
                </span>
              </button>))}
          </div>
        ) : (
          <div className="overflow-y-auto hide-scroll overscroll-contain" style={{ height: full - 62, paddingBottom: full - vis[snap] + 16 }} data-testid="sheet-list">
            <PlaceList rows={rows} empty={empty} />
          </div>
        )}
      </div>
    </div>)
}
