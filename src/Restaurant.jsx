import { ArrowLeft, Bookmark, Share2, Hand, Check, Plus, Clock, ThumbsUp, BadgeCheck, PenLine } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { PEOPLE, TOP, MILES, reviewsSync, ratingStats } from './api'
import { openState, hoursText, priceTag } from './hours'
import { ago, Stars, Avatar, Rating } from './ui'
import { buzz } from './fx'

export default function Restaurant({ r }) {
  const { s, set, back, setSwipe, setSheet, toggle: flip, say, now, heroFor, rating } = useApp()
  const st = openState(r.id, now)
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const mine = s.picks[r.id] || []
  const friends = PEOPLE.filter(f => s.friends[f.id] && (f.most.placeId === r.id || f.goTo.placeId === r.id))
  // Functional update: always toggles against the latest picks, never a stale copy.
  const toggle = id => set('picks', p => { const cur = p[r.id] || []; return { ...p, [r.id]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } })
  const chosen = r.menu.filter(m => mine.includes(m.id))
  const lead = r.menu.find(m => m.id === heroFor(r.id)) || r.menu[0]
  const savedPlace = !!s.savedPlaces[r.id]
  const dot = <span aria-hidden className="text-white/40">·</span>
  return (
    <div data-page={`/r/${r.id}`} style={{ viewTransitionName: `p-r-${r.id}`, viewTransitionClass: 'layer' }} className="layer z-30">
      <div className="relative h-[56vh] min-h-[360px] max-h-[520px]">
        <div data-hero={r.id} className="absolute inset-0 overflow-hidden"><DishArt mini iid={lead.id} /></div>
        <div className="absolute inset-0 scrim" />
        <div className="absolute top-[max(12px,env(safe-area-inset-top))] inset-x-3 flex justify-between">
          <button onClick={back} aria-label="Back" className="icon-btn"><ArrowLeft size={21} /></button>
          <div className="flex gap-2">
            <button onClick={() => { flip('savedPlaces', r.id); buzz(6); say(savedPlace ? 'Removed from saved places' : 'Place saved') }} className="icon-btn" aria-label="save place" aria-pressed={savedPlace}><Bookmark size={19} fill={savedPlace ? '#F6ECDC' : 'none'} /></button>
            <button onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend` })} className="icon-btn" aria-label="share place"><Share2 size={18} /></button>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-4 pb-4">
          <div className="text-cap text-white/75 mb-1">{lead.name} · ${lead.price}</div>
          <h1 className="display text-t1">{r.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-cap text-white/90">
            <Rating v={rating(r.id)} />{dot}<span>{r.cuisine}</span>{dot}
            <span aria-label={`price level ${priceTag(r.id).length} of 3`}>{priceTag(r.id)}</span>{dot}
            <span>{MILES[r.id] ? `${MILES[r.id]} mi` : r.hood}</span>{dot}
            <span data-testid="rest-open" className="inline-flex items-center gap-1.5">{st.open && <span className="w-1.5 h-1.5 rounded-full bg-open" />}{st.open ? st.label : `Closed, opens ${st.opens}`}</span>
          </div>
        </div>
      </div>

      <div className="px-4 pt-4">
        <div className="flex gap-2">
          <button onClick={() => setSwipe(true)} className="btn btn-primary flex-1"><Hand size={19} /> Swipe the menu</button>
          <button onClick={() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="btn btn-secondary">Reviews</button>
        </div>
        <div className="mt-3 text-cap text-muted">{r.hood} · {hoursText(r.id)} · {r.menu.length} {r.unit === 'booked' ? 'services' : 'dishes'}</div>
        {!st.open && <div className="mt-3 rounded-md bg-surface px-4 py-3 text-cap flex gap-2.5"><Clock size={17} className="shrink-0 mt-px text-muted" /><span>Closed right now. You can still swipe the menu and pick dishes, then {r.cta === 'Book' ? 'book' : 'order'} after {st.opens}.</span></div>}
        {friends.length > 0 && (
          <div className="mt-4 flex items-center gap-3" data-testid="friends-here">
            <span className="flex">{friends.slice(0, 3).map((f, k) => <span key={f.id} style={{ marginLeft: k ? -8 : 0 }}><Avatar name={f.name} color={f.color} cls="w-8 h-8 text-[14px] ring-2 ring-bg" /></span>)}</span>
            <span className="text-cap text-muted">{friends.map(f => f.name).join(', ')} go{friends.length === 1 ? 'es' : ''} here a lot</span>
          </div>)}

        <div className="mt-7 pb-28">
          {cats.map(c => (
            <section key={c} className="mb-6">
              <h3 className="display text-t3 mb-1">{c}</h3>
              <ul className="divide-y divide-line">
                {r.menu.filter(m => m.cat === c).map(m => { const on = mine.includes(m.id); return (
                  <li key={m.id} className="flex items-center gap-3 py-3">
                    <div className="w-16 h-16 rounded-sm overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
                    <div className="flex-1 min-w-0">
                      <div className="text-ui font-semibold leading-tight">{m.name}</div>
                      <div className="text-cap text-muted truncate mt-0.5">{m.desc}</div>
                      <div className="text-cap mt-1 flex items-center gap-2"><span className="font-semibold tabular-nums">${m.price}</span>{TOP[r.id] === m.id && <span className="text-mini font-bold uppercase tracking-wide text-accent">Most ordered</span>}</div>
                    </div>
                    <button onClick={() => { toggle(m.id); buzz(5) }} className={`w-10 h-10 rounded-full grid place-items-center shrink-0 ${on ? 'bg-accent text-bg' : 'bg-surface text-ink'}`} aria-label={on ? `remove ${m.name}` : 'add item'} aria-pressed={on}>{on ? <Check size={18} strokeWidth={2.6} /> : <Plus size={18} />}</button>
                  </li>) })}
              </ul>
            </section>
          ))}
          <Reviews r={r} />
        </div>
      </div>
      {chosen.length > 0 && (
        <div className="sticky bottom-0 inset-x-0 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] bg-bg border-t border-line fadein">
          {st.open
            ? <button onClick={() => setSheet({ type: 'order', placeId: r.id, items: chosen, source: 'picks' })} className="btn btn-primary w-full !justify-between">
                <span>{r.cta} {chosen.length} item{chosen.length > 1 ? 's' : ''}</span><span className="tabular-nums">${chosen.reduce((a, m) => a + m.price, 0)}</span></button>
            : <button onClick={() => say(`Your picks are saved. ${r.cta} after ${st.opens}`)} className="btn btn-secondary w-full !justify-between">
                <span className="inline-flex items-center gap-2"><Clock size={17} /> Opens {st.opens}</span><span className="text-cap text-muted">{chosen.length} saved · ${chosen.reduce((a, m) => a + m.price, 0)}</span></button>}
        </div>
      )}
    </div>
  )
}

// Ratings breakdown + written reviews (seeded demo reviews plus yours), newest first.
export function Reviews({ r }) // OWNER MODE: exported for RestaurantPage.jsx
 {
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
    <section id="reviews" className="mt-4 scroll-mt-4" aria-labelledby="rv-h">
      <div className="flex items-center justify-between"><h3 id="rv-h" className="display text-t3">Reviews</h3><button onClick={() => setSheet({ type: 'review', placeId: r.id })} className="btn btn-sm border border-line"><PenLine size={14} /> Write a review</button></div>
      <div className="mt-3 tile !p-4 flex gap-5 items-center">
        <div className="text-center shrink-0 w-20"><div className="display text-[40px] leading-none">{avg.toFixed(1)}</div><div className="mt-1.5"><Stars n={Math.round(avg)} /></div><div className="text-mini text-muted mt-1">{n} ratings</div></div>
        <div className="flex-1 space-y-1.5" aria-label="Rating breakdown">{dist.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-mini"><span className="w-3 text-muted tabular-nums">{5 - i}</span><span className="flex-1 h-1.5 rounded-full bg-surface overflow-hidden"><span className="block h-full rounded-full bg-gold origin-left" style={{ transform: `scaleX(${max ? c / max : 0})` }} /></span><span className="w-8 text-right text-muted tabular-nums" aria-label={`${c} ${5 - i} star ratings`}>{c}</span></div>))}</div>
      </div>
      <div className="mt-2 divide-y divide-line">{list.map(x => { const on = !!s.helpful[x.id]; return (
        <article key={x.id} className="py-3.5" data-review={x.you ? 'mine' : 'seed'}>
          <div className="flex items-center gap-2.5"><span className={`w-9 h-9 rounded-full grid place-items-center display text-[15px] ${x.you ? 'bg-accent text-bg' : 'bg-raised'}`}>{x.who[0]}</span>
            <div className="flex-1 min-w-0"><div className="text-ui font-semibold flex items-center gap-1.5">{x.who}{x.ordered && <span className="text-mini text-muted font-semibold inline-flex items-center gap-0.5"><BadgeCheck size={12} /> Ordered</span>}</div><div className="flex items-center gap-2 text-mini text-muted"><Stars n={x.stars} size={11} /> {ago(x.days)}</div></div></div>
          <p className="text-ui text-ink/90 mt-2 leading-snug">{x.text}</p>
          {x.photo && <img src={x.photo} alt={`Photo from ${x.who}`} className="mt-2 w-32 h-32 rounded-sm object-cover" />}
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} aria-label={`helpful, ${x.helpful + (on ? 1 : 0)} votes`} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-10 rounded-full text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · {x.helpful + (on ? 1 : 0)}</button>}
        </article>) })}</div>
      <p className="text-mini text-muted mt-2">Your reviews stay on this device.</p>
    </section>
  )
}
