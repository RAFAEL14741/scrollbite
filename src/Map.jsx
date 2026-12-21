// Map.jsx — <PlaceMap> (every map goes through it, with an honest message when tiles cannot load) and the Map screen.
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { findNear, legOf, miles } from './places'
import { visible, covers, byPlace } from './feed'
import { useNear } from './near'
import { reduced } from './fx'
import { Icon, BackBtn, Button, Bone, PlaceArt, OsmCredit } from './ui'
function NoMap({ onFail }) { useEffect(() => { onFail?.() }, []); return null } // eslint-disable-line react-hooks/exhaustive-deps
const load = () => lazy(() => import('./LiveMap').catch(() => ({ default: NoMap })))
let LiveMap = load()
const canMap = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } }

export function PlaceMap({ className = '', ...p }) {
  const [bad, setBad] = useState(() => !canMap()), [n, setN] = useState(0)
  return (
    <div className={`relative overflow-hidden bg-[#141312] ${className}`} data-testid="map">
      {bad ? <div className="absolute inset-0 grid place-items-center text-center px-8" data-testid="map-off"><div><Icon.Map size={28} className="mx-auto text-muted" /><p className="mt-2 text-cap text-soft">The map could not load.</p><Button size="md" variant="outline" className="mt-3" onClick={() => { LiveMap = load(); setBad(false); setN(x => x + 1) }}>Try again</Button></div></div>
        : <Suspense fallback={<Bone className="absolute inset-0 !rounded-none" />}><LiveMap key={n} {...p} onFail={() => setBad(true)} /></Suspense>}
    </div>)
}

export default function MapScreen({ active }) {
  const { feed, blocks, spot, now, go, openPlace, gps, findMe, oops, touch } = useApp()
  const [sel, setSel] = useState(null), [moved, setMoved] = useState(null), [from, setFrom] = useState(null), [fit, setFit] = useState(0), [busy, setBusy] = useState(false)
  const near = useNear(1000, active), cards = useRef(null), clips = useMemo(() => visible(feed, blocks), [feed, blocks]), cov = useMemo(() => covers(clips), [clips])
  const center = from || spot
  const rows = useMemo(() => {
    const m = new Map(byPlace(clips).map(r => [r.place.key, r.place])), list = [...m.values()]
    const more = (from ? [...new Map(from.list.map(p => [p.key, p])).values()] : near.rows.map(r => r.place)).filter(p => !m.has(p.key)).slice(0, 60)
    return [...list, ...more].sort((a, b) => miles(center, a) - miles(center, b))
  }, [clips, near.rows.length, from]) // eslint-disable-line react-hooks/exhaustive-deps
  const pins = rows.map(p => ({ place: p, cover: cov[p.id] }))
  useEffect(() => { const el = cards.current?.querySelector(`[data-card="${sel}"]`); if (el) cards.current.scrollTo({ left: el.offsetLeft - 20, behavior: reduced() ? 'auto' : 'smooth' }) }, [sel])
  const here = async () => { try { if (!gps) await findMe(); setFrom(null); setMoved(null); setSel(null); setFit(f => f + 1) } catch (e) { oops(e, e.message) } }
  const search = async () => { setBusy(true); try { const list = await findNear(moved, 1000); touch(); setFrom({ ...moved, list }); setMoved(null) } catch (e) { oops(e, 'The map service did not answer. Try again.') } finally { setBusy(false) } }
  return (
    <div className="relative h-full" data-testid="map-screen">
      <PlaceMap className="!absolute inset-0" user={spot} pins={pins} selected={sel} onPin={setSel} onMoved={setMoved} fitKey={`${fit}-${spot.lat},${spot.lng}`} pad={{ top: 84, bottom: 178 }} />
      <div className="absolute inset-x-3 top-[calc(env(safe-area-inset-top)+8px)] z-10 flex items-center justify-between pointer-events-none [&>*]:pointer-events-auto">
        <span className="rounded-full bg-bg/90"><BackBtn onClick={() => go('discover')} label="Back to Discover" /></span>
        {(moved || busy) && <button type="button" onClick={search} disabled={busy} className="h-11 px-5 rounded-full bg-cream text-bg text-[14px] font-extrabold dropin">{busy ? 'Looking' : 'Search here'}</button>}
        <button type="button" aria-label="Go to where I am" onClick={here} className="w-11 h-11 rounded-full bg-bg/90 grid place-items-center"><Icon.Locate size={21} /></button>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 pb-3 pointer-events-none">
        <div ref={cards} className="flex gap-3 px-5 overflow-x-auto hide-scroll pointer-events-auto" data-testid="map-cards">{rows.slice(0, 40).map(p => { const leg = legOf(p, spot, now); return (
          <button type="button" key={p.key} data-card={p.key} onClick={() => openPlace(p)} className={`shrink-0 w-[250px] h-[76px] rounded-lg bg-bg p-2 pr-3 flex items-center gap-3 text-left shadow-lift border-[1.5px] ${p.key === sel ? 'border-gold' : 'border-hair'}`}>
            <PlaceArt place={p} cover={cov[p.id]} className="w-[58px] h-[58px] rounded-[10px]" /><span className="min-w-0"><span className="block text-[14px] leading-[18px] font-extrabold semiwide truncate">{p.name}</span><span className="block mt-0.5 text-mini text-muted truncate">{p.cuisine} · {leg.real ? leg.text : leg.dist}</span></span>
          </button>) })}</div>
        <OsmCredit className="mx-5 mt-2 !text-soft [text-shadow:0_1px_3px_#000] pointer-events-auto" />
      </div>
    </div>)
}
