// Restaurant.jsx — the place page /place/:placeId (owner: place builder).
// Ordering removed by foundation; NOT yet restyled to C-Place (the place builder does that).
import { useState, useRef } from 'react'
import { Hand, Check, Plus, ThumbsUp, PenLine, Users, Vote, Leaf } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { TOP, MILES, dietOk, reviewsSync, friendsWhoWent } from './api'
import { hoursText } from './hours'
import { ago, Stars, Seg, Icon, Button, IconButton, PlaceName, Signoff, OpenStatus, DealTicket, ShopFront, AvatarStack, StatusTag } from './ui'
import { buzz } from './fx'
import { PollCard } from './Polls'
import { Roll, useOnChange, drop } from './motion'

export default function Restaurant({ r }) {
  const { s, back, setPlate, setSheet, toggle: flip, say, heroFor, visited, nav } = useApp()
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const lead = r.menu.find(m => m.id === heroFor(r.id)) || r.menu[0]
  const savedPlace = !!s.savedPlaces[r.id], been = visited(r.id)
  const went = friendsWhoWent(r.id, s.friends)
  const [tab, setTab] = useState('menu')
  const bm = useRef(null)
  useOnChange(savedPlace, (p, v) => { if (v) drop(bm.current) })
  return (
    <div className="min-h-full">
      <div className="relative h-[196px]">
        <div data-hero={r.id} className="absolute inset-0 overflow-hidden bg-media"><DishArt mini iid={lead.id} /></div>
        <div className="absolute inset-x-0 top-0 h-24 scrim-top" />
        <div className="absolute top-[max(20px,env(safe-area-inset-top))] inset-x-5 flex justify-between">
          <IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={22} /></IconButton>
          <IconButton label={`Share ${r.name}`} onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend`, placeId: r.id, itemId: lead.id })}><Icon.Share size={22} /></IconButton>
        </div>
        {r.familyRun && <span className="absolute left-[22px] bottom-4 h-7 px-3 rounded-sm border-2 border-cream text-[13px] font-extrabold tracking-[.06em] text-cream grid place-items-center -rotate-3" style={{ background: r.accent, fontStretch: '112%' }}>FAMILY-RUN</span>}
      </div>

      <div className="px-6 pt-4">
        <PlaceName place={r} size="xl" tone="accent" />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 text-[14px] font-semibold"><span>{r.cuisine} · {MILES[r.id]} mi · {r.hood}</span><OpenStatus placeId={r.id} /></div>
        <StatusTag visited={been} size="sm" className="mt-2" />
      </div>

      <div className="mx-4 mt-5 flex gap-4 items-start">
        <ShopFront place={r} lit={false} width={130} className="shrink-0" />
        <div className="min-w-0 pt-1">
          <div className="eyebrow">Our story</div>
          <p className="mt-2 text-[17px] leading-6 font-medium">{r.story}</p>
          <Signoff place={r} size={26} tilt={-4} className="mt-1" />
        </div>
      </div>

      {!been && <DealTicket place={r} className="mx-4 mt-5" />}

      <div className="px-4 mt-5 flex flex-col gap-2">
        <Button full variant="outline" icon={<Hand size={19} />} onClick={() => setPlate(true)}>Build a plate</Button>
        <div className="flex gap-2">
          <Button size="md" variant="outline" className="flex-1" icon={<Users size={18} />} onClick={() => setSheet({ type: 'pickfriend', placeId: r.id })} data-testid="with-friend">With a friend</Button>
          <Button size="md" variant="outline" className="flex-1" icon={<Vote size={18} />} onClick={() => setSheet({ type: 'poll', placeId: r.id })} aria-label="Ask friends which dish to get">Ask friends</Button>
        </div>
      </div>
      {went.length > 0 && <div className="px-5 mt-4 flex items-center gap-3 text-[14px] text-soft"><AvatarStack people={went.map(w => w.person)} size={28} /><span>{went.map(w => w.person.name).join(', ')} {went.length === 1 ? 'has' : 'have'} been here</span></div>}
      {s.polls.filter(x => x.placeId === r.id && !x.hidden).slice(0, 2).map(x => <PollCard key={x.id} poll={x} cls="mx-4 mt-4" />)}

      <div className="sticky top-0 z-10 bg-bg pt-3 pb-2 mt-4"><Seg tabs={[['menu', 'On the menu'], ['reviews', 'Ratings'], ['info', 'Info']]} value={tab} onChange={setTab} /></div>
      <div className="px-5 mt-2">
        {tab === 'info' && (
          <div className="text-[14px] leading-5" data-testid="info-tab">{r.street}, {r.hood}<br /><span className="text-muted">{hoursText(r.id)}</span>
            <Button size="md" variant="outline" className="mt-3" onClick={() => nav(`/go/${r.id}`)}>Directions</Button></div>)}
        {tab === 'menu' && cats.map(c => (
          <section key={c} className="mb-5">
            <div className="eyebrow mb-1">{c}</div>
            <ul>{r.menu.filter(m => m.cat === c).map(m => <MenuRow key={m.id} r={r} m={m} />)}</ul>
          </section>))}
        {tab === 'reviews' && <Reviews r={r} />}
      </div>

      <div className="sticky bottom-0 inset-x-0 mt-6 px-5 pt-3.5 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-hair flex gap-2.5">
        <IconButton label={savedPlace ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={savedPlace} variant="gold" size={52} onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from Saved' : 'Place saved') }}><span ref={bm}><Icon.Save on={savedPlace} size={22} /></span></IconButton>
        <Button className="flex-1" icon={<Icon.Scan size={22} />} onClick={() => nav('/checkin')}>Check in: scan at the counter</Button>
      </div>
    </div>)
}

// Menu row: information only (name, price, "Popular here"), plus Want to try.
function MenuRow({ r, m }) {
  const { wants, toggleWant, say } = useApp()
  const on = wants(r.id, m.id)
  return (
    <li data-testid="menu-row" className="min-h-11 flex items-center gap-2 py-1.5 text-[15px] font-semibold">
      <span className="min-w-0"><span>{m.name}</span>{TOP[r.id] === m.id && <span className="ml-2 text-mini font-bold text-gold">Popular here</span>}{r.category === 'food' && dietOk(m.id, ['vegetarian']) && <Leaf size={13} className="inline ml-1.5 text-muted" aria-label="vegetarian" />}</span>
      <span aria-hidden className="flex-1 border-b-[1.5px] border-dotted border-line self-end mb-2" />
      <span className="tabular">${m.price}</span>
      <button onClick={() => { toggleWant(r.id, m.id); buzz(5); say(on ? `${m.name} removed from Want to try` : `${m.name} saved to Want to try`) }} aria-pressed={on} aria-label={on ? `Remove ${m.name} from Want to try` : `Want to try ${m.name}`} className="w-11 h-11 -mr-2 grid place-items-center text-soft">{on ? <Check size={18} className="text-gold" /> : <Plus size={18} />}</button>
    </li>)
}

// Ratings: ONE source (store ratingOf -> reviews.js ratingStats), shown only here, "from people who checked in".
function Reviews({ r }) {
  const { s, set, setSheet, ratingOf } = useApp()
  const mine = s.reviews[r.id] || []
  const { dist, n, avg } = ratingOf(r.id)
  const max = Math.max(...dist), day = 864e5
  const list = [
    ...mine.map(x => ({ ...x, who: 'You', you: true, days: Math.max(0, Math.floor((Date.now() - x.ts) / day)), helpful: 0 })),
    ...reviewsSync(r.id),
  ].sort((a, b) => a.days - b.days)
  const vote = id => { set('helpful', o => ({ ...o, [id]: !o[id] })); buzz(5) }
  return (
    <section id="reviews" aria-labelledby="rv-h">
      <div className="flex items-center justify-between"><h3 id="rv-h" className="text-t4 font-bold">From people who checked in</h3><Button size="md" variant="outline" icon={<PenLine size={14} />} onClick={() => setSheet({ type: 'review', placeId: r.id })}>Rate</Button></div>
      <div className="mt-3 tile flex gap-5 items-center">
        <div className="text-center shrink-0 w-20"><div className="display text-[36px] leading-none">{avg.toFixed(1)}</div><div className="mt-1.5"><Stars n={Math.round(avg)} /></div><div className="text-mini text-muted mt-1">{n} ratings</div></div>
        <div className="flex-1 space-y-1.5" aria-label="Rating breakdown">{dist.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-mini"><span className="w-3 text-muted tabular">{5 - i}</span><span className="flex-1 h-1.5 rounded-full bg-raised overflow-hidden"><span className="block h-full rounded-full bg-cream origin-left" style={{ transform: `scaleX(${max ? c / max : 0})` }} /></span><span className="w-8 text-right text-muted tabular">{c}</span></div>))}</div>
      </div>
      <div className="mt-2 divide-y divide-hair">{list.map(x => { const on = !!s.helpful[x.id]; return (
        <article key={x.id} className="py-3.5">
          <div className="text-ui font-semibold">{x.who}</div><div className="flex items-center gap-2 text-mini text-muted"><Stars n={x.stars} size={11} /> {ago(x.days)}</div>
          <p className="text-ui text-soft mt-2">{x.text}</p>
          {x.photo && <img src={x.photo} alt={`Photo from ${x.who}`} className="mt-2 w-32 h-32 rounded-sm object-cover" />}
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-11 text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · <Roll v={x.helpful + (on ? 1 : 0)} /></button>}
        </article>) })}</div>
    </section>)
}
