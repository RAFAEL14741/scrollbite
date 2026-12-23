// Map.jsx — <PlaceMap> (every map goes through it, with an honest message when tiles cannot load) and the Map screen.
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { findNear, legOf, miles } from './places'
import { visible, covers, byPlace } from './feed'
import { mapFrom, useNear } from './near'
import { reduced, settled } from './fx'
import { openState, openKind } from './hours'
import { cutOf } from './cuts'
import { Icon, IconButton, Button, Bone, MinDisc, OsmCredit, Food, TopBar, toneOfFood } from './ui'
import './map.css'
import { previous } from './router'
function NoMap({ onFail }) { useEffect(() => { onFail?.() }, []); return null } // eslint-disable-line react-hooks/exhaustive-deps
const load = () => { let p; const get = () => (p ||= import('./LiveMap').catch(() => ({ default: NoMap }))), C = lazy(get); C.get = get; return C }
let LiveMap = load()
// Asked once: it makes a real drawing context, which costs time, and an iPhone only has room for a few.
let can = null
const canMap = () => { if (can === null) try { const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'); can = !!gl; gl?.getExtension('WEBGL_lose_context')?.loseContext() } catch { can = false } return can }

export function PlaceMap({ className = '', ...p }) {
  const [bad, setBad] = useState(() => can === false), [n, setN] = useState(0), [still, setStill] = useState(false)
  useEffect(() => { let on = true; if (!bad) LiveMap.get(); settled().then(() => { if (!on) return; if (!canMap()) setBad(true); setStill(true) }); return () => { on = false } }, []) // eslint-disable-line react-hooks/exhaustive-deps -- drawing a map takes a moment: never while the page slides in
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`} data-testid="map">
      {bad ? <div className="absolute inset-0 map-off" data-testid="map-off"><div role="status" className="absolute inset-x-6 top-[calc(env(safe-area-inset-top)+84px)] flex items-center gap-3"><Food id="tomato" px={64} className="shrink-0" /><div><p className="text-ui font-bold">{navigator.onLine === false ? 'No connection, so no map.' : 'The map did not load.'}</p>{canMap() && <Button size="md" variant="text" onClick={() => { LiveMap = load(); setBad(false); setN(x => x + 1) }}>Try again</Button>}</div></div></div>
        : !still ? <Bone className="absolute inset-0 !rounded-none" /> : <Suspense fallback={<Bone className="absolute inset-0 !rounded-none" />}><LiveMap key={n} {...p} onFail={() => setBad(true)} /></Suspense>}
    </div>)
}

/** One place in the row under the map: its food breaking out of its colour, when it closes, and how long to get there. */
const Card = memo(function Card({ p, cover, leg, st, on, onOpen, onGo }) {
  const c = cutOf(p), dim = st.known && !st.open
  return (
    <div data-card={p.key} data-on={on || undefined} className="map-card" style={toneOfFood(c.id)}>
      <button type="button" onClick={() => onOpen(p)} className="flex-1 min-w-0 h-full flex items-center text-left" aria-label={`Open ${p.name}`}>
        <span aria-hidden className="map-art" data-dim={dim || undefined}>{cover ? <img className="map-photo" src={cover} alt="" loading="lazy" decoding="async" /> : <Food id={c.id} px={98} />}</span>
        <span className="min-w-0 flex-1 pl-3.5"><span className="block display name text-[21px] leading-[23px] line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className={`block mt-1 text-cap font-semibold truncate ${st.open ? 'text-neon' : 'text-muted'}`}>{st.known ? st.label : st.holiday && p.hours ? 'Holiday, call first' : (p.cuisine || '').split(',')[0] || 'Hours not listed'}</span></span></button>
      <MinDisc className="mx-3" mins={leg.real ? leg.mins : undefined} off={!leg.ok} onClick={() => onGo(p)} aria-label={`Go there: ${p.name}${leg.real ? `, ${leg.text}` : ''}`} /></div>)
})
export default function MapScreen({ active }) {
  const { feed, blocks, spot, now, go, back, nav, openPlace, gpsState, findMe, say, oops, touch, setSheet, phone, trip } = useApp()
  const [sel, setSel] = useState(null), [moved, setMoved] = useState(null), [from, setFrom] = useState(null), [fit, setFit] = useState(0), [busy, setBusy] = useState(false)
  const near = useNear(2600, active, 3), cards = useRef(null), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const center = from || spot, at = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`, nowRef = useRef(now); nowRef.current = now
  // Nearest first, but a place that is shut never stands before one that is open.
  const rows = useMemo(() => {
    const m = new Map(byPlace(clips).map(r => [r.place.key, r.place])), list = [...m.values()]
    const more = (from ? [...new Map(from.list.map(p => [p.key, p])).values()] : near.rows.map(r => r.place)).filter(p => !m.has(p.key)).slice(0, 60)
    return [...list, ...more].filter(p => !p.gone).map(p => ({ p, mi: miles(center, p), kind: openKind(p, nowRef.current) })).sort((a, b) => (a.kind === 'closed') - (b.kind === 'closed') || a.mi - b.mi)
  }, [clips, near.rows, from, at, Math.floor(now.mins / 15)]) // eslint-disable-line react-hooks/exhaustive-deps
  // The nearest 24 show their food, the rest is a dot in its colour: a wall of pictures says nothing.
  const pins = useMemo(() => rows.map((r, i) => ({ place: r.p, cover: cov[r.p.id], cut: i < 24, state: r.kind })), [rows, cov]), list = rows.slice(0, 40)
  // The row and the map follow each other. byHand = the row is moving because a pin was tapped: then it must not pick one itself.
  const byHand = useRef(0), t = useRef(0)
  const last = useRef(null), picked = useRef(0); last.current = { sel, rows }
  const pick = useCallback(k => {
    if (k && k === last.current.sel) { const r = last.current.rows.find(r => r.p.key === k); if (r && Date.now() - picked.current > 350) openPlace(r.p); return } // the pin that is chosen already: its place opens, a tap never does nothing
    picked.current = Date.now(); byHand.current = picked.current + 700; setSel(k); const el = k && cards.current?.querySelector(`[data-card="${k}"]`); if (el) cards.current.scrollTo({ left: el.offsetLeft - (cards.current.clientWidth - el.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const swipe = () => { clearTimeout(t.current); t.current = setTimeout(() => { const box = cards.current; if (!box || Date.now() < byHand.current) return; const mid = box.scrollLeft + box.clientWidth / 2, el = [...box.children].reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a)); if (el?.dataset.card) setSel(el.dataset.card) }, 90) }
  useEffect(() => () => clearTimeout(t.current), [])
  useEffect(() => (active ? () => { mapFrom.tab = 'watch' } : undefined), [active])
  const home = () => { setFrom(null); setMoved(null); setSel(null); setFit(f => f + 1); cards.current?.scrollTo({ left: 0 }) }
  const here = async () => { setBusy('me'); try { await findMe({ fresh: true }); home() } catch (e) { if (e.code === 'denied') say('Location is off for ScrollBite.', () => setSheet({ type: 'area' }), 'Pick an area'); else oops(e, e.message) } finally { setBusy(false) } }
  const search = async () => { setBusy('search'); try { const l = await findNear(moved, moved.zoom < 13.5 ? 2600 : 1000); touch(); setFrom({ ...moved, list: l }); setMoved(null); setSel(null); cards.current?.scrollTo({ left: 0 }) } catch (e) { oops(e, 'The map service did not answer. Try again.') } finally { setBusy(false) } }
  const none = !list.length && (from || near.state === 'ok'), open = useCallback(p => openPlace(p), []), walk = useCallback(p => nav(`/go/${p.key}`), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative h-full" data-testid="map-screen">
      <h1 className="sr-only">Map</h1>
      <PlaceMap className="!absolute inset-0 [&_.maplibregl-ctrl-attrib]:!hidden" user={spot} pins={pins} selected={sel} onPin={pick} onMoved={setMoved} fitKey={`${fit}-${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`} pad={innerHeight < 500 ? { top: 60, bottom: 130 } : innerHeight < 640 ? { top: 70, bottom: 190 } : { top: 100, bottom: 230 }} />
      <TopBar float light onBack={() => (previous() === '/try' ? back() : go(mapFrom.tab))} className="map-top" right={<IconButton float label="Go to where I am" onClick={here} aria-busy={busy === 'me' || undefined}>{busy === 'me' ? <span className="spin w-5 h-5 rounded-full border-[3px] border-hair border-t-ink" /> : <Icon.Locate size={23} />}</IconButton>} />
      <div className="absolute z-20 inset-x-16 top-[calc(env(safe-area-inset-top)+8px)] flex justify-center pointer-events-none" aria-live="polite">
        {moved || busy === 'search' ? <button type="button" onClick={search} disabled={busy === 'search'} className="map-pill dropin">{busy === 'search' ? 'Looking' : 'Search here'}</button>
          : !spot.real && gpsState !== 'busy' && <button type="button" onClick={() => setSheet({ type: 'area' })} className="map-pill" data-quiet aria-label={`Showing ${spot.label}, change`}>{spot.label}<Icon.ChevronDown size={16} /></button>}</div>
      <div className="absolute inset-x-0 bottom-[calc(28px+var(--under))] land:bottom-3 z-10 pointer-events-none">
        <OsmCredit className="osm-strip w-max max-w-[calc(100%-40px)] ml-5 mb-1 px-2.5 rounded-sm !text-soft [&_a]:!min-h-[30px] [&_a]:relative [&_a]:after:absolute [&_a]:after:-inset-y-2 [&_a]:after:inset-x-0 pointer-events-auto" />
        {none || (near.state === 'error' && !list.length) ? <div className="mx-5 mb-1 rounded-card bg-white shadow-float px-5 py-4 flex items-center gap-4 pointer-events-auto" role="status" data-testid="map-none"><Food id="fries" px={64} className="shrink-0" /><div><p className="text-ui font-bold">{near.state === 'error' && !from ? 'The places did not load.' : 'Nothing to eat in this corner that we know of.'}</p><Button variant="text" onClick={near.state === 'error' && !from ? near.retry : home}>{near.state === 'error' && !from ? 'Try again' : `Back to ${spot.real ? 'me' : phone.area}`}</Button></div></div>
          : <div ref={cards} onScroll={swipe} className="map-cards hide-scroll" data-testid="map-cards" role="group" aria-label="Places on the map">{list.map(({ p }) => <Card key={p.key} p={p} cover={cov[p.id]} leg={legOf(p, spot, now)} st={openState(p, now)} on={p.key === (sel || trip?.place.key)} onOpen={open} onGo={walk} />)}</div>}
      </div>
    </div>)
}
