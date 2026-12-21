// TripSheets.jsx — sheets for getting somewhere.
//   setSheet({ type: 'go', placeId })   Map in Watch: a mini map with the route, minutes, Open in Maps, without leaving the feed
//   setSheet({ type: 'walk' })          Walk tonight: 2 or 3 places close together, the walk between them, time and cost
import { useMemo, useState } from 'react'
import { useApp } from './store'
import { byId, MILES, TOP, item, walkMins, driveMins, mapsUrl, milesBetween } from './api'
import { openState, arrival } from './hours'
import ShopMap from './ShopMap'
import { Sheet, Button, Segmented, Icon, OpenStatus, PlaceName, DealLine } from './ui'

// ---------------------------------------------------------------- Go (mini map over the feed)
function GoSheet({ sheet, onClose }) {
  const { spot, nav, visited, startTrip, now } = useApp()
  const p = byId[sheet.placeId]
  const [mode, setMode] = useState('walk'), [live, setLive] = useState({})
  const pins = useMemo(() => [{ place: p, visited: visited(p.id) }], [p]) // eslint-disable-line react-hooks/exhaustive-deps
  const inset = useMemo(() => ({ top: 0, bottom: 0 }), [])
  const w = live.walk?.mins ?? walkMins(MILES[p.id]), d = live.drive?.mins ?? driveMins(MILES[p.id])
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="flex items-center gap-2 text-[14px] text-soft"><OpenStatus placeId={p.id} /><span aria-hidden>·</span><span className="truncate">{p.street}</span></div>
      <div className="mt-3 h-[230px] rounded-lg overflow-hidden border border-line" data-testid="go-mini">
        <ShopMap still user={spot} pins={pins} routeTo={p.id} routeMode={mode} inset={inset} className="h-full"
          onRoute={legs => legs[0]?.live && setLive(o => ({ ...o, [mode]: legs[0] }))} />
      </div>
      <div className="mt-3 flex items-baseline gap-2.5"><span className="display text-t3" aria-live="polite">{mode === 'walk' ? `${w} min walk` : `${d} min drive`}</span><span className="text-[15px] font-semibold text-soft">{live[mode]?.miles ?? MILES[p.id]} mi</span><span className={`ml-auto text-[14px] font-bold ${arrival(p.id, now, mode === 'walk' ? w : d).ok ? 'text-gold' : 'text-soft'}`}>{arrival(p.id, now, mode === 'walk' ? w : d).ok ? arrival(p.id, now, mode === 'walk' ? w : d).text : ''}</span></div>
      <div className="mt-3"><Segmented label="How you get there" value={mode} onChange={setMode} options={[['walk', 'Walk', <Icon.Walk key="w" size={18} />], ['drive', 'Drive', <Icon.Car key="c" size={18} />]]} /></div>
      {!visited(p.id) && <DealLine place={p} className="mt-3" />}
      <div className="mt-4 flex gap-2.5">
        <Button className="flex-1" href={mapsUrl(p, mode)} onClick={() => startTrip(p.id)} icon={<Icon.External size={18} />}>Open in Maps</Button>
        <Button variant="outline" onClick={() => { onClose(); setTimeout(() => nav(`/go/${p.id}`), 60) }}>Full directions</Button>
      </div>
    </Sheet>)
}

// ---------------------------------------------------------------- Walk tonight
// Time at each kind of place, and what a person usually spends there (its most picked dish).
const STAY = { food: 45, cafes: 20, bars: 40 }
const KIND = { food: 'Eat', cafes: 'Coffee or dessert', bars: 'Drinks' }
const hm = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`)

// Greedy plan: start at the k-th nearest open food place, then each next stop is the closest open place of a kind
// you have not had yet (so it is dinner, then coffee or drinks), a new kind of place up to a 30 minute walk away, the same kind only if it is close.
export function planWalk({ from, n = 3, k = 0, now }) {
  const ok = Object.values(byId).filter(p => STAY[p.category] && openState(p.id, now).open)
  const firsts = ok.filter(p => p.category === 'food').sort((a, b) => milesBetween(from, a) - milesBetween(from, b))
  if (!firsts.length) return null
  const stops = [firsts[k % firsts.length]]
  while (stops.length < n) {
    const last = stops[stops.length - 1], had = new Set(stops.map(s => s.category))
    // A different kind of place up to a 30 minute walk away beats the same kind next door (dinner, then drinks).
    const next = ok.filter(p => !stops.includes(p) && milesBetween(last, p) <= (had.has(p.category) ? 0.8 : 1.6))
      .sort((a, b) => (had.has(a.category) - had.has(b.category)) || milesBetween(last, a) - milesBetween(last, b))[0]
    if (!next || (had.has(next.category) && stops.length >= 2)) break
    stops.push(next)
  }
  return stops
}

function WalkSheet({ onClose }) {
  const { spot, now, nav, say } = useApp()
  const [n, setN] = useState(3), [k, setK] = useState(0), [legs, setLegs] = useState(null)
  const stops = useMemo(() => planWalk({ from: spot, n, k, now }), [spot, n, k, now])
  const ids = stops?.map(p => p.id) || []
  const pins = useMemo(() => (stops || []).map(p => ({ place: p, visited: false })), [ids.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const inset = useMemo(() => ({ top: 0, bottom: 0 }), [])
  if (!stops) return <Sheet title="Walk tonight" onClose={onClose}><p className="text-ui text-soft">Nothing near you is open right now. Try again a bit later.</p><Button full className="mt-5" onClick={onClose}>OK</Button></Sheet>
  // Walking minutes between stops: the real street route once it arrives, else the straight-line estimate.
  const legMin = i => legs?.[i - 1]?.mins ?? walkMins(milesBetween(stops[i - 1], stops[i]))
  const walking = stops.slice(1).reduce((a, _, i) => a + legMin(i + 1), 0)
  const total = walking + stops.reduce((a, p) => a + STAY[p.category], 0)
  const cost = stops.reduce((a, p) => a + (item(p.id, TOP[p.id])?.price || 0), 0)
  const text = `Walk tonight: ${stops.map(p => p.name).join(' → ')}. About ${hm(total)}, around $${cost} each.`
  return (
    <Sheet title="Walk tonight" onClose={onClose}>
      <p className="text-ui text-soft">{stops.length < n ? `Only ${stops.length} open spots are close enough tonight.` : `${stops.length} spots close together, open now.`} Walk from one to the next.</p>
      <div className="mt-3"><Segmented label="How many stops" value={n} onChange={v => { setN(v); setLegs(null) }} options={[[2, '2 stops'], [3, '3 stops']]} /></div>
      <div className="mt-3 h-[210px] rounded-lg overflow-hidden border border-line" data-testid="walk-map">
        <ShopMap still user={spot} pins={pins} stops={ids} inset={inset} className="h-full" onRoute={l => l.every(x => x.live) && setLegs(l)} />
      </div>
      <ol className="mt-3" data-testid="walk-stops">
        {stops.map((p, i) => (
          <li key={p.id}>
            {i > 0 && <div className="pl-[13px] py-1 flex items-center gap-2 text-cap text-muted"><span aria-hidden className="w-0.5 h-4 bg-line" /><Icon.Walk size={15} />{legMin(i)} min walk</div>}
            <div className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-gold text-on-gold display text-[15px] grid place-items-center shrink-0">{i + 1}</span>
              <div className="min-w-0 flex-1"><PlaceName place={p} as="div" size="xs" className="truncate" /><div className="text-cap text-soft truncate">{KIND[p.category]} · {item(p.id, TOP[p.id])?.name} ${item(p.id, TOP[p.id])?.price}</div></div>
            </div>
          </li>))}
      </ol>
      <div className="mt-4 rounded-md bg-surface px-4 py-3 flex justify-between text-[15px] font-semibold" data-testid="walk-total"><span>About {hm(total)}</span><span>Around ${cost} each</span></div>
      <div className="mt-4 flex gap-2.5">
        <Button className="flex-1" icon={<Icon.Go size={18} />} onClick={() => { onClose(); setTimeout(() => nav(`/go/${stops[0].id}`), 60) }}>Start</Button>
        <Button variant="outline" onClick={() => { setK(x => x + 1); setLegs(null) }}>Shuffle</Button>
        <Button variant="outline" aria-label="Send the plan to friends" onClick={async () => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say('Plan copied, paste it to your friends') } } catch { /* closed the share sheet */ } }}><Icon.Share size={18} /></Button>
      </div>
    </Sheet>)
}

export const TRIP_SHEETS = { go: GoSheet, walk: WalkSheet }
