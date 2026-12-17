// MapScreen.jsx — the Map tab (owner: map builder), the C-Map screen.
// A full-bleed drawn street map with pins, a header (area picker + search), filter chips floating on the map, and a
// "Near you" sheet that drags between peek / half / full. Search and the chips really filter the pins AND the list.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { nearby, MILES, homeOf } from './api'
import { placePhoto } from './photos'
import ShopMap from './ShopMap'
import { PlaceList } from './Discover'
import { radiusText } from './MapSheets'
import { Icon, Chip, StatusTag, OpenStatus } from './ui'
import { useLayout, layoutNow } from './layout'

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
  const [q, setQ] = useState(''), [filter, setFilter] = useState([]), [snap, setSnap] = useState(() => (typeof window !== 'undefined' && layoutNow() === 'land' ? 'low' : 'peek')), [sel, setSel] = useState(null), [recenter, setRecenter] = useState(0)
  const box = useRef(null), sheet = useRef(null), cards = useRef(null), drag = useRef(null), swallow = useRef(false)
  const [H, setH] = useState(() => (typeof window === 'undefined' ? 700 : window.innerHeight - 106))
  useLayoutEffect(() => {
    const el = box.current; if (!el) return
    const m = () => setH(el.clientHeight || 700)
    m(); const ro = new ResizeObserver(m); ro.observe(el); return () => ro.disconnect()
  }, [])

  const radius = s.radius
  const rows = nearby({ filter, query: q, checkins: s.checkins, friends: s.friends, now, radius })
  const selId = rows.some(r => r.place.id === sel) ? sel : null
  const flip = f => setFilter(x => x.includes(f) ? x.filter(y => y !== f) : [...x, f])
  const filtered = !!q.trim() || filter.length > 0
  const clear = () => { setQ(''); setFilter([]) }

  // sheet geometry: the sheet is one tall box moved with translateY; "visible" = how many px show above the tab bar
  const full = Math.max(260, H - FREE_TOP)
  const compact = H < 600, peekV = compact ? 150 : 248 // short phones get one-line cards so the map keeps its room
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

  const wide = useLayout() === 'wide'
  const chips = [['new', 'New to you', <Chip.Box key="b" />], ['friends', 'Friends went', <Icon.Friends key="f" size={16} />], ['open', 'Open now', <Chip.Dot key="d" />]]
  const title = q.trim() ? 'Results' : filter.length ? 'Matching places' : 'Near you'
  const empty = <Empty filtered={filtered} onClear={clear} onWider={() => setSheet({ type: 'area' })} radius={radius} />
  if (wide) return (
    <div className="h-full flex bg-bg" data-testid="map-screen">
      <section aria-label="Places near you" className="w-[328px] min-[1024px]:w-[380px] shrink-0 h-full flex flex-col bg-bg border-r border-hair">
        <div className="px-5 pt-5 shrink-0">
          <button type="button" onClick={() => setSheet({ type: 'area' })} className="h-11 -ml-2 max-w-full flex items-center gap-1.5 px-2 rounded-md text-ui font-bold hover:bg-surface">
            <Icon.Pin size={20} /><span className="truncate">{s.hood} · {radiusText(radius)}</span><Icon.ChevronDown size={16} className="shrink-0" />
          </button>
          <label className="mt-2 h-12 rounded-md bg-raised border border-line flex items-center gap-2.5 pl-3.5 pr-1 focus-within:border-gold hover:border-soft">
            <Icon.Search size={20} className="text-soft shrink-0" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search places or food" aria-label="Search places or food" enterKeyHint="search" className="flex-1 min-w-0 bg-transparent outline-none text-ui font-medium" />
            {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-11 h-11 grid place-items-center text-soft shrink-0"><Icon.Close size={18} /></button>}
          </label>
          <div className="mt-3 flex gap-1.5 flex-wrap" role="group" aria-label="Filters">
            {chips.map(([id, label, icon]) => <Chip key={id} on={filter.includes(id)} icon={icon} className="!px-2.5 !gap-1.5 max-[1023px]:[&>:first-child]:hidden" onClick={() => flip(id)}>{label}</Chip>)}
          </div>
          <h2 className="mt-4 h-11 flex items-center text-t4 font-bold" style={{ fontStretch: '112%' }}>{title}</h2>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto hide-scroll overscroll-contain border-t border-hair" data-testid="sheet-list">
          <PlaceList rows={rows} empty={empty} activeId={selId} />
        </div>
      </section>
      <div className="relative flex-1 min-w-0">
        <ShopMap user={homeOf(s.hood)} pins={rows} selected={selId} recenter={recenter} inset={{ top: 24, bottom: 24 }} className="!absolute inset-0"
          onPin={id => setSel(x => (x === id ? null : id))} onBackground={() => setSel(null)}
          onOpenPlace={id => openPlace(id)} onGoThere={id => nav(`/go/${id}`)} />
        <button type="button" aria-label="Show my location" onClick={() => { setSel(null); setRecenter(n => n + 1) }} className="absolute right-4 top-4 z-30 w-11 h-11 rounded-md bg-bg border border-line grid place-items-center hover:bg-surface"><Icon.Locate size={22} /></button>
      </div>
    </div>)
  return (
    <div ref={box} className="relative overflow-hidden bg-bg" style={{ height: 'calc(100dvh - var(--navfull))' }} data-testid="map-screen">
      <ShopMap user={homeOf(s.hood)} pins={rows} selected={selId} recenter={recenter} inset={{ top: FREE_TOP, bottom: mapBottom }} className="!absolute inset-0"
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
            {rows.map(({ place: p, visited }) => compact ? (
              <button type="button" key={p.id} data-card={p.id} onClick={() => openPlace(p.id, { from: null })}
                className={`shrink-0 w-[252px] h-[72px] rounded-lg bg-bg p-1.5 pr-3 flex items-center gap-3 text-left ${p.id === selId ? 'outline outline-[1.5px] outline-gold' : ''}`}>
                <img src={placePhoto(p.id, true)} alt="" className="w-[60px] h-[60px] rounded-[10px] object-cover shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] leading-[18px] font-extrabold truncate" style={{ fontStretch: '112%' }}>{p.name}</span>
                  <span className="mt-1 flex items-center gap-1 text-mini leading-4 text-faint min-w-0"><span className="truncate shrink">{p.cuisine} · {MILES[p.id]} mi</span><span aria-hidden>·</span><OpenStatus placeId={p.id} short className="shrink-0" /></span>
                </span>
              </button>) : (
              <button type="button" key={p.id} data-card={p.id} onClick={() => openPlace(p.id, { from: null })}
                className={`shrink-0 w-[200px] rounded-lg bg-bg p-1.5 text-left ${p.id === selId ? 'outline outline-[1.5px] outline-gold' : ''}`}>
                <span className={`relative block w-full h-[100px] rounded-[10px] overflow-hidden`}><img src={placePhoto(p.id, true)} alt="" className="w-full h-full object-cover" /><StatusTag visited={visited} size="sm" className="absolute left-2 top-2" /></span>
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
