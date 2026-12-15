import { useState, useRef } from 'react'
import { ArrowLeft, Bookmark, Share2, Hand, Check, Plus, Clock, ThumbsUp, BadgeCheck, PenLine, Bike, MapPin, Leaf, Flame, UtensilsCrossed, Users, ShoppingBag, Vote } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { PEOPLE, TOP, MILES, ETA, dietOk, reviewsSync, ratingStats } from './api'
import { openState, hoursText, priceTag } from './hours'
import { ago, Stars, Avatar, Rating, Seg } from './ui'
import { buzz } from './fx'
import { QuickAdd, usePeek } from './interact'
import { PollCard } from './Polls'
import { Badge, Roll, useOnChange, drop } from './motion'

export default function Restaurant({ r }) {
  const { s, set, back, setSwipe, setSheet, toggle: flip, say, now, heroFor, rating, cartCount } = useApp()
  const st = openState(r.id, now)
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const mine = s.picks[r.id] || []
  const friends = PEOPLE.filter(f => s.friends[f.id] && (f.most.placeId === r.id || f.goTo.placeId === r.id))
  // Functional update: always toggles against the latest picks, never a stale copy.
  const toggle = id => set('picks', p => { const cur = p[r.id] || []; return { ...p, [r.id]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } })
  const chosen = r.menu.filter(m => mine.includes(m.id))
  const lead = r.menu.find(m => m.id === heroFor(r.id)) || r.menu[0]
  const savedPlace = !!s.savedPlaces[r.id]
  const [tab, setTab] = useState('menu')
  const bm = useRef(null)
  useOnChange(savedPlace, (p, v) => { if (v) drop(bm.current) })
  const cover = [...r.menu].sort((a, b) => b.orders - a.orders).slice(0, r.menu.length >= 4 ? 4 : r.menu.length >= 3 ? 3 : 1)
  const popular = [...r.menu].sort((a, b) => b.orders - a.orders).slice(0, 3)
  const logoBg = ['#D63E1E', '#B5532A', '#15803D', '#7A3E1D', '#C77B00'][[...r.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 5]
  const nRev = reviewsSync(r.id).length + (s.reviews[r.id] || []).length
  return (
    <div data-page={`/r/${r.id}`} className="layer z-30">
      <div className="relative h-[230px]">
        <div data-hero={r.id} className={`absolute inset-0 overflow-hidden bg-surface`}>
          {cover.slice(0,1).map(d => <div key={d.id} className="absolute inset-0"><DishArt mini iid={d.id} /></div>)}
          <div className="absolute inset-x-0 bottom-0 h-24 pointer-events-none" style={{ background: 'linear-gradient(to top, rgb(43 29 20 / .45), transparent)' }} />
        </div>
        <div className="absolute top-[max(12px,env(safe-area-inset-top))] inset-x-3 flex justify-between">
          <button onClick={back} aria-label="Back" data-fx="back" className="icon-btn"><ArrowLeft size={21} /></button>
          <div className="flex gap-2">
            <button onClick={() => setSheet({ type: 'cart' })} data-fly data-testid="rest-bag" aria-label={`open bag, ${cartCount} items`} className="icon-btn relative"><ShoppingBag size={19} />{cartCount > 0 && <Badge n={cartCount} cls="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-accent text-white text-mini font-extrabold grid place-items-center tabular-nums" />}</button>
            <button onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from saved places' : 'Place saved') }} className="icon-btn" aria-label="save place" aria-pressed={savedPlace}><Bookmark ref={bm} size={20} fill={savedPlace ? '#2B1D14' : 'none'} /></button>
            <button onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend`, placeId: r.id, itemId: lead.id })} className="icon-btn" data-fx="share" aria-label="share place"><Share2 size={19} /></button>
          </div>
        </div>
      </div>

      <div className="px-4 relative stagger">
        <span className="-mt-10 relative z-[1] w-20 h-20 rounded-full grid place-items-center display text-[36px] text-white border-4 border-bg card-shadow" style={{ background: logoBg }} aria-hidden>{r.name[0]}</span>
        <h1 className="display text-t1 mt-2">{r.name}</h1>
        <div className="mt-3 flex items-center gap-2 overflow-x-auto hide-scroll -mx-4 px-4" data-testid="rest-chips">
          <span data-testid="rest-open" className="chip !h-9">{st.open && <span className="w-2 h-2 rounded-full bg-open" />}{st.open ? st.label : `Opens ${st.opens}`}</span>
          <span className="chip !h-9"><Rating v={rating(r.id)} cls="text-[17px] !gap-1.5" /><span className="text-muted font-medium">({nRev})</span></span>
          <span className="chip !h-9">{r.cuisine}</span>
          <span className="chip !h-9" aria-label={`price level ${priceTag(r.id).length} of 3`}>{priceTag(r.id)}</span>
          {ETA[r.id] && <span className="chip !h-9"><Bike size={15} aria-hidden />{ETA[r.id]} min</span>}
        </div>
        <button onClick={() => setSwipe(true)} className="mt-4 btn btn-primary w-full"><Hand size={19} /> Build a plate</button>
        <div className="mt-2 flex gap-2"><button onClick={() => setSheet({ type: 'pickfriend', placeId: r.id })} className="btn btn-secondary !h-11 flex-1 min-w-0 !px-3 whitespace-nowrap" data-testid="with-friend"><Users size={18} /> With a friend</button><button onClick={() => setSheet({ type: 'poll', placeId: r.id })} className="btn btn-secondary !h-11 flex-1 min-w-0 !px-3 whitespace-nowrap" data-testid="poll-new" aria-label="Ask friends which dish to order"><Vote size={18} /> Ask friends</button></div>
        {!st.open && <div className="mt-3 rounded-md bg-surface px-4 py-3 text-cap flex gap-2.5"><Clock size={17} className="shrink-0 mt-px text-muted" /><span>Closed right now. You can still swipe the menu and pick dishes, then {r.cta === 'Book' ? 'book' : 'order'} after {st.opens}.</span></div>}
        {friends.length > 0 && (
          <div className="mt-4 flex items-center gap-3" data-testid="friends-here">
            <span className="flex">{friends.slice(0, 3).map((f, k) => <span key={f.id} style={{ marginLeft: k ? -8 : 0 }}><Avatar name={f.name} color={f.color} cls="w-8 h-8 text-[14px] ring-2 ring-bg" /></span>)}</span>
            <span className="text-cap text-muted">{friends.map(f => f.name).join(', ')} go{friends.length === 1 ? 'es' : ''} here a lot</span>
          </div>)}

        {s.polls.filter(x => x.placeId === r.id && !x.hidden).slice(0, 2).map(x => <PollCard key={x.id} poll={x} cls="mt-4" />)}
        <div className="sticky top-0 z-10 bg-bg -mx-4 pt-3 pb-2"><Seg tabs={[['menu', 'Menu'], ['reviews', 'Reviews'], ['info', 'Info']]} value={tab} onChange={setTab} /></div>
        <div className="mt-3 pb-28">
          {tab === 'info' && (
            <ul className="space-y-2" data-testid="info-tab">
              <li className="tile flex items-center gap-3"><MapPin size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{r.hood}{MILES[r.id] ? ` · ${MILES[r.id]} mi away` : ''}</span></li>
              <li className="tile flex items-center gap-3"><Clock size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{hoursText(r.id)}</span></li>
              <li className="tile flex items-center gap-3"><UtensilsCrossed size={20} className="text-muted shrink-0" /><span className="text-ui font-semibold">{r.menu.length} {r.unit === 'booked' ? 'services' : 'dishes'}</span></li>
            </ul>)}
          {tab === 'menu' && <>
          {popular.length > 1 && (
            <section className="mb-6" data-testid="popular-strip">
              <h3 className="display text-t3 mb-2">Popular</h3>
              <div className="flex gap-3 overflow-x-auto hide-scroll -mx-4 px-4 scroll-px-4 snap-x">{popular.map(m => { const on = mine.includes(m.id); return (
                <button key={m.id} onClick={() => { toggle(m.id); buzz(5) }} aria-pressed={on} aria-label={`${m.name}, $${m.price}`} className="relative snap-start shrink-0 w-[140px] h-[176px] rounded-md overflow-hidden text-left">
                  <DishArt mini iid={m.id} /><span className="absolute inset-0 scrim-soft" />
                  <span className="absolute left-2.5 bottom-2.5 right-2.5 text-white"><span className="block text-cap font-bold leading-tight line-clamp-2">{m.name}</span><span className="block display text-[20px]">${m.price}</span></span>
                  {on && <span className="react-in absolute top-2 right-2 w-7 h-7 rounded-full bg-accent text-white grid place-items-center"><Check size={15} strokeWidth={3} className="check-pop" /></span>}
                </button>) })}</div>
            </section>)}
          {cats.map(c => (
            <section key={c} className="mb-6">
              <h3 className="display text-t3 mb-1">{c}</h3>
              <ul className="space-y-3 stagger">
                {r.menu.filter(m => m.cat === c).map(m => <MenuRow key={m.id} r={r} m={m} />)}
              </ul>
            </section>
          ))}
          </>}
          {tab === 'reviews' && <Reviews r={r} />}
        </div>
      </div>
      {chosen.length > 0 && (
        <div className="sticky bottom-0 inset-x-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-line fadein">
          {st.open
            ? <button onClick={() => setSheet({ type: 'order', placeId: r.id, items: chosen, source: 'picks' })} className="btn btn-primary w-full !justify-between">
                <span>{r.cta} <Roll v={chosen.length} /> item{chosen.length > 1 ? 's' : ''}</span><span className="tabular-nums"><Roll v={'$' + chosen.reduce((a, m) => a + m.price, 0)} /></span></button>
            : <button onClick={() => say(`Your picks are saved. ${r.cta} after ${st.opens}`)} className="btn btn-secondary w-full !justify-between">
                <span className="inline-flex items-center gap-2"><Clock size={17} /> Opens {st.opens}</span><span className="text-cap text-muted">{chosen.length} saved · ${chosen.reduce((a, m) => a + m.price, 0)}</span></button>}
        </div>
      )}
    </div>
  )
}

// Menu row: long-press = peek, + = straight into the bag (turns into a stepper).
function MenuRow({ r, m }) {
  const peek = usePeek(r.id, m.id)
  return (
    <li {...peek} data-testid="menu-row" className="flex items-start gap-3 p-2.5 rounded-md bg-raised card-shadow" style={{ WebkitTouchCallout: 'none' }}>
      <div className="relative w-24 h-24 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} />{TOP[r.id] === m.id && <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 h-6 px-2 rounded-full bg-accent text-white text-mini font-bold"><Flame size={11} aria-hidden />Top</span>}</div>
      <div className="flex-1 min-w-0 self-stretch flex flex-col">
        <div className="text-body font-semibold leading-tight line-clamp-2">{m.name}</div>
        <div className="text-cap text-muted truncate mt-0.5">{m.desc}</div>
        <div className="mt-auto pt-1 flex items-center gap-2"><span className="display text-[20px] tabular-nums">${m.price}</span>{r.category === 'food' && dietOk(m.id, ['vegetarian']) && <Leaf size={15} className="text-muted" aria-label="vegetarian" />}<span className="ml-auto" /><QuickAdd placeId={r.id} it={m} /></div>
      </div>
    </li>)
}

// Ratings breakdown + written reviews (seeded demo reviews plus yours), newest first.
function Reviews({ r }) {
  const { s, set, setSheet } = useApp()
  const mine = s.reviews[r.id] || []
  const { dist, n, avg } = ratingStats(r.id, mine)
  const max = Math.max(...dist)
  const day = 864e5
  const list = [
    ...mine.map(x => ({ ...x, who: 'You', you: true, days: Math.max(0, Math.floor((Date.now() - x.ts) / day)), helpful: 0, age: Date.now() - x.ts })),
    ...reviewsSync(r.id).map(x => ({ ...x, age: x.days * day + day / 2 })),
  ].sort((a, b) => a.age - b.age)
  const vote = id => { set('helpful', o => ({ ...o, [id]: !o[id] })); buzz(5) }
  return (
    <section id="reviews" className="scroll-mt-4" aria-labelledby="rv-h">
      <div className="flex items-center justify-between"><h3 id="rv-h" className="display text-t3">Reviews</h3><button onClick={() => setSheet({ type: 'review', placeId: r.id })} className="btn btn-sm border border-line"><PenLine size={14} /> Write a review</button></div>
      <div className="mt-3 tile !p-4 flex gap-5 items-center">
        <div className="text-center shrink-0 w-20"><div className="display text-[40px] leading-none">{avg.toFixed(1)}</div><div className="mt-1.5"><Stars n={Math.round(avg)} /></div><div className="text-mini text-muted mt-1">{n} ratings</div></div>
        <div className="flex-1 space-y-1.5" aria-label="Rating breakdown">{dist.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-mini"><span className="w-3 text-muted tabular-nums">{5 - i}</span><span className="flex-1 h-1.5 rounded-full bg-surface overflow-hidden"><span className="block h-full rounded-full bg-gold origin-left" style={{ transform: `scaleX(${max ? c / max : 0})` }} /></span><span className="w-8 text-right text-muted tabular-nums" aria-label={`${c} ${5 - i} star ratings`}>{c}</span></div>))}</div>
      </div>
      <div className="mt-2 divide-y divide-line">{list.map(x => { const on = !!s.helpful[x.id]; return (
        <article key={x.id} className="py-3.5" data-review={x.you ? 'mine' : 'seed'}>
          <div className="flex items-center gap-2.5"><span className={`w-9 h-9 rounded-full grid place-items-center display text-[15px] ${x.you ? 'bg-accent text-white' : 'bg-surface'}`}>{x.who[0]}</span>
            <div className="flex-1 min-w-0"><div className="text-ui font-semibold flex items-center gap-1.5">{x.who}{x.ordered && <span className="text-mini text-muted font-semibold inline-flex items-center gap-0.5"><BadgeCheck size={12} /> Ordered</span>}</div><div className="flex items-center gap-2 text-mini text-muted"><Stars n={x.stars} size={11} /> {ago(x.days)}</div></div></div>
          <p className="text-ui text-ink/90 mt-2 leading-snug">{x.text}</p>
          {x.photo && <img src={x.photo} alt={`Photo from ${x.who}`} className="mt-2 w-32 h-32 rounded-sm object-cover" />}
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} aria-label={`helpful, ${x.helpful + (on ? 1 : 0)} votes`} data-fx={on ? undefined : 'pop'} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-10 rounded-full text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · <Roll v={x.helpful + (on ? 1 : 0)} /></button>}
        </article>) })}</div>
      <p className="text-mini text-muted mt-2">Your reviews stay on this device.</p>
    </section>
  )
}
