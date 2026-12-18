// Restaurant.jsx — the place page /place/:placeId (owner: place builder). Port of C-Place ("Front Window").
// Order: hero, tag, name, meta + status, Our story + drawn shop front, clips, first-visit deal, menu, reviews,
// friends, hours + address, sticky bar (save + check in). The owner accent only colours name, tag, sign-off,
// shop front, deal frame and the window frame. Buttons stay gold. No ordering anywhere.
import { useState, useRef } from 'react'
import { Check, Plus, ThumbsUp, PenLine, Leaf, Layers, Vote, Gem } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { TOP, MILES, dietOk, reviewsSync, friendsWhoWent, daysAgoText } from './api'
import { CLIPS } from './videos'
import { hoursText } from './hours'
import { ago, stamp, Stars, Icon, Button, IconButton, PlaceName, Signoff, OpenStatus, DealTicket, AvatarStack, StatusTag } from './ui'
import { buzz } from './fx'
import { PollCard } from './Polls'
import { Roll, useOnChange, drop } from './motion'

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()

// Swipe the menu, Tinder style: three dish photos stacked like cards. The first thing on the page for food places.
function SwipeCard({ r }) {
  const { setPlate, setSheet } = useApp()
  const three = [...r.menu].sort((a, b) => b.picks - a.picks).slice(0, 3)
  return (
    <div className="mx-4 mt-4 rounded-xl bg-surface border border-[rgb(210_169_58/.35)] overflow-hidden" data-testid="swipe-card">
      <button type="button" onClick={() => setPlate(true)} className="w-full flex items-center gap-4 p-3.5 text-left" aria-label="Swipe the menu">
        <span aria-hidden className="relative w-[104px] h-[104px] shrink-0">
          {three.slice().reverse().map((m, k, arr) => { const d = arr.length - 1 - k; return (
            <span key={m.id} className="absolute top-0 left-0 w-[76px] h-[100px] rounded-[10px] overflow-hidden border-2 border-surface shadow-lift" style={{ transform: `translateX(${d * 14}px) scale(${1 - d * 0.1})`, transformOrigin: 'right center', zIndex: 3 - d, filter: d ? `brightness(${1 - d * 0.25})` : undefined }}><DishArt mini iid={m.id} /></span>) })}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-t4 font-extrabold" style={{ fontStretch: '112%' }}>Swipe the menu</span>
          <span className="block mt-1 text-cap text-soft leading-[17px]">Right = want to try. Left = skip. See what your plate would cost before you go.</span>
        </span>
        <span className="w-11 h-11 rounded-full bg-gold text-on-gold grid place-items-center shrink-0"><Layers size={20} /></span>
      </button>
      <button type="button" onClick={() => setSheet({ type: 'pickfriend', placeId: r.id })} className="w-full min-h-11 px-4 border-t border-hair flex items-center gap-2 text-cap font-bold text-gold"><Icon.Friends size={16} />Swipe it with a friend</button>
    </div>)
}

const PTABS = [['menu', 'Menu'], ['clips', 'Clips'], ['reviews', 'Reviews'], ['about', 'About']]

export default function Restaurant({ r }) {
  const { s, back, setSheet, toggle: flip, say, heroFor, visited, lastVisit, activeDeal, nav, isGem, ratingOf } = useApp()
  const service = r.category === 'salons'
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const lead = r.menu.find(m => m.id === heroFor(r.id)) || r.menu[0]
  const savedPlace = !!s.savedPlaces[r.id], been = visited(r.id), last = lastVisit(r.id)
  const today = !!last && sameDay(last, Date.now())
  const went = friendsWhoWent(r.id, s.friends)
  const deal = activeDeal(r.id)
  const rating = ratingOf(r.id)
  const bm = useRef(null), tabsRef = useRef(null)
  const [tab, setTab] = useState('menu')
  useOnChange(savedPlace, (p, v) => { if (v) drop(bm.current) })
  // Clips: this place's own posted clips first, then its dishes (real clip cover where one exists).
  const mine = s.posts.filter(p => p.placeId === r.id && r.menu.some(m => m.id === p.itemId)).map(p => ({ key: 'p' + p.id, itemId: p.itemId, by: p.by || 'You' }))
  const top = [...r.menu].sort((a, b) => b.picks - a.picks).map(m => ({ key: m.id, itemId: m.id }))
  const clips = [...mine, ...top.filter(t => !mine.some(m => m.itemId === t.itemId))]
  const op = r.ownerPick && r.menu.find(m => m.id === r.ownerPick.itemId)
  const pickTab = k => { setTab(k); buzz(4); const el = tabsRef.current, sc = el?.closest('.layer'); if (el && sc && el.getBoundingClientRect().top < 0) sc.scrollTo({ top: el.offsetTop, behavior: 'auto' }) }
  const jump = c => document.getElementById(`cat-${r.id}-${c}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' })

  return (
    <div className="min-h-full">
      <div className="max-w-[720px] mx-auto wide:px-6">
      <div className="relative h-[240px] wide:h-[320px] wide:mt-6 wide:rounded-xl wide:overflow-hidden">
        <div data-hero={r.id} className="absolute inset-0 overflow-hidden bg-media"><DishArt mini iid={lead.id} /></div>
        <div className="absolute inset-x-0 top-0 h-24 scrim-top" />
        <div className="absolute inset-x-0 bottom-0 h-[90px]" style={{ background: 'linear-gradient(180deg, rgba(18,17,16,0), rgba(18,17,16,.85))' }} />
        <div className="absolute top-[max(20px,env(safe-area-inset-top))] inset-x-5 flex justify-between">
          <IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={22} /></IconButton>
          <IconButton label={`Share ${r.name}`} onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend`, placeId: r.id, itemId: lead.id })}><Icon.Share size={22} /></IconButton>
        </div>
        <div className="absolute inset-x-[22px] bottom-4 flex items-end justify-between gap-2">
          {r.familyRun ? <span className="h-7 px-3 rounded-full bg-[rgb(18_17_16/.7)] text-[13px] font-bold text-ink inline-flex items-center">Family-run</span> : <span />}
          <span className="flex gap-2">{isGem(r.id) && <span className="h-7 px-2.5 rounded-full bg-bg border border-gold text-gold text-mini font-bold inline-flex items-center gap-1" data-testid="gem"><Gem size={12} />Hidden gem</span>}{been && <StatusTag visited />}</span>
        </div>
      </div>

      <div className="px-5 pt-4">
        <PlaceName place={r} size="xl" tone="accent" className="break-words" />
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] leading-5 font-semibold">
          {rating.n > 0 && <span className="inline-flex items-center gap-1"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden className="text-gold"><path fill="currentColor" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z" /></svg>{rating.avg.toFixed(1)}</span>}
          <span>{r.cuisine} · {MILES[r.id]} mi · {r.hood}</span><OpenStatus placeId={r.id} />
        </div>
        {went.length > 0 && <div className="mt-2 flex items-center gap-2 text-cap text-soft"><AvatarStack people={went.map(w => w.person)} size={22} /><span className="min-w-0 truncate">{list(went.map(w => w.person.name))} {went.length === 1 ? 'has' : 'have'} been here</span></div>}
        {been && last && <div className="mt-1 text-cap text-muted">You were here {stamp(last).split(',')[0]}</div>}
      </div>

      {!service && <SwipeCard r={r} />}

      {r.firstVisit && (!been
        ? <DealTicket place={r} className="mx-4 mt-3" />
        : deal ? <DealTicket place={r} variant="live" endsAt={deal.endsAt} className="mx-4 mt-3" />
        : null)}

      {/* tabs, like a store page on Uber Eats / a profile on Instagram */}
      <div ref={tabsRef} className="sticky top-0 z-20 mt-5 bg-bg border-b border-hair flex px-2" role="tablist" aria-label={`${r.name} sections`}>
        {PTABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => pickTab(k)} className={`relative flex-1 h-12 text-ui ${tab === k ? 'text-ink font-bold' : 'text-muted font-semibold'}`}>
            {k === 'menu' && service ? 'Services' : l}
            {tab === k && <span aria-hidden className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-full bg-gold" />}
          </button>))}
      </div>

      <div key={tab} className="fade-up pb-4">
        {tab === 'menu' && <>
          {op && <button type="button" onClick={() => setSheet({ type: 'clip', placeId: r.id, itemId: op.id })} className="mx-4 mt-4 w-[calc(100%-2rem)] block rounded-xl overflow-hidden text-left border-[1.5px]" style={{ borderColor: r.accent }} data-testid="owner-pick">
            <span className="relative block aspect-[16/9]"><DishArt mini iid={op.id} />
              <span aria-hidden className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[rgb(12_11_10/.9)] to-transparent" />
              <span className="absolute left-3.5 bottom-3 right-3.5 flex items-end justify-between gap-2"><span><span className="eyebrow" style={{ color: r.accentText }}>Owner's pick</span><span className="block text-t4 font-extrabold" style={{ fontStretch: '112%' }}>{op.name}</span></span><span className="tabular font-bold shrink-0">${op.price}</span></span>
            </span>
            <span className="block px-3.5 py-3 text-cap text-soft leading-[18px]">"{r.ownerPick.note}" <Signoff place={r} prefix="– " className="inline !text-cap" /></span>
          </button>}
          {r.menu.length > 3 && <section className="mt-5" aria-label="Most picked">
            <h3 className="px-5 text-t4 font-extrabold" style={{ fontStretch: '112%' }}>Most picked here</h3>
            <p className="px-5 text-cap text-muted">What people get after they check in</p>
            <ul className="mt-3 flex gap-3 overflow-x-auto hide-scroll snap-x scroll-px-5 px-5 pb-1">{[...r.menu].sort((a, b) => b.picks - a.picks).slice(0, 5).map(m => <PickCard key={m.id} r={r} m={m} service={service} />)}</ul>
          </section>}
          {cats.length > 1 && <div className="mt-4 flex gap-2 overflow-x-auto hide-scroll px-4" role="group" aria-label="Menu sections">{cats.map(c => <button key={c} type="button" onClick={() => jump(c)} className="chip shrink-0">{c}</button>)}</div>}
          {cats.map(c => (
            <section key={c} id={`cat-${r.id}-${c}`} className="mt-5 px-5 scroll-mt-14" aria-label={c}>
              <h3 className="text-t4 font-extrabold" style={{ fontStretch: '112%' }}>{c}</h3>
              <ul className="mt-1">{r.menu.filter(m => m.cat === c).map(m => <MenuRow key={m.id} r={r} m={m} service={service} />)}</ul>
            </section>))}
          <p className="px-5 mt-3 text-mini text-muted">Prices are what the shop charges at the counter. You pay there, not in the app.</p>
        </>}

        {tab === 'clips' && <ul className="mt-0.5 grid grid-cols-3 gap-0.5" data-testid="place-clips">{clips.map(c => { const m = r.menu.find(x => x.id === c.itemId), cl = CLIPS[m.id]; return (
          <li key={c.key}><button type="button" aria-label={`Clip: ${m.name}`} onClick={() => setSheet({ type: 'clip', placeId: r.id, itemId: m.id, by: c.by })} className="relative block w-full aspect-[9/16] overflow-hidden bg-media">
            {cl?.poster ? <img src={cl.poster} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" /> : <DishArt mini iid={m.id} />}
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[rgb(12_11_10/.8)] to-transparent" />
            <span className="absolute left-2 right-2 bottom-1.5 flex items-center gap-1 text-mini font-bold text-left"><svg aria-hidden width="10" height="10" viewBox="0 0 24 24" fill="currentColor" className="shrink-0"><path d="M7 4v16l13-8z" /></svg><span className="line-clamp-2">{m.name}</span></span>
          </button></li>) })}</ul>}

        {tab === 'reviews' && <div className="px-5 mt-4"><Reviews r={r} />
          {went.length > 0 && <div className="mt-6"><div className="eyebrow">Friends who checked in</div><div className="mt-2.5 flex items-center gap-3 text-[14px] text-soft"><AvatarStack people={went.map(w => w.person)} size={28} /><span className="min-w-0">{list(went.map(w => w.person.name))}<span className="text-muted"> · {daysAgoText(went[0].daysAgo)}</span></span></div></div>}
        </div>}

        {tab === 'about' && <div className="px-5 mt-5">
          <div className="eyebrow">Our story</div>
          <p className="mt-1.5 text-[17px] leading-6 font-medium break-words">{r.story}</p>
          <Signoff place={r} prefix="– " className="mt-1.5" />
          <div className="mt-6 eyebrow">Where and when</div>
          <div className="mt-1.5 text-[15px] leading-6" data-testid="info-tab">{r.street}, {r.hood}<br /><span className="text-muted">{hoursText(r.id)}</span></div>
          {r.firstVisit && been && !deal && <div className="mt-6 rounded-lg bg-surface px-4 py-3.5 text-cap text-muted"><span className="eyebrow" style={{ color: r.accentText }}>First-visit deal</span><div className="mt-1 text-[15px] leading-5 text-soft">{r.firstVisit.text}</div><div className="mt-0.5">Used when you first checked in here</div></div>}
          <div className="mt-6 rounded-md border-[1.5px] border-line"><QuietRow icon={<Vote size={18} />} label="Ask friends where to go" onClick={() => setSheet({ type: 'poll', placeId: r.id })} /></div>
          {s.polls.filter(x => (x.a === r.id || x.b === r.id) && !x.hidden).slice(0, 2).map(x => <PollCard key={x.id} poll={x} cls="mt-4" />)}
        </div>}
      </div>
      </div>

      <div className="sticky bottom-0 inset-x-0 z-30 mt-4 px-5 pt-3.5 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-hair flex gap-2.5 wide:justify-center">
        <IconButton label={savedPlace ? `Unsave ${r.name}` : `Save ${r.name}`} pressed={savedPlace} variant="gold" className={savedPlace ? '' : '!border-line !text-ink'} size={52} onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from Saved' : 'Place saved') }}><span ref={bm}><Icon.Save on={savedPlace} size={22} /></span></IconButton>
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

// Menu row, Uber Eats style: name, price, description and "Popular here" on the left, the dish photo on the right
// with the Want to try button on it. Information only, nothing is ordered.
function MenuRow({ r, m, service }) {
  const { wants, toggleWant, say, setSheet } = useApp()
  const on = wants(r.id, m.id)
  const open = () => setSheet({ type: 'clip', placeId: r.id, itemId: m.id })
  return (
    <li data-testid="menu-row" className="py-3 flex items-start gap-3 border-b border-hair last:border-0">
      <button type="button" onClick={open} className="min-w-0 flex-1 text-left py-0.5">
        <span className="block text-[15px] leading-5 font-bold break-words">{m.name}{r.category === 'food' && dietOk(m.id, ['vegetarian']) && <Leaf size={13} className="inline ml-1.5 text-muted" aria-label="vegetarian" />}</span>
        <span className="block mt-0.5 text-ui tabular text-soft">${m.price}</span>
        <span className="block mt-1 text-cap text-muted line-clamp-2">{m.desc}</span>
        {TOP[r.id] === m.id && <span className="mt-1.5 inline-flex h-6 px-2 rounded-full bg-[rgb(210_169_58/.14)] text-mini font-bold text-gold items-center">Popular here</span>}
      </button>
      <div className="relative w-[108px] h-[108px] shrink-0">
        <button type="button" onClick={open} aria-label={`See ${m.name}`} className="absolute inset-0 rounded-lg overflow-hidden"><DishArt mini iid={m.id} /></button>
        {!service && <button type="button" onClick={() => { toggleWant(r.id, m.id); buzz(5); say(on ? `${m.name} removed from Want to try` : `${m.name} saved to Want to try`) }} aria-pressed={on} aria-label={on ? `Remove ${m.name} from Want to try` : `Want to try ${m.name}`} className="absolute -right-1.5 -bottom-1.5 w-11 h-11 grid place-items-center">
          <span className={`w-8 h-8 rounded-full grid place-items-center shadow-lift ${on ? 'bg-gold text-on-gold' : 'bg-cream text-bg'}`}>{on ? <Check size={17} strokeWidth={3} /> : <Plus size={18} strokeWidth={2.8} />}</span>
        </button>}
      </div>
    </li>)
}

// Big photo card for the "Most picked here" row (Uber Eats "Featured items").
function PickCard({ r, m, service }) {
  const { wants, toggleWant, say, setSheet } = useApp()
  const on = wants(r.id, m.id)
  return (
    <li className="relative shrink-0 snap-start w-[150px]">
      <button type="button" onClick={() => setSheet({ type: 'clip', placeId: r.id, itemId: m.id })} className="block w-full text-left" aria-label={`See ${m.name}`}>
        <span className="block w-[150px] h-[150px] rounded-lg overflow-hidden"><DishArt mini iid={m.id} /></span>
        <span className="block mt-2 text-ui font-bold leading-tight line-clamp-2">{m.name}</span>
        <span className="block text-cap text-soft tabular mt-0.5">${m.price}</span>
      </button>
      {!service && <button type="button" onClick={() => { toggleWant(r.id, m.id); buzz(5); say(on ? `${m.name} removed from Want to try` : `${m.name} saved to Want to try`) }} aria-pressed={on} aria-label={on ? `Remove ${m.name} from Want to try` : `Want to try ${m.name}`} className="absolute right-0 top-[106px] w-11 h-11 grid place-items-center">
        <span className={`w-8 h-8 rounded-full grid place-items-center shadow-lift ${on ? 'bg-gold text-on-gold' : 'bg-cream text-bg'}`}>{on ? <Check size={17} strokeWidth={3} /> : <Plus size={18} strokeWidth={2.8} />}</span>
      </button>}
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
