import { ThumbsUp, BadgeCheck, PenLine } from 'lucide-react'
import { useApp } from './store'
import { reviewsSync, ratingStats } from './api'
import { ago, Stars } from './ui'
import { buzz } from './fx'

// The restaurant page itself is drawn from the owner config in RestaurantPage.jsx (classic template = the light layout).

// Ratings breakdown + written reviews (seeded demo reviews plus yours), newest first.
export function Reviews({ r }) { // used by RestaurantPage.jsx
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
          {!x.you && <button onClick={() => vote(x.id)} aria-pressed={on} aria-label={`helpful, ${x.helpful + (on ? 1 : 0)} votes`} className={`mt-1 -ml-2 inline-flex items-center gap-1.5 px-2 min-h-10 rounded-full text-cap font-semibold ${on ? 'text-ink' : 'text-muted'}`}><ThumbsUp size={14} fill={on ? 'currentColor' : 'none'} /> Helpful · {x.helpful + (on ? 1 : 0)}</button>}
        </article>) })}</div>
      <p className="text-mini text-muted mt-2">Your reviews stay on this device.</p>
    </section>
  )
}
