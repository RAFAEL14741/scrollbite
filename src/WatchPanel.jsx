// WatchPanel.jsx — the place panel next to the clip card on tablet / desktop (Watch tab, wide layout).
// Shows the current clip's place: Our story with the drawn shop front, the first-visit deal, a few menu items,
// who checked in, and the Go there / save buttons. Information only (no ordering).
import { useRef } from 'react'
import { useApp } from './store'
import { MILES, friendsWhoWent, daysAgoText } from './api'
import { hoursText } from './hours'
import { buzz } from './fx'
import { Icon, Button, IconButton, PlaceName, Signoff, OpenStatus, DealTicket, ShopFront, AvatarStack, StatusTag } from './ui'
import { drop, useOnChange } from './motion'

const list = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]

export default function WatchPanel({ place: r }) {
  const { s, toggle, say, nav, openPlace, visited, activeDeal } = useApp()
  const saved = !!s.savedPlaces[r.id], been = visited(r.id), deal = activeDeal(r.id)
  const went = friendsWhoWent(r.id, s.friends)
  const bm = useRef(null)
  useOnChange(saved, (p, v) => { if (v) drop(bm.current) })
  const menu = [...r.menu].sort((a, b) => b.picks - a.picks).slice(0, 4)
  return (
    <aside aria-label={`About ${r.name}`} className="h-full overflow-y-auto hide-scroll rounded-[20px] bg-surface border border-hair">
      <div key={r.id} className="fadein p-5 min-[1200px]:p-6">
        <div className="flex items-center gap-2.5"><StatusTag visited={been} size="sm" />{r.familyRun && <span className="h-6 px-2 rounded-sm text-mini font-extrabold tracking-[.06em] text-cream grid place-items-center" style={{ background: r.accent }}>FAMILY-RUN</span>}</div>
        <PlaceName place={r} as="h2" size="md" tone="accent" className="mt-3 break-words" />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 text-[14px] leading-5 font-semibold"><span>{r.cuisine} · {MILES[r.id]} mi · {r.hood}</span><OpenStatus placeId={r.id} /></div>
        <div className="mt-4 flex gap-2.5">
          <Button className="flex-1 min-w-0" icon={<Icon.Go size={20} />} onClick={() => nav(`/go/${r.id}`)}>Go there</Button>
          <IconButton label={saved ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={saved} variant="gold" size={52} onClick={() => { toggle('savedPlaces', r.id); buzz(6); say(saved ? `${r.name} removed from Saved` : `${r.name} saved`) }}><span ref={bm}><Icon.Save on={saved} size={22} /></span></IconButton>
        </div>

        <div className="mt-6 eyebrow">Our story</div>
        <div className="mt-3 flex gap-4 items-start">
          <div className="shrink-0 rounded-sm overflow-hidden bg-[#1B1A18] p-1.5"><ShopFront place={r} lit={false} width={112} /></div>
          <div className="min-w-0">
            <p className="text-[15px] leading-[22px] font-medium break-words">{r.story}</p>
            <Signoff place={r} size={24} tilt={-3} className="mt-1" />
          </div>
        </div>

        {r.firstVisit && <div className="mt-5">
          {!been ? <DealTicket place={r} />
            : deal ? <DealTicket place={r} variant="live" endsAt={deal.endsAt} />
            : <div className="rounded-lg bg-bg px-4 py-3.5 text-cap text-muted"><span className="eyebrow !tracking-[.12em]" style={{ color: r.accentText }}>First-visit deal</span><div className="mt-1 text-[15px] leading-5 text-soft">{r.firstVisit.text}</div><div className="mt-0.5">Used when you first checked in here</div></div>}
        </div>}

        <div className="mt-6 eyebrow">On the menu</div>
        <ul className="mt-1">{menu.map(m => (
          <li key={m.id} className="flex items-baseline gap-2 py-2.5 text-[15px] leading-5 font-semibold border-b border-hair last:border-0"><span className="min-w-0 break-words">{m.name}</span><span aria-hidden className="flex-1 min-w-3 border-b-[1.5px] border-dotted border-line" /><span className="tabular shrink-0">${m.price}</span></li>))}</ul>

        {went.length > 0 && <>
          <div className="mt-6 eyebrow">People who checked in</div>
          <div className="mt-2.5 flex items-center gap-3 text-[14px] text-soft"><AvatarStack people={went.map(w => w.person)} size={28} /><span className="min-w-0">{list(went.map(w => w.person.name))} {went.length === 1 ? 'has' : 'have'} been here<span className="text-muted"> · {daysAgoText(went[0].daysAgo)}</span></span></div>
        </>}

        <div className="mt-6 pt-4 border-t border-hair flex items-center justify-between gap-3">
          <div className="text-[14px] leading-5 min-w-0">{r.street}, {r.hood}<br /><span className="text-muted">{hoursText(r.id)}</span></div>
          <Button size="md" variant="outline" className="shrink-0 !border-cream" onClick={() => openPlace(r.id)}>Full page</Button>
        </div>
      </div>
    </aside>)
}
