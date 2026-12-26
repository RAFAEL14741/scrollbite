// Map.jsx — <PlaceMap> (every map goes through it, with an honest message when tiles cannot load) and the Map screen.
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { areaSpot, findNear, legOf, miles, outOfTown, PLACES, quick } from './places'
import { visible, covers, byPlace } from './feed'
import { mapFrom, useNear } from './near'
import { useAge } from './quiet/state'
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
  const [bad, setBad] = useState(() => can === false), [n, setN] = useState(0), [still, setStill] = useState(false), again = () => { LiveMap = load(); setBad(false); setN(x => x + 1) }
  useEffect(() => { let on = true; if (!bad) LiveMap.get(); settled().then(() => { if (!on) return; if (!canMap()) setBad(true); setStill(true) }); return () => { on = false } }, []) // eslint-disable-line react-hooks/exhaustive-deps -- drawing a map takes a moment: never while the page slides in
  useEffect(() => { if (!bad || !canMap()) return undefined; addEventListener('online', again, { once: true }); return () => removeEventListener('online', again) }, [bad]) // eslint-disable-line react-hooks/exhaustive-deps -- the signal is back: try by itself
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`} data-testid="map">
      {bad ? <div className="absolute inset-0 map-off" data-testid="map-off"><div role="status" className="absolute inset-x-6 top-[calc(env(safe-area-inset-top)+84px)] flex items-center gap-3"><Food id="tomato" px={64} className="shrink-0" /><div><p className="text-ui font-bold">{navigator.onLine === false ? 'No connection, so no map.' : 'The map did not load.'}</p>{canMap() && <Button size="md" variant="text" onClick={again}>Try again</Button>}</div></div></div>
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
  const { feed, blocks, spot, now, go, back, nav, openPlace, gpsState, findMe, say, oops, touch, setSheet, phone, trip } = useApp(), { minor } = useAge()
  const [sel, setSel] = useState(null), [moved, setMoved] = useState(null), [from, setFrom] = useState(null), [fit, setFit] = useState(0), [busy, setBusy] = useState(false), [asked, setAsked] = useState(null) // asked = the spot a search is running for
  const near = useNear(2600, active, 3), cards = useRef(null), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const center = from || spot, at = `${center.lat.toFixed(4)},${center.lng.toFixed(4)}`, nowRef = useRef(now); nowRef.current = now
  // Nearest first, but a place that is shut never stands before one that is open.
  const rows = useMemo(() => {
    const may = p => !p.gone && !(minor && p.kind === 'bars') // a bar is not for somebody under 18
    const m = new Map(byPlace(clips).filter(r => !from || miles(from, r.place) * 1609.34 <= from.meters).map(r => [r.place.key, r.place])), list = [...m.values()].filter(may)
    const more = (from ? [...new Map(from.list.map(p => [p.key, PLACES.get(p.key) || p])).values()] : near.rows.map(r => r.place)).filter(p => !m.has(p.key) && may(p)).slice(0, 60)
    return [...list, ...more].map(p => ({ p, mi: miles(center, p), kind: openKind(p, nowRef.current) })).sort((a, b) => (a.kind === 'closed') - (b.kind === 'closed') || a.mi - b.mi)
  }, [clips, near.rows, from, at, minor, Math.floor(now.mins / 15)]) // eslint-disable-line react-hooks/exhaustive-deps
  // The nearest 24 show their food, the rest is a dot in its colour: a wall of pictures says nothing.
  const pins = useMemo(() => rows.map((r, i) => ({ place: r.p, cover: cov[r.p.id], cut: i < 24, state: r.kind })), [rows, cov]), top = rows.slice(0, 40), far = rows.find(r => r.p.key === sel), list = far && !top.includes(far) ? [...top, far] : top // a far dot you tapped gets its card too
  // The row and the map follow each other. byHand = the row is moving because a pin was tapped: then it must not pick one itself.
  const byHand = useRef(0), t = useRef(0)
  const last = useRef(null), picked = useRef(0), tapped = useRef(null); last.current = { sel, rows }
  const pick = useCallback(k => {
    if (k && k === last.current.sel) { const r = last.current.rows.find(r => r.p.key === k); if (r && Date.now() - picked.current > 350) openPlace(r.p); return } // the pin that is chosen already: its place opens, a tap never does nothing
    picked.current = Date.now(); byHand.current = picked.current + 700; tapped.current = k; setSel(k) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const box = cards.current, el = sel && tapped.current === sel && box?.querySelector(`[data-card="${sel}"]`); tapped.current = null; if (el) { byHand.current = Date.now() + 700; box.scrollTo({ left: el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2, behavior: reduced() ? 'auto' : 'smooth' }) } }, [sel]) // once its card is there
  const swipe = () => { clearTimeout(t.current); t.current = setTimeout(() => { const box = cards.current; if (!box || Date.now() < byHand.current) return; const mid = box.scrollLeft + box.clientWidth / 2, el = [...box.children].reduce((a, b) => (Math.abs(b.offsetLeft + b.offsetWidth / 2 - mid) < Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid) ? b : a)); if (el?.dataset.card) setSel(el.dataset.card) }, 90) }
  useEffect(() => () => clearTimeout(t.current), [])
  useEffect(() => (active ? () => { mapFrom.tab = 'watch' } : undefined), [active])
  const toStart = () => { clearTimeout(t.current); byHand.current = Date.now() + 700; cards.current?.scrollTo({ left: 0 }) }
  const ask = useRef(0) // goes up with every search and every way out of one: a late answer to an older one is dropped
  const held = useRef(false), moving = useRef(false), wait = useRef(false) // held = a finger has moved the map, also before it comes to rest. wait = Search here was tapped while the map still glides
  const home = () => { held.current = wait.current = false; ++ask.current; setAsked(null); setFrom(null); setMoved(null); setSel(null); setFit(f => f + 1); toStart() }
  // Another area, or your own position for the first time: start there. Not on every step you walk, that would wipe a search.
  const start = spot.real ? 'me' : spot.label, began = useRef(start)
  useEffect(() => { if (began.current !== start) { began.current = start; home() } }, [start]) // eslint-disable-line react-hooks/exhaustive-deps
  // While you look somewhere else a new position does not pull the map back. Once the places of a new position land, the map is fitted to them, one time.
  const pos = `${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`, away = !!(from || moved || sel || held.current), spotKey = useRef(pos), fitted = useRef(''); if (!away) spotKey.current = pos
  useEffect(() => { if (near.at !== pos || fitted.current === pos || away) return; fitted.current = pos; setFit(f => f + 1) }, [near.at]) // eslint-disable-line react-hooks/exhaustive-deps
  const here = async () => { setBusy(true); try { const g = await findMe({ fresh: true }); home(); if (outOfTown(g)) say(`You are far from Philly. Showing ${areaSpot(phone.area).label}.`) } catch (e) { if (e.code === 'denied') say('Location is off for ScrollBite.', () => setSheet({ type: 'area' }), 'Pick an area'); else oops(e, e.message) } finally { setBusy(false) } }
  const search = async spot_ => {
    const n = ++ask.current, meters = spot_.zoom < 13.5 ? 2600 : 1000; setAsked(spot_)
    try { const l = await quick(findNear(spot_, meters), 12000); if (n !== ask.current) return; touch(); setFrom({ ...spot_, meters, list: l }); setMoved(m => (m === spot_ ? null : m)); setSel(null); toStart() } catch (e) { if (n === ask.current) oops(e, 'The map service did not answer. Try again.') } finally { if (n === ask.current) setAsked(null) }
  }
  // Tapped while the map glides: it says Looking at once and searches where the map comes to rest.
  const tapSearch = () => { if (!moving.current) { search(moved); return } ++ask.current; wait.current = true; setAsked(moved) }
  const onMoved = s => { setMoved(s); if (wait.current) { wait.current = false; search(s) } }
  const onMoving = on => { moving.current = on; if (!on && wait.current) { wait.current = false; setAsked(null) } }
  const clipKeys = useMemo(() => new Set(byPlace(clips).map(r => r.place.key)), [clips]) // a place with a clip is known without the map service: it does not mean the places loaded
  const looking = !!asked && moved === asked, failed = !from && near.state === 'error' && !rows.some(r => !clipKeys.has(r.p.key)), none = !list.length && (from || near.state === 'ok'), open = useCallback(p => openPlace(p), []), walk = useCallback(p => nav(`/go/${p.key}`), []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="relative h-full" data-testid="map-screen">
      <h1 className="sr-only">Map</h1>
      <PlaceMap className="!absolute inset-0 [&_.maplibregl-ctrl-attrib]:!hidden" user={spot} pins={pins} selected={sel} onPin={pick} onMoved={onMoved} onMoving={onMoving} onHold={() => { held.current = true }} fitKey={`${fit}-${spotKey.current}`} pad={innerHeight < 500 ? { top: 60, bottom: 130 } : innerHeight < 640 ? { top: 70, bottom: 190 } : { top: 100, bottom: 230 }} />
      <TopBar float light onBack={() => (previous() === '/try' ? back() : go(mapFrom.tab))} className="map-top" right={<IconButton float label="Go to where I am" onClick={here} aria-busy={busy || undefined}>{busy ? <span className="spin w-5 h-5 rounded-full border-[3px] border-hair border-t-ink" /> : <Icon.Locate size={23} />}</IconButton>} />
      <div className="absolute z-20 inset-x-16 top-[calc(env(safe-area-inset-top)+8px)] flex justify-center pointer-events-none" aria-live="polite">
        {moved ? <button type="button" onClick={tapSearch} disabled={looking} className="map-pill dropin">{looking ? 'Looking' : 'Search here'}</button>
          : !spot.real && gpsState !== 'busy' && <button type="button" onClick={() => setSheet({ type: 'area' })} className="map-pill" data-quiet aria-label={`Showing ${spot.label}, change`}>{spot.label}<Icon.ChevronDown size={16} /></button>}</div>
      <div className="absolute inset-x-0 bottom-[calc(28px+var(--under))] land:bottom-3 z-10 pointer-events-none">
        {failed && list.length > 0 && <div role="status" className="mx-5 mb-2" data-testid="map-retry"><button type="button" onClick={near.retry} className="map-pill !px-5 text-left" data-quiet>The places did not load. Try again</button></div>}
        <OsmCredit className="osm-strip w-max max-w-[calc(100%-40px)] ml-5 mb-1 px-2.5 rounded-sm !text-soft [&_a]:!min-h-[30px] [&_a]:relative [&_a]:after:absolute [&_a]:after:-inset-y-2 [&_a]:after:inset-x-0 pointer-events-auto" />
        {none || (failed && !list.length) ? <div className="mx-5 mb-1 rounded-card bg-white shadow-float px-5 py-4 flex items-center gap-4 pointer-events-auto" role="status" data-testid="map-none"><Food id="fries" px={64} className="shrink-0" /><div><p className="text-ui font-bold">{failed ? 'The places did not load.' : 'Nothing to eat in this corner that we know of.'}</p><Button variant="text" onClick={failed ? near.retry : home}>{failed ? 'Try again' : `Back to ${spot.real ? 'me' : phone.area}`}</Button></div></div>
          : <div ref={cards} onScroll={swipe} className="map-cards hide-scroll" data-testid="map-cards" role="group" aria-label="Places on the map">{list.map(({ p }) => <Card key={p.key} p={p} cover={cov[p.id]} leg={legOf(p, spot, now)} st={openState(p, now)} on={p.key === (sel || trip?.place.key)} onOpen={open} onGo={walk} />)}</div>}
      </div>
    </div>)
}
