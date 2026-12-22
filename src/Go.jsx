// Go.jsx — /go/:key: the route, when you would get there, and the start of a trip.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { legOf, mapsUrl, driveMins, walkMins, miText } from './places'
import { arrival } from './hours'
import { getRoute } from './live'
import { PlaceMap } from './Map'
import { LocationAsk } from './rows'
import { Icon, Button, BackBtn, Segmented, OpenStatus } from './ui'

export default function Go({ p }) {
  const { back, nav, spot, now, trip, startTrip, setSheet, log, go } = useApp(), leg = legOf(p, spot, now)
  const [mode, setMode] = useState(leg.mode), [r, setR] = useState({}), going = trip?.place.key === p.key
  useEffect(() => { log('go_there', p) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!spot.real) { setR({}); return undefined } let on = true; ['walk', 'drive'].forEach(m => getRoute(spot, p, m).then(x => on && setR(o => ({ ...o, [m]: x })))); return () => { on = false } }, [spot.lat, spot.lng, spot.real, p.key]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = r.walk?.mins ?? walkMins(leg.mi), d = r.drive?.mins ?? driveMins(leg.mi), mins = mode === 'walk' ? w : d, eta = arrival(p, now, mins)
  return (
    <div className="min-h-full flex flex-col" data-testid="go">
      <div className="h-[calc(56px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] shrink-0 flex items-center pl-1.5 pr-5 bg-bg relative z-10"><BackBtn onClick={back} /><h1 className="display text-t4 truncate">{p.name}</h1></div>
      <PlaceMap className="flex-1 min-h-[210px]" user={spot} pins={[{ place: p }]} route={{ coords: r[mode]?.coords }} selected={p.key} fitKey={mode + spot.lat} pad={{ bottom: 60 }} still={false} />
      <div className="shrink-0 rounded-t-xl bg-surface px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] -mt-5 relative z-10 sheet-up wide:w-full wide:max-w-[560px] wide:mx-auto">
        {spot.real ? <>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="display text-t2 whitespace-nowrap" aria-live="polite">{mins} min {mode}</span>{eta.ok && <span data-testid="eta" className="text-[15px] font-bold text-accent whitespace-nowrap">{eta.text}</span>}</div>
          <p className="mt-0.5 flex flex-wrap gap-x-2 text-[14px] leading-5 text-soft"><OpenStatus place={p} /><span>{miText(r[mode]?.miles ?? leg.mi)}{p.street ? `, ${p.street}` : ''}</span></p>
          {!eta.ok && <p className="mt-2 text-[14px] font-semibold" data-testid="eta-warn">{eta.text}</p>}
          <div className="mt-3.5"><Segmented label="How you get there" value={mode} onChange={setMode} options={[['walk', `Walk, ${w} min`, <Icon.Walk key="w" size={18} />], ['drive', `Drive, ${d} min`, <Icon.Car key="c" size={18} />]]} /></div>
        </> : <><p className="flex flex-wrap gap-x-2 text-[14px] text-soft"><OpenStatus place={p} /><span>{p.street || leg.dist}</span></p><div className="mt-2 -mx-5"><LocationAsk /></div></>}
        <div className="mt-3.5 flex flex-col gap-2.5">
          {/* Before you leave, directions lead. Once you are on your way, arriving leads. */}
          {going && <Button full onClick={() => { log('im_here', p); nav('/checkin') }}>I&#8217;m here, check in</Button>}
          <Button full variant={going ? 'outline' : 'primary'} href={mapsUrl(p, mode)} onClick={() => { log('maps_open', p); startTrip(p) }} icon={<Icon.External size={20} />}>Open in Maps</Button>
          <div className="flex justify-center gap-6">{!going && <button type="button" className="btn-tertiary" onClick={() => { startTrip(p); go('watch') }}>I know the way</button>}<button type="button" className="btn-tertiary" onClick={() => setSheet({ type: 'share', place: p, note: 'Come with me' })}>Ask a friend along</button></div>
        </div>
      </div>
    </div>)
}
