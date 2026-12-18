// Restaurant.jsx — the place page /place/:placeId (owner: place builder). Port of C-Place ("Front Window").
// Order: hero, tag, name, meta + status, Our story + drawn shop front, clips, first-visit deal, menu, reviews,
// friends, hours + address, sticky bar (save + check in). The owner accent only colours name, tag, sign-off,
// shop front, deal frame and the window frame. Buttons stay gold. No ordering anywhere.
import { useState, useRef } from 'react'
import { Check, Plus, ThumbsUp, PenLine, Leaf, Layers, Vote, Gem } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { TOP, MILES, dietOk, reviewsSync, friendsWhoWent, daysAgoText } from './api'
import { hoursText } from './hours'
import { ago, stamp, Stars, Icon, Button, IconButton, PlaceName, Signoff, OpenStatus, DealTicket, ShopFront, AvatarStack, StatusTag } from './ui'
import { buzz } from './fx'
import { PollCard } from './Polls'
import { Roll, useOnChange, drop } from './motion'

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()

export default function Restaurant({ r }) {
  const { s, back, setPlate, setSheet, toggle: flip, say, heroFor, visited, lastVisit, activeDeal, nav, isGem } = useApp()
  const service = r.category === 'salons'
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const lead = r.menu.find(m => m.id === heroFor(r.id)) || r.menu[0]
  const savedPlace = !!s.savedPlaces[r.id], been = visited(r.id), last = lastVisit(r.id)
  const today = !!last && sameDay(last, Date.now())
  const went = friendsWhoWent(r.id, s.friends)
  const deal = activeDeal(r.id)
  const bm = useRef(null)
  useOnChange(savedPlace, (p, v) => { if (v) drop(bm.current) })
  // Clips: this place's own posted clips first, then its most-picked dishes (photos until real video exists).
  const mine = s.posts.filter(p => p.placeId === r.id && r.menu.some(m => m.id === p.itemId)).map(p => ({ key: 'p' + p.id, itemId: p.itemId, by: p.by || 'You' }))
  const top = [...r.menu].sort((a, b) => b.picks - a.picks).map(m => ({ key: m.id, itemId: m.id }))
  const clips = [...mine, ...top.filter(t => !mine.some(m => m.itemId === t.itemId))].slice(0, 6)
  // The page opens with the three most picked; the rest is one tap away.
  const long = r.menu.length > 4
  const [full, setFull] = useState(!long)
  const short = [...r.menu].sort((a, b) => b.picks - a.picks).slice(0, 3)
  const tilts = [-4, 2.5, -1.5, 3, -2.5, 1.5]

  return (
    <div className="min-h-full">
      {/* the window frame, painted in the owner's colour: it frames the photo and fades out before the text */}
      <div aria-hidden className="relative h-0 z-20 pointer-events-none wide:hidden">
        <div className="frame-open absolute inset-x-1.5 top-1.5 rounded-[16px] border-[1.5px]" style={{ borderColor: r.accent, height: 300, WebkitMaskImage: 'linear-gradient(#000 130px, transparent 290px)', maskImage: 'linear-gradient(#000 130px, transparent 290px)' }} />
      </div>

      <div className="max-w-[640px] min-[1024px]:max-w-[1160px] land:max-w-none mx-auto wide:px-6 land:px-3 min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:gap-x-14 min-[1024px]:items-start land:grid land:grid-cols-2 land:gap-x-6 land:items-start">
      <div className="min-w-0">
      <div className="relative h-[196px] wide:h-[300px] wide:mt-6 wide:rounded-xl wide:overflow-hidden">
        <div data-hero={r.id} className="absolute inset-0 overflow-hidden bg-media"><DishArt mini iid={lead.id} /></div>
        <div className="absolute inset-x-0 top-0 h-24 scrim-top" />
        <div className="absolute inset-x-0 bottom-0 h-[90px]" style={{ background: 'linear-gradient(180deg, rgba(18,17,16,0), rgba(18,17,16,.85))' }} />
        <div className="absolute top-[max(20px,env(safe-area-inset-top))] inset-x-5 flex justify-between">
          <IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={22} /></IconButton>
          <IconButton label={`Share ${r.name}`} onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend`, placeId: r.id, itemId: lead.id })}><Icon.Share size={22} /></IconButton>
        </div>
        <div className="absolute inset-x-[22px] bottom-4 flex items-end justify-between gap-2">
          {r.familyRun ? <span className="h-7 px-3 rounded-sm border-2 border-cream text-[13px] font-extrabold tracking-[.06em] text-cream grid place-items-center -rotate-3" style={{ background: r.accent, fontStretch: '112%' }}>FAMILY-RUN</span> : <span />}
          <span className="flex gap-2">{isGem(r.id) && <span className="h-7 px-2.5 rounded-xs bg-bg border border-gold text-gold text-mini font-extrabold tracking-[.04em] inline-flex items-center gap-1" data-testid="gem"><Gem size={12} />HIDDEN GEM</span>}{been && <StatusTag visited />}</span>
        </div>
      </div>

      <div className="px-6 pt-4">
        <PlaceName place={r} size="xl" tone="accent" className="break-words" />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 text-[14px] leading-5 font-semibold"><span>{r.cuisine} · {MILES[r.id]} mi · {r.hood}</span><OpenStatus placeId={r.id} /></div>
        {been && last && <div className="mt-1 text-cap text-muted">You were here {stamp(last).split(',')[0]}</div>}
      </div>

      {/* Owner's pick: the one dish the owner is proudest of, in their words */}
      {r.ownerPick && (() => { const op = r.menu.find(m => m.id === r.ownerPick.itemId); return op && (
        <button type="button" onClick={() => setSheet({ type: 'clip', placeId: r.id, itemId: op.id })} className="mx-4 mt-4 w-[calc(100%-2rem)] flex gap-3.5 items-center rounded-lg p-2.5 pr-3.5 text-left border-[1.5px]" style={{ borderColor: r.accent, background: 'rgb(255 255 255 / .03)' }} data-testid="owner-pick">
          <span className="w-[76px] h-[76px] rounded-md overflow-hidden shrink-0"><DishArt mini iid={op.id} /></span>
          <span className="min-w-0 flex-1">
            <span className="eyebrow !tracking-[.12em]" style={{ color: r.accentText }}>Owner's pick</span>
            <span className="block mt-0.5 text-[16px] font-bold leading-5">{op.name} <span className="text-soft font-semibold">${op.price}</span></span>
            <span className="block mt-1 text-cap text-soft leading-[17px]">"{r.ownerPick.note}"</span>
            <Signoff place={r} prefix="– " size={18} className="mt-0.5" />
          </span>
        </button>) })()}

      {/* Our story: the drawn shop front stands in for the owner photo */}
      <div className="mx-4 mt-[18px] flex gap-5 items-start">
        <div className="relative w-[124px] shrink-0 mt-1.5 ml-1.5 -rotate-3 rounded-xs bg-cream px-1 pt-1 pb-[22px]">
          <div className="rounded-[3px] overflow-hidden bg-[#1B1A18] pt-1.5 pb-1 grid place-items-center"><ShopFront place={r} lit={false} width={108} /></div>
          <div className="absolute inset-x-0 bottom-1 text-center text-[12px] font-bold text-bg truncate px-1">{r.signoff.charAt(0).toUpperCase() + r.signoff.slice(1)}</div>
          <span aria-hidden className="absolute left-[52px] -top-1.5 w-3.5 h-3.5 rounded-full border-2 border-bg" style={{ background: r.accent }} />
        </div>
        <div className="min-w-0 pt-1 flex-1">
          <div className="eyebrow">Our story</div>
          <p className="mt-2 text-[17px] leading-6 font-medium break-words">{r.story}</p>
          <Signoff place={r} size={26} tilt={-4} className="mt-1" />
        </div>
      </div>

      {/* clips: tilted photo cards, tap for a closer look */}
      <div className="mt-3 overflow-x-auto hide-scroll snap-x scroll-px-5" aria-label="Clips">
        <ul className="flex gap-3.5 px-5 pt-3 pb-3 w-max">
          {clips.map((c, k) => { const m = r.menu.find(x => x.id === c.itemId); return (
            <li key={c.key} className="snap-start">
              <button type="button" aria-label={`Clip: ${m.name}`} onClick={() => setSheet({ type: 'clip', placeId: r.id, itemId: m.id, by: c.by })} className="block w-[104px] rounded-xs bg-cream px-1 pt-1 text-left" style={{ transform: `rotate(${tilts[k % tilts.length]}deg)` }}>
                <span className="block w-[96px] h-[84px] rounded-[3px] overflow-hidden"><DishArt mini iid={m.id} /></span>
                <span className="min-h-[34px] py-1 flex items-start gap-1 text-[12px] leading-[14px] font-bold text-bg min-w-0"><svg aria-hidden width="10" height="10" viewBox="0 0 24 24" fill={r.accent} className="shrink-0 mt-[2px]"><path d="M7 4v16l13-8z" /></svg><span className="line-clamp-2 min-w-0">{m.name}</span></span>
              </button>
            </li>) })}
        </ul>
      </div>

      {/* first-visit deal: offer, live countdown, or a calm used note */}
      {r.firstVisit && (!been
        ? <DealTicket place={r} className="mx-4 mt-2" />
        : deal ? <DealTicket place={r} variant="live" endsAt={deal.endsAt} className="mx-4 mt-2" />
        : <div className="mx-4 mt-2 rounded-lg bg-surface px-4 py-3.5 text-cap text-muted"><span className="eyebrow !tracking-[.12em]" style={{ color: r.accentText }}>First-visit deal</span><div className="mt-1 text-[15px] leading-5 text-soft">{r.firstVisit.text}</div><div className="mt-0.5">Used when you first checked in here</div></div>)}

      </div>
      <div className="min-w-0 wide:pt-3">
      {/* menu */}
      <div className="mx-6 mt-[22px]">
        <div className="eyebrow">{service ? 'Services' : 'On the menu'}</div>
        {!full && <ul className="mt-2.5">{short.map(m => <MenuRow key={m.id} r={r} m={m} service={service} />)}</ul>}
        {long && !full && <button type="button" onClick={() => setFull(true)} className="btn btn-tertiary !px-0">See the full {service ? 'list' : 'menu'}</button>}
        {full && cats.map(c => (
          <section key={c} className="mt-2.5" aria-label={c}>
            {cats.length > 1 && <div className="text-cap font-bold text-soft pt-1">{c}</div>}
            <ul>{r.menu.filter(m => m.cat === c).map(m => <MenuRow key={m.id} r={r} m={m} service={service} />)}</ul>
          </section>))}

        {/* quiet secondary entries: swipe + plate cost, with a friend, ask friends */}
        {!service && <div className="mt-4 rounded-md border-[1.5px] border-line divide-y divide-hair">
          <QuietRow icon={<Layers size={18} />} label="Swipe the menu" hint="And see what a plate would cost" onClick={() => setPlate(true)} />
          <QuietRow icon={<Vote size={18} />} label="Ask friends where to go" onClick={() => setSheet({ type: 'poll', placeId: r.id })} />
        </div>}
      </div>
      {s.polls.filter(x => (x.a === r.id || x.b === r.id) && !x.hidden).slice(0, 2).map(x => <PollCard key={x.id} poll={x} cls="mx-4 mt-4" />)}

      <div className="px-6 mt-7"><Reviews r={r} /></div>

      {went.length > 0 && <div className="px-6 mt-6">
        <div className="eyebrow">People who checked in</div>
        <div className="mt-2.5 flex items-center gap-3 text-[14px] text-soft"><AvatarStack people={went.map(w => w.person)} size={28} /><span className="min-w-0">{list(went.map(w => w.person.name))} {went.length === 1 ? 'has' : 'have'} been here{went[0] && <span className="text-muted"> · {daysAgoText(went[0].daysAgo)}</span>}</span></div>
      </div>}

      <div className="px-6 mt-6 flex items-center justify-between gap-3" data-testid="info-tab">
        <div className="text-[14px] leading-5 min-w-0">{r.street}, {r.hood}<br /><span className="text-muted">{hoursText(r.id)}</span></div>
      </div>

      </div>
      </div>

      <div className="sticky bottom-0 inset-x-0 z-30 mt-8 px-5 pt-3.5 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-hair flex gap-2.5 wide:justify-center">
        <IconButton label={savedPlace ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={savedPlace} variant="gold" className={savedPlace ? '' : '!border-line !text-ink'} size={52} onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from Saved' : 'Place saved') }}><span ref={bm}><Icon.Save on={savedPlace} size={22} /></span></IconButton>
        {/* you read this page at home, so going there is the main action; checking in is for when you stand at the counter */}
        <Button variant="outline" className="shrink-0 !px-3.5 !text-[15px] max-[359px]:!px-2.5 max-[359px]:!text-[14px]" disabled={today} icon={today ? <Icon.Check size={20} /> : <Icon.Scan size={20} className="max-[359px]:hidden" />} aria-label={today ? 'Checked in today' : 'Check in: scan at the counter'} onClick={() => nav('/checkin')}>{today ? 'Checked in' : 'Check in'}</Button>
        <Button className="flex-1 wide:flex-none wide:w-[320px] min-w-0" icon={<Icon.Go size={20} className="shrink-0 max-[359px]:hidden" />} onClick={() => nav(`/go/${r.id}`)}>Go there</Button>
      </div>
    </div>)
}

const list = a => a.length < 2 ? a.join('') : a.length === 2 ? a.join(' and ') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]

function QuietRow({ icon, label, hint, onClick, testid }) {
  return (
    <button type="button" onClick={onClick} data-testid={testid} className="w-full min-h-12 px-4 py-2 flex items-center gap-3 text-left">
      <span className="text-soft shrink-0">{icon}</span>
      <span className="flex-1 min-w-0"><span className="block text-[15px] font-bold">{label}</span>{hint && <span className="block text-mini text-muted">{hint}</span>}</span>
      <Icon.ChevronRight size={18} color="var(--color-soft)" />
    </button>)
}

// Menu row: information only (name, short description, price, "Popular here"), plus Want to try for dishes.
function MenuRow({ r, m, service }) {
  const { wants, toggleWant, say } = useApp()
  const on = wants(r.id, m.id)
  return (
    <li data-testid="menu-row" className="min-h-11 flex items-start gap-1 py-1.5 border-b border-hair last:border-0">
      <div className="min-w-0 flex-1 py-1.5">
        <div className="flex items-baseline gap-2 text-[15px] leading-5 font-semibold">
          <span className="min-w-0 break-words">{m.name}{r.category === 'food' && dietOk(m.id, ['vegetarian']) && <Leaf size={13} className="inline ml-1.5 text-muted" aria-label="vegetarian" />}</span>
          <span aria-hidden className="flex-1 min-w-3 border-b-[1.5px] border-dotted border-line" />
          <span className="tabular shrink-0">${m.price}</span>
        </div>
        <div className="mt-0.5 text-cap text-muted">{m.desc}{TOP[r.id] === m.id && <span className="ml-2 text-mini font-bold text-gold whitespace-nowrap">Popular here</span>}</div>
      </div>
      {!service && <button type="button" onClick={() => { toggleWant(r.id, m.id); buzz(5); say(on ? `${m.name} removed from Want to try` : `${m.name} saved to Want to try`) }} aria-pressed={on} aria-label={on ? `Remove ${m.name} from Want to try` : `Want to try ${m.name}`} className="w-11 h-11 -mr-2.5 grid place-items-center text-soft shrink-0">{on ? <Check size={18} className="text-gold" /> : <Plus size={18} />}</button>}
    </li>)
}

// Ratings: ONE source (store ratingOf -> reviews.js ratingStats), shown only here, "from people who checked in".
function Reviews({ r }) {
  const { s, set, setSheet, ratingOf } = useApp()
  const [all, setAll] = useState(false)
  const mine = s.reviews[r.id] || []
  const { n, avg } = ratingOf(r.id)
  const day = 864e5
  const items = [
    ...mine.map(x => ({ ...x, who: 'You', you: true, days: Math.max(0, Math.floor((Date.now() - x.ts) / day)), helpful: 0 })),
    ...reviewsSync(r.id),
  ].sort((a, b) => a.days - b.days)
  const shown = all ? items : items.slice(0, 1)
  const vote = id => { set('helpful', o => ({ ...o, [id]: !o[id] })); buzz(5) }
  return (
    <section id="reviews" aria-labelledby="rv-h">
      <div className="flex items-center justify-between gap-3"><h3 id="rv-h" className="eyebrow">From people who checked in</h3><Button size="md" variant="outline" icon={<PenLine size={14} />} onClick={() => setSheet({ type: 'review', placeId: r.id })}>Rate</Button></div>
      {n > 0 ? <div className="mt-2 flex items-center gap-3"><span className="display text-[28px] leading-none">{avg.toFixed(1)}</span><Stars n={Math.round(avg)} /><span className="text-cap text-muted">{n} ratings</span></div> : <p className="mt-3 text-[14px] text-muted">No ratings yet. Check in here and be the first.</p>}
      <div className="mt-1 divide-y divide-hair">{shown.map(x => { const on = !!s.helpful[x.id]; return (
        <article key={x.id} className="py-3.5">
          <div className="text-ui font-semibold">{x.who}</div><div className="flex items-center gap-2 text-mini text-muted"><Stars n={x.stars} size={11} /> {ago(x.days)}</div>
          <p className="text-ui text-soft mt-2">{x.text}</p>
          {x.photo && <img src={x.photo} alt={`Photo from ${x.who}`} className="mt-2 w-32 h-32 rounded-sm object-cover" />}
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-11 text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · <Roll v={x.helpful + (on ? 1 : 0)} /></button>}
        </article>) })}</div>
      {items.length > 1 && <button type="button" onClick={() => setAll(a => !a)} aria-expanded={all} className="btn btn-tertiary !px-0">{all ? 'Show fewer' : `Show all ${items.length} reviews`}</button>}
    </section>)
}
