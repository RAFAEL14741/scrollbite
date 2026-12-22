// Go.jsx — /go/:key: how long, when you would be there, and one button that hands you to Maps. Leaving starts the trip.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { legOf, mapsUrl, driveMins, walkMins, miText, nextOpen, locationSteps } from './places'
import { arrival, openState } from './hours'
import { getRoute } from './live'
import { isDemo } from './demo'
import { PlaceMap } from './Map'
import { DemoGo } from './DemoGo'
import { saveFor } from './Watch'
import { useFrame } from './fit'
import { Icon, Bite, Button, IconButton, BigName, Segmented, OpenStatus } from './ui'

/** What a check-in at this place says while it runs slowly, and why it stopped. Nothing when there is nothing to say. */
export function CheckNote({ place, className = '' }) {
  const { check, clearCheck } = useApp(), me = check.key === place.key
  useEffect(() => () => clearCheck(), []) // eslint-disable-line react-hooks/exhaustive-deps
  if (!me || !check.text || check.state === 'done') return null
  const wait = /^slow/.test(check.state)
  return (
    <div role="status" data-testid="check-note" data-state={check.state} className={`rounded-md bg-raised pl-4 pr-1 py-2 flex items-start gap-1 fadein ${className}`}>
      <div className="flex-1 min-w-0 py-1"><p className="text-ui font-bold">{check.text}</p>{check.sub && <p className="text-cap font-semibold text-soft mt-0.5">{check.sub}</p>}
        {check.code === 'denied' && <ol className="mt-1.5 text-cap font-semibold text-soft list-decimal pl-4">{locationSteps().map(s => <li key={s}>{s}</li>)}</ol>}</div>
      {!wait && <IconButton variant="plain" label="Close this message" onClick={clearCheck}><Icon.Close size={18} /></IconButton>}
    </div>)
}
export const checking = (check, place) => check.key === place.key && ['working', 'slow', 'slower'].includes(check.state)

export default function Go({ p }) { return isDemo(p) ? <DemoGo p={p} /> : <RealGo p={p} /> }
function RealGo({ p }) {
  const { back, spot, now, trip, leaveFor, setSheet, log, doCheckIn, check, isSaved, toggleSave, openPlace } = useApp(), leg = legOf(p, spot, now)
  const [mode, setMode] = useState(leg.mode), [r, setR] = useState({}), going = trip?.place.key === p.key
  useEffect(() => { log('go_there', p) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!spot.real) { setR({}); return undefined } let on = true; ['walk', 'drive'].forEach(m => getRoute(spot, p, m).then(x => on && setR(o => ({ ...o, [m]: x })))); return () => { on = false } }, [spot.lat, spot.lng, spot.real, p.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = r.walk?.mins ?? walkMins(leg.mi), d = r.drive?.mins ?? driveMins(leg.mi), mins = mode === 'walk' ? w : d, st = openState(p, now), eta = arrival(p, now, spot.real ? mins : 0), late = !eta.ok && !going, other = late ? nextOpen(p, spot, now) : null
  const W = Math.min(useFrame() - 40, 350), saved = isSaved(p), start = mode === 'walk' ? 'Start walking' : 'Start driving', maps = { href: mapsUrl(p, mode), onClick: () => leaveFor(p) }
  return (
    <div className="min-h-full land:h-full flex flex-col land:flex-row" data-testid="go">
      <div className="relative flex-1 min-h-[210px] flex">
        <PlaceMap className="flex-1 [&_.maplibregl-ctrl-bottom-right]:!bottom-7 land:[&_.maplibregl-ctrl-bottom-right]:!bottom-0" user={spot.real ? spot : { lat: p.lat, lng: p.lng, real: false }} pins={[{ place: p, cut: true }]} route={{ coords: r[mode]?.coords }} selected={p.key} fitKey={mode + spot.lat} pad={{ top: 90, bottom: 90, left: 60, right: 60 }} still={false} />
        <IconButton float label="Back" onClick={back} data-fx="back" className="!absolute z-10 left-4 top-[max(14px,env(safe-area-inset-top))]"><Icon.Back size={24} /></IconButton></div>
      <div className="relative z-10 shrink-0 -mt-7 land:mt-0 land:w-[400px] land:overflow-y-auto rounded-t-xl land:rounded-none bg-surface px-5 pt-6 pb-[max(20px,env(safe-area-inset-bottom))] wide:w-full wide:max-w-[560px] wide:mx-auto">
        {spot.real ? <><h1 className="human text-say2 line-clamp-2">To {p.name}</h1><p aria-live="polite" className="mt-1"><BigName as="span" name={`${mins} min ${mode}`} max={72} lines={1} width={W} className="block" /></p></>
          : <><p className="human text-say2">On the way to</p><BigName name={p.name} max={64} lines={2} width={W} className="mt-1" /></>}
        {late ? <p className="mt-2 text-ui font-bold text-danger" data-testid="eta-warn">{st.open ? `Closes before you get there, at ${eta.text.replace(/^Closes at |, too.*$/g, '')}` : eta.text}</p>
          : <p className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-ui font-semibold text-soft"><OpenStatus place={p} /><span>{spot.real ? miText(r[mode]?.miles ?? leg.mi) : ''}{spot.real && p.street ? ', ' : ''}{p.street || (spot.real ? '' : leg.dist)}</span></p>}
        {other && <button type="button" className="btn-text max-w-full" onClick={() => openPlace(other.place)}><span className="truncate">Open now: {other.place.name}{other.leg.real ? `, ${other.leg.mins} min` : ''}</span></button>}
        <div className="mt-4"><Segmented label="How you get there" value={mode} onChange={setMode} options={[['walk', spot.real && mode !== 'walk' ? `Walk, ${w} min` : 'Walk', <Icon.Walk key="w" size={20} />], ['drive', spot.real && mode !== 'drive' ? `Drive, ${d} min` : 'Drive', <Icon.Car key="c" size={21} />]]} /></div>
        <CheckNote place={p} className="mt-3" />
        <div className="mt-3 flex flex-col gap-2.5">
          {/* Before you leave, Maps leads. Once you are on your way, arriving leads. */}
          {going ? <><Bite icon={<Icon.Here />} busy={checking(check, p)} onClick={() => { log('im_here', p); doCheckIn(p) }}>I&#8217;m here, check in</Bite><Button full variant="outline" {...maps}>Open in Maps</Button></>
            : late ? <><Bite icon={<Icon.Save solid />} done={saved} onClick={() => toggleSave(p)} aria-label={saved ? `Remove ${p.name} from Saved` : `Save ${p.name}`}>{saved ? 'Saved' : saveFor(st)}</Bite></>
            : <Bite {...maps} icon={<Icon.External />} aria-label={`${start}, opens Maps`} sub={spot.real ? <span data-testid="eta">{eta.text}</span> : 'Maps shows you the way'}>{start}</Bite>}
        </div>
        <div className="mt-1 flex justify-center gap-x-7">{late && <a className="btn-text" {...maps} target="_blank" rel="noreferrer">{start}</a>}<Button variant="text" onClick={() => setSheet({ type: 'share', place: p, note: 'Come with me' })}>Bring a friend</Button></div>
      </div>
    </div>)
}
