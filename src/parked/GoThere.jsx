// GoThere.jsx — /go/:placeId (owner: map builder), the C-GoThere screen.
// Header (name + street), the route drawn along the streets from you to the place (draws in once), the route card:
// "8 min walk · 0.4 mi", open status + address, Walk / Drive switch, first-visit reminder, Open in Maps, Check in when you arrive.
import { useMemo, useRef, useState } from 'react'
import { useApp } from './store'
import { hoursText, arrival } from './hours'
import { MILES, walkMins, driveMins, mapsUrl } from './api'
import ShopMap from './ShopMap'
import { Icon, Button, Segmented, OpenStatus, PlaceName } from './ui'

export default function GoThere({ place: p }) {
  const { back, nav, visited, openPlace, spot, trip, startTrip, setSheet, now, go } = useApp()
  const going = trip?.placeId === p.id
  const [mode, setMode] = useState('walk')
  const [live, setLive] = useState({})
  const mi = live[mode]?.miles ?? MILES[p.id], been = visited(p.id)
  // Minutes from the real street route once it arrives (OpenStreetMap routing), estimates until then.
  const w = live.walk?.mins ?? walkMins(MILES[p.id]), d = live.drive?.mins ?? driveMins(MILES[p.id])
  const eta = arrival(p.id, now, mode === 'walk' ? w : d)
  const onRoute = useMemo(() => legs => { if (legs[0]?.live) setLive(o => ({ ...o, [modeRef.current]: legs[0] })) }, [])
  const modeRef = useRef(mode); modeRef.current = mode
  const pins = useMemo(() => [{ place: p, visited: been }], [p, been])
  const inset = useMemo(() => ({ bottom: 22 }), [])
  return (
    <div className="min-h-full flex flex-col wide:h-full wide:grid wide:grid-cols-[400px_minmax(0,1fr)] wide:grid-rows-[auto_minmax(0,1fr)]" data-testid="go-there">
      <div className="h-[72px] shrink-0 border-b border-hair flex items-center gap-1.5 pl-2 pr-5 bg-bg relative z-10 wide:col-start-1 wide:row-start-1 wide:border-r">
        <button type="button" onClick={back} aria-label="Back" className="w-11 h-11 grid place-items-center shrink-0"><Icon.Back size={22} /></button>
        <div className="flex items-baseline gap-2 min-w-0 flex-1">
          <PlaceName place={p} as="h1" size="sm" className="truncate min-w-0 shrink" />
          <span className="text-[14px] font-medium text-muted whitespace-nowrap shrink-[3] min-w-0 truncate max-[359px]:hidden">· {p.street}</span>
        </div>
      </div>
      <ShopMap user={spot} pins={pins} routeTo={p.id} routeMode={mode} inset={inset} onRoute={onRoute} className="flex-1 min-h-[210px] wide:col-start-2 wide:row-start-1 wide:row-span-2 wide:min-h-0" />
      <div className="shrink-0 rounded-t-xl bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] -mt-5 relative z-10 sheet-up wide:col-start-1 wide:row-start-2 wide:mt-0 wide:rounded-none wide:bg-bg wide:border-r wide:border-hair wide:overflow-y-auto wide:px-7 wide:pt-2 wide:animate-none">
        <div aria-hidden className="mx-auto mt-2 w-9 h-1 rounded-full bg-line wide:hidden" />
        <div className="mt-4 flex flex-wrap items-baseline gap-x-2.5">
          <span className="display text-t2 whitespace-nowrap" aria-live="polite">{mode === 'walk' ? `${w} min walk` : `${d} min drive`}</span>
          <span data-testid="eta" className={`ml-auto text-[15px] font-bold whitespace-nowrap ${eta.ok ? 'text-gold' : 'hidden'}`}>{eta.text}</span>
        </div>
        <div className="mt-1 flex items-center gap-2 text-[14px] leading-5 text-faint min-w-0">
          <OpenStatus placeId={p.id} className="shrink-0 whitespace-nowrap" /><span aria-hidden>·</span><span className="truncate">{mi} mi, {p.street}</span>
        </div>
        <div className="mt-4">
          <Segmented label="How you get there" value={mode} onChange={setMode} options={[['walk', `Walk · ${w} min`, <Icon.Walk key="w" size={18} />], ['drive', `Drive · ${d} min`, <Icon.Car key="c" size={18} />]]} />
        </div>
        {!eta.ok && <p className="mt-3 text-[14px] font-semibold text-soft" data-testid="eta-warn">{eta.text}</p>}
        {!been && p.firstVisit && <div className="mt-4 flex items-center gap-2.5 text-[14px] leading-5"><Icon.Ticket size={18} className="text-gold shrink-0" /><span><span className="text-soft">Waiting for you: </span><b className="font-bold">{p.firstVisit.text}</b></span></div>}
        <div className="hidden wide:block mt-6 pt-5 border-t border-hair text-[14px] leading-5" data-testid="go-info">
          <div className="eyebrow mb-1.5">The place</div>
          <div className="font-semibold">{p.street}, {p.hood}</div><div className="text-muted">{hoursText(p.id)}</div>
          <Button size="md" variant="outline" className="mt-3 !border-cream" onClick={() => openPlace(p.id)}>See the place page</Button>
        </div>
        <div className="mt-4 flex flex-col gap-2.5 wide:mt-6">
          {/* Before you leave, directions lead. Once you are on your way, checking in leads. */}
          {going && <Button full icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin')}>I&#8217;m here, check in</Button>}
          <Button full variant={going ? 'outline' : 'primary'} href={mapsUrl(p, mode)} onClick={() => startTrip(p.id)} icon={<Icon.External size={20} />}>Open in Maps</Button>
          {!going && <Button full variant="outline" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin')}>Check in when you arrive</Button>}
          <div className="flex justify-center gap-6">
            {!going && <button type="button" className="btn-tertiary" onClick={() => { startTrip(p.id); go('watch') }}>I know the way</button>}
            <button type="button" className="btn-tertiary" onClick={() => setSheet({ type: 'share', text: `Ask a friend to come to ${p.name}`, placeId: p.id })}>Ask a friend along</button>
          </div>
        </div>
      </div>
    </div>)
}
