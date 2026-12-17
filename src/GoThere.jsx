// GoThere.jsx — /go/:placeId (owner: map builder). STUB: works, roughly C-GoThere; the map builder ports it fully.
// Route on the map, "8 min walk · 0.4 mi", Walk/Drive, deal reminder, Open in Maps (phone's maps app), Check in.
import { useState } from 'react'
import { useApp } from './store'
import { MILES, walkMins, driveMins, mapsUrl } from './api'
import ShopMap from './ShopMap'
import { Icon, Button, Segmented, OpenStatus, DealLine, PlaceName } from './ui'

export default function GoThere({ place: p }) {
  const { back, nav, visited } = useApp()
  const [mode, setMode] = useState('walk')
  const mi = MILES[p.id], w = walkMins(mi), d = driveMins(mi)
  return (
    <div className="h-full flex flex-col" data-testid="go-there">
      <div className="h-[72px] shrink-0 border-b border-hair flex items-center gap-1.5 pl-2 pr-5">
        <button onClick={back} aria-label="Back" className="w-11 h-11 grid place-items-center"><Icon.Back size={22} /></button>
        <div className="flex items-baseline gap-2 min-w-0 whitespace-nowrap"><PlaceName place={p} as="h1" size="sm" className="truncate" /><span className="text-[14px] text-muted truncate">· {p.street}</span></div>
      </div>
      <ShopMap pins={[{ place: p, visited: visited(p.id) }]} routeTo={p.id} className="flex-1 min-h-[200px]" />
      <div className="shrink-0 rounded-t-xl bg-surface px-5 pb-[max(20px,env(safe-area-inset-bottom))] -mt-5 relative sheet-up">
        <div aria-hidden className="mx-auto mt-2 w-9 h-1 rounded-full bg-line" />
        <div className="mt-4 flex items-baseline gap-2.5"><span className="display text-t2">{mode === 'walk' ? `${w} min walk` : `${d} min drive`}</span><span className="text-[16px] font-semibold text-soft">{mi} mi</span></div>
        <div className="mt-1 flex items-center gap-2 text-[14px] text-faint whitespace-nowrap overflow-hidden"><OpenStatus placeId={p.id} /><span>·</span><span className="truncate">{p.street}, {p.hood}</span></div>
        <div className="mt-4"><Segmented label="How you get there" value={mode} onChange={setMode} options={[['walk', `Walk · ${w} min`, <Icon.Walk key="w" size={18} />], ['drive', `Drive · ${d} min`, <Icon.Car key="c" size={18} />]]} /></div>
        {!visited(p.id) && <DealLine place={p} className="mt-4" />}
        <div className="mt-[18px] flex flex-col gap-2.5">
          <Button full href={mapsUrl(p, mode)} icon={<Icon.External size={20} />}>Open in Maps</Button>
          <Button full variant="outline" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin')}>Check in when you arrive</Button>
        </div>
      </div>
    </div>)
}
