import { ArrowLeft, Bookmark, Share2, Star, Hand, Flame, Check, Plus, Clock, ThumbsUp, BadgeCheck, PenLine } from 'lucide-react'
import DishArt from './DishArt'
import { useApp } from './store'
import { FRIENDS, SUGGESTED, TOP } from './data'
import { MILES } from './meta'
import { openState, hoursText, priceTag } from './hours'
import { REVIEWS, ratingStats } from './reviews'
import { ago, Stars } from './ui'
import { buzz } from './fx'

export default function Restaurant({ r }) {
  const { s, set, setRest, setSwipe, setSheet, toggle: flip, say, now } = useApp()
  const st = openState(r.id, now)
  const cats = [...new Set(r.menu.map(m => m.cat))]
  const mine = s.picks[r.id] || []
  const friends = [...FRIENDS, ...SUGGESTED.filter(f => s.added[f.id])].filter(f => f.most.placeId === r.id || f.goTo.placeId === r.id)
  // Functional update: always toggles against the latest picks, never a stale copy.
  const toggle = id => set('picks', p => { const cur = p[r.id] || []; return { ...p, [r.id]: cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id] } })
  const chosen = r.menu.filter(m => mine.includes(m.id))
  const noun = r.unit === 'booked' ? 'bookings' : 'orders'
  return (
    <div className="absolute inset-0 z-30 bg-[#0d0b09] screen !h-full slideup">
      <div className="relative h-56">
        <DishArt mini iid={r.menu[0].id} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d0b09] via-black/10 to-black/40" />
        <button onClick={() => setRest(null)} aria-label="Back" className="absolute top-[max(12px,env(safe-area-inset-top))] left-4 w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center"><ArrowLeft size={22} /></button>
        <div className="absolute top-[max(12px,env(safe-area-inset-top))] right-4 flex gap-2">
          <button onClick={() => { flip('savedPlaces', r.id); say(s.savedPlaces[r.id] ? 'Removed from saved places' : 'Place saved') }} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center" aria-label="save place"><Bookmark size={20} fill={s.savedPlaces[r.id] ? '#ffb627' : 'none'} color={s.savedPlaces[r.id] ? '#ffb627' : '#fff'} /></button>
          <button onClick={() => setSheet({ type: 'share', text: `Share ${r.name} with a friend` })} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur grid place-items-center" aria-label="share place"><Share2 size={19} /></button>
        </div>
      </div>
      <div className="px-4 -mt-10 relative">
        <h1 className="display text-4xl font-extrabold leading-none">{r.name}</h1>
        <div className="mt-2 text-sm text-white/80 flex flex-wrap items-center gap-x-2.5 gap-y-1"><span className="text-[var(--gold)] font-bold"><Star size={13} fill="currentColor" className="inline -mt-0.5" /> {ratingStats(r.id, s.reviews[r.id]).avg.toFixed(1)}</span><span aria-hidden className="text-white/40">·</span><span>{r.cuisine}</span><span aria-hidden className="text-white/40">·</span><span aria-label={`price level ${priceTag(r.id).length} of 3`}>{priceTag(r.id)}<span className="text-white/30">{'$'.repeat(3 - priceTag(r.id).length)}</span></span><span aria-hidden className="text-white/40">·</span><span>{r.hood}{MILES[r.id] ? ` · ${MILES[r.id]} mi` : ''}</span></div>
        <div data-testid="rest-open" className="mt-1.5 text-sm flex items-center gap-2"><span className={`w-2 h-2 rounded-full ${st.open ? (st.soon ? 'bg-amber-400' : 'bg-emerald-400') : 'bg-red-400'}`} /><span className={`font-semibold ${st.open ? (st.soon ? 'text-amber-300' : 'text-emerald-300') : 'text-red-300'}`}>{st.open ? st.label : `Closed now, opens ${st.opens}`}</span><span className="text-white/60">· {hoursText(r.id)}</span></div>
        <div className="text-xs text-white/60 mt-1">{r.orders.toLocaleString()} {noun} through ScrollBite · Demo data</div>
        {!st.open && <div className="mt-3 rounded-[14px] bg-white/10 px-4 py-3 text-sm flex gap-2.5"><Clock size={18} className="shrink-0 mt-0.5 text-white/70" /><span>Closed right now. You can still swipe the menu and pick dishes, then {r.cta === 'Book' ? 'book' : 'order'} after {st.opens}.</span></div>}

        <button onClick={() => setSwipe(true)} className="mt-4 w-full rounded-[14px] py-4 display font-extrabold text-lg flex items-center justify-center gap-2 bg-[var(--hot)] text-white">
          <Hand size={20} /> Swipe the menu <span className="text-sm font-semibold opacity-85">({r.menu.length} items)</span>
        </button>

        {friends.length > 0 && (
          <div className="mt-4 p-3 rounded-[14px] bg-white/10">
            <div className="text-xs text-white/70 mb-2">Friends who go here a lot</div>
            <div className="flex gap-3">
              {friends.map(f => <div key={f.id} className="flex items-center gap-2"><span className="w-8 h-8 rounded-full grid place-items-center font-extrabold text-sm text-white" style={{ background: f.color }}>{f.name[0]}</span><span className="text-sm">{f.name}</span></div>)}
            </div>
          </div>
        )}

        <div className="mt-6 pb-28">
          {cats.map(c => (
            <div key={c} className="mb-5">
              <h3 className="display text-xl font-extrabold mb-2">{c}</h3>
              <div className="space-y-2">
                {r.menu.filter(m => m.cat === c).map(m => (
                  <div key={m.id} className="flex items-center gap-3 bg-white/10 rounded-[14px] p-2">
                    <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0"><DishArt thumb iid={m.id} /></div>
                    <div className="flex-1 min-w-0"><div className="font-semibold leading-tight">{m.name}</div><div className="text-xs text-white/70 truncate">{m.desc}</div>
                      <div className="text-xs text-white/60 mt-0.5">{TOP[r.id] === m.id ? <span className="text-[var(--gold)] font-bold"><Flame size={11} className="inline -mt-0.5" /> Most ordered · </span> : null}{m.orders} {r.unit}</div></div>
                    <div className="text-right"><div className="font-bold">${m.price}</div>
                      <button onClick={() => toggle(m.id)} className={`mt-1 w-10 h-10 rounded-full grid place-items-center ${mine.includes(m.id) ? 'bg-[var(--hot)]' : 'bg-white/15'}`} aria-label={mine.includes(m.id) ? `remove ${m.name}` : 'add item'} aria-pressed={mine.includes(m.id)}>{mine.includes(m.id) ? <Check size={18} /> : <Plus size={18} />}</button></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <Reviews r={r} />
        </div>
      </div>
      {chosen.length > 0 && (
        <div className="sticky bottom-0 inset-x-0 p-4 bg-gradient-to-t from-black to-transparent">
          {st.open
            ? <button onClick={() => setSheet({ type: 'order', placeId: r.id, items: chosen, source: 'picks' })} className="w-full flex justify-between rounded-[14px] px-5 py-3.5 font-extrabold display text-lg bg-[var(--hot)] text-white">
                <span>{r.cta} {chosen.length} item{chosen.length > 1 ? 's' : ''}</span><span>${chosen.reduce((a, m) => a + m.price, 0)} →</span></button>
            : <button onClick={() => say(`Your picks are saved. ${r.cta} after ${st.opens}`)} className="w-full flex justify-between items-center rounded-[14px] px-5 py-3.5 font-extrabold display text-lg bg-[#2a241f] text-white/75 border border-white/10">
                <span className="inline-flex items-center gap-2"><Clock size={18} /> Opens {st.opens}</span><span className="text-sm font-bold">{chosen.length} saved · ${chosen.reduce((a, m) => a + m.price, 0)}</span></button>}
        </div>
      )}
    </div>
  )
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
    ...(REVIEWS[r.id] || []).map(x => ({ ...x, age: x.days * day + day / 2 })),
  ].sort((a, b) => a.age - b.age)
  const vote = id => { set('helpful', o => ({ ...o, [id]: !o[id] })); buzz(5) }
  return (
    <section id="reviews" className="mt-2 scroll-mt-4" aria-labelledby="rv-h">
      <div className="flex items-center justify-between"><h3 id="rv-h" className="display text-xl font-extrabold">Reviews</h3><button onClick={() => setSheet({ type: 'review', placeId: r.id })} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 min-h-10 text-sm font-bold"><PenLine size={15} /> Write a review</button></div>
      <div className="mt-3 rounded-[14px] bg-white/10 p-4 flex gap-5 items-center">
        <div className="text-center shrink-0 w-20"><div className="display text-[40px] font-extrabold leading-none">{avg.toFixed(1)}</div><div className="mt-1.5"><Stars n={Math.round(avg)} /></div><div className="text-[11px] text-white/60 mt-1">{n} ratings</div></div>
        <div className="flex-1 space-y-1.5" aria-label="Rating breakdown">{dist.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-[12px]"><span className="w-3 text-white/70 tabular-nums">{5 - i}</span><span className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden"><span className="block h-full rounded-full bg-[var(--gold)]" style={{ width: `${max ? (c / max) * 100 : 0}%` }} /></span><span className="w-8 text-right text-white/60 tabular-nums" aria-label={`${c} ${5 - i} star ratings`}>{c}</span></div>))}</div>
      </div>
      <div className="mt-3 space-y-2.5">{list.map(x => { const on = !!s.helpful[x.id]; return (
        <article key={x.id} className="rounded-[14px] bg-white/[.06] p-3.5" data-review={x.you ? 'mine' : 'seed'}>
          <div className="flex items-center gap-2.5"><span className={`w-9 h-9 rounded-full grid place-items-center font-extrabold text-sm ${x.you ? 'bg-[var(--hot)] text-white' : 'bg-white/15'}`}>{x.who[0]}</span>
            <div className="flex-1 min-w-0"><div className="text-sm font-bold flex items-center gap-1.5">{x.who}{x.ordered && <span className="text-[11px] text-emerald-400 font-bold inline-flex items-center gap-0.5"><BadgeCheck size={12} /> Ordered</span>}</div><div className="flex items-center gap-2 text-[11px] text-white/55"><Stars n={x.stars} size={11} /> {ago(x.days)}</div></div></div>
          <p className="text-[14px] text-white/85 mt-2 leading-snug">{x.text}</p>
          {x.photo && <img src={x.photo} alt={`Photo from ${x.who}`} className="mt-2 w-32 h-32 rounded-[10px] object-cover" />}
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} aria-label={`helpful, ${x.helpful + (on ? 1 : 0)} votes`} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-10 rounded-full text-[12px] font-semibold ${on ? 'text-[var(--gold)]' : 'text-white/60'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · {x.helpful + (on ? 1 : 0)}</button>}
        </article>) })}</div>
      <p className="text-[11px] text-white/50 mt-2">Demo data: reviewers and ratings are made up. Your reviews stay on this device.</p>
    </section>
  )
}
