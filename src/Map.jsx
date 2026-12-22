// Map.jsx — <PlaceMap> (every map goes through it, with an honest message when tiles cannot load) and the Map screen.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { findNear, legOf, miles } from './places'
import { visible, covers, byPlace } from './feed'
import { useNear } from './near'
import { reduced } from './fx'
import { openState } from './hours'
import { Icon, IconButton, Button, Bone, MinDisc, PlaceArt, OsmCredit, Food } from './ui'
function NoMap({ onFail }) { useEffect(() => { onFail?.() }, []); return null } // eslint-disable-line react-hooks/exhaustive-deps
const load = () => lazy(() => import('./LiveMap').catch(() => ({ default: NoMap })))
let LiveMap = load()
const canMap = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } }

export function PlaceMap({ className = '', ...p }) {
  const [bad, setBad] = useState(() => !canMap()), [n, setN] = useState(0)
  return (
    <div className={`relative overflow-hidden bg-raised ${className}`} data-testid="map">
      {bad ? <div className="absolute inset-0 grid place-items-center text-center px-8" data-testid="map-off"><div><Food id="tomato" px={72} className="mx-auto" /><p className="mt-2 text-ui font-semibold">The map could not load.</p><Button size="md" variant="outline" className="mt-3" onClick={() => { LiveMap = load(); setBad(false); setN(x => x + 1) }}>Try again</Button></div></div>
        : <Suspense fallback={<Bone className="absolute inset-0 !rounded-none" />}><LiveMap key={n} {...p} onFail={() => setBad(true)} /></Suspense>}
    </div>)
}

export default function MapScreen({ active }) {
  const { feed, blocks, spot, now, go, nav, openPlace, gps, findMe, oops, touch } = useApp()
  const [sel, setSel] = useState(null), [moved, setMoved] = useState(null), [from, setFrom] = useState(null), [fit, setFit] = useState(0), [busy, setBusy] = useState(false)
  const near = useNear(1000, active), cards = useRef(null), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const center = from || spot
  const rows = useMemo(() => {
    const m = new Map(byPlace(clips).map(r => [r.place.key, r.place])), list = [...m.values()]
    const more = (from ? [...new Map(from.list.map(p => [p.key, p])).values()] : near.rows.map(r => r.place)).filter(p => !m.has(p.key)).slice(0, 60)
    return [...list, ...more].sort((a, b) => miles(center, a) - miles(center, b))
  }, [clips, near.rows.length, from]) // eslint-disable-line react-hooks/exhaustive-deps
  // The nearest 24 show their food, the rest is a dot in its colour: a wall of pictures says nothing.
  const pins = rows.map((p, i) => ({ place: p, cover: cov[p.id], cut: i < 24 }))
  useEffect(() => { const el = cards.current?.querySelector(`[data-card="${sel}"]`); if (el) cards.current.scrollTo({ left: el.offsetLeft - 20, behavior: reduced() ? 'auto' : 'smooth' }) }, [sel])
  const here = async () => { try { if (!gps) await findMe(); setFrom(null); setMoved(null); setSel(null); setFit(f => f + 1) } catch (e) { oops(e, e.message) } }
  const search = async () => { setBusy(true); try { const list = await findNear(moved, 1000); touch(); setFrom({ ...moved, list }); setMoved(null) } catch (e) { oops(e, 'The map service did not answer. Try again.') } finally { setBusy(false) } }
  return (
    <div className="relative h-full" data-testid="map-screen">
      <h1 className="sr-only">Map</h1>
      <PlaceMap className="!absolute inset-0 [&_.maplibregl-ctrl-attrib]:!hidden" user={spot} pins={pins} selected={sel} onPin={setSel} onMoved={setMoved} fitKey={`${fit}-${spot.lat},${spot.lng}`} pad={{ top: 90, bottom: 220 }} />
      <div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+14px)] z-10 flex items-center justify-between pointer-events-none [&>*]:pointer-events-auto">
        <IconButton float label="Back to Discover" onClick={() => go('discover')} data-fx="back"><Icon.Back size={24} /></IconButton>
        {(moved || busy) && <button type="button" onClick={search} disabled={busy} className="h-11 px-5 rounded-[22px] bg-ink text-white text-[14px] font-bold shadow-float dropin">{busy ? 'Looking' : 'Search here'}</button>}
        <IconButton float label="Go to where I am" onClick={here}><Icon.Locate size={23} /></IconButton>
      </div>
      <div className="absolute inset-x-0 bottom-[calc(28px+var(--under))] land:bottom-3 z-10 pointer-events-none">
        <OsmCredit className="osm-strip w-max max-w-[calc(100%-40px)] ml-5 mb-1 px-2.5 rounded-sm !text-soft [&_a]:!min-h-[30px] [&_a]:relative [&_a]:after:absolute [&_a]:after:-inset-y-2 [&_a]:after:inset-x-0 pointer-events-auto" />
        <div ref={cards} className="flex gap-3 px-5 pt-2 pb-6 -mb-6 overflow-x-auto hide-scroll snap-x scroll-px-5 pointer-events-auto" data-testid="map-cards">{rows.slice(0, 40).map(p => { const leg = legOf(p, spot, now), st = openState(p, now); return (
          <div key={p.key} data-card={p.key} className={`relative snap-start shrink-0 w-[300px] max-w-[calc(100cqw-40px)] h-24 rounded-card bg-white shadow-float flex items-center pr-3 ${p.key === sel ? 'ring-2 ring-inset ring-ink' : ''}`}>
            <button type="button" onClick={() => openPlace(p)} className="flex-1 min-w-0 h-full pl-3 flex items-center gap-3.5 text-left" aria-label={`Open ${p.name}`}><PlaceArt place={p} cover={cov[p.id]} size={cov[p.id] ? 72 : 60} className={cov[p.id] ? '' : 'mx-1.5'} />
              <span className="min-w-0"><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className="block mt-0.5 text-cap font-semibold text-muted truncate">{st.known ? st.open ? st.label : 'Closed' : (p.cuisine || '').split(',')[0]}</span></span></button>
            <MinDisc className="ml-2" mins={leg.real ? leg.mins : undefined} off={!leg.ok} onClick={() => nav(`/go/${p.key}`)} aria-label={`Go there: ${p.name}`} /></div>) })}</div>
      </div>
    </div>)
}
