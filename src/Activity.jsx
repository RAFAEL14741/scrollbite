import { useRef, useState } from 'react'
import { Check, X, Search, Tag, Store, RotateCcw, Link2, Heart } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Avatar, Title, Section, Rating, Stars, useQuery, when } from './ui'
import { byId, item, person, getActivity, getRequests, getTrending, searchPeople, dealFor } from './api'
import { openState } from './hours'
import { buzz } from './fx'

const on = o => Object.keys(o).filter(k => o[k]).sort()

// Shared by the Activity screen and the nav dot, so both read the same rows.
export function useActivityFeed() {
  const { s, now } = useApp()
  const key = ['activity', on(s.friends), on(s.savedPlaces), s.posts[0]?.id || 0, Math.floor(now / 15)]
  const { data, slow } = useQuery(key, () => getActivity({ friends: s.friends, savedPlaces: s.savedPlaces, posts: s.posts, now }))
  // Dishes you sent to friends (simulated outbox) show as your own "sent" rows. They never count as unread.
  const sent = s.outbox.map(o => ({ id: o.id, kind: 'sent', who: o.to, placeId: o.placeId, itemId: o.itemId, note: o.note, mins: Math.max(0, Math.round((Date.now() - o.ts) / 60000)) }))
  const items = data ? [...sent, ...data].sort((a, b) => a.mins - b.mins) : []
  return { items, unread: items.filter(a => a.kind !== 'sent' && !s.read[a.id]).length, loaded: !!data, slow }
}

const ago = m => (m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`)
// Same kind about the same place collapses into one row: "Maria +2 ordered from Slice Brothers".
function collapse(items) {
  const out = [], by = {}
  for (const a of items) {
    const k = ['ordered', 'posted', 'rated'].includes(a.kind) ? `${a.kind}:${a.placeId}` : a.id
    if (by[k]) by[k].items.push(a)
    else { by[k] = { ...a, key: k, items: [a] }; out.push(by[k]) }
  }
  return out
}

function sentence(g) {
  const r = byId[g.placeId], it = item(g.placeId, g.itemId), p = person(g.who), more = g.items.length - 1
  const who = <b className="font-semibold">{p?.name}{more > 0 ? ` +${more}` : ''}</b>
  const place = <b className="font-semibold">{r.name}</b>
  switch (g.kind) {
    case 'ordered': return more ? <>{who} ordered from {place}</> : <>{who} ordered {it.name} from {place}</>
    case 'posted': return more ? <>{who} posted videos from {place}</> : <>{who} posted a video of {it.name}</>
    case 'rated': return <>{who} rated {place}</>
    case 'likes': { const n = g.others.length; return <><b className="font-semibold">{p?.name}{n ? ` +${n}` : ''}</b> liked your video of {it.name}</> }
    case 'sent': return <>You sent <b className="font-semibold">{p?.name}</b> {it.name}{g.note ? ` ${g.note}` : ''}</>
    case 'deal': return <>{place}, a place you saved, has {g.deal} this week</>
    case 'opened': return <>{place}, a place you saved, just opened</>
    default: return null
  }
}

function Row({ g }) {
  const { s, markRead, openRestaurant } = useApp()
  const thumb = useRef(null)
  const ids = g.items.map(a => a.id), unread = g.kind !== 'sent' && ids.some(i => !s.read[i])
  const people = g.kind === 'likes' ? [g.who, ...g.others] : g.items.map(a => a.who)
  const open = () => {
    markRead(ids)
    if (g.kind === 'rated') { openRestaurant(g.placeId, { dish: g.itemId }); setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 420); return }
    openRestaurant(g.placeId, { dish: g.itemId, from: thumb.current })
  }
  const Ic = g.kind === 'deal' ? Tag : Store
  return (
    <li>
      <button onClick={open} data-row={g.kind} data-unread={unread || undefined} className="relative w-full flex items-center gap-3 pl-5 pr-4 py-2.5 text-left">
        {unread && <span data-testid="unread-dot" className="absolute left-1.5 top-1/2 -mt-1 w-2 h-2 rounded-full bg-accent" aria-label="unread" />}
        {['deal', 'opened'].includes(g.kind)
          ? <span className="w-10 h-10 rounded-full bg-surface grid place-items-center shrink-0"><Ic size={18} className={g.kind === 'opened' ? 'text-open' : 'text-ink'} /></span>
          : <span className="relative w-10 h-10 shrink-0">
              {people.slice(0, 2).map((id, k) => { const p = person(id); return <span key={id} className={`absolute ${people.length > 1 ? (k ? 'right-0 bottom-0' : 'left-0 top-0') : 'inset-0'}`}><Avatar name={p.name} color={p.color} cls={`${people.length > 1 ? 'w-7 h-7 text-[13px] ring-2 ring-bg' : 'w-10 h-10 text-[17px]'}`} /></span> })}
            </span>}
        <span className="flex-1 min-w-0">
          <span className="block text-ui leading-snug">{sentence(g)}{g.kind === 'likes' && <Heart size={13} className="inline ml-1 -mt-0.5 text-accent" fill="currentColor" />} <span className="text-muted whitespace-nowrap">· {ago(g.mins)}</span></span>
          {g.kind === 'rated' && <span className="mt-1 flex items-center gap-2 text-cap text-muted"><Stars n={g.stars} size={11} /><span className="truncate">“{g.text}”</span></span>}
          {g.kind === 'opened' && <span className="block text-cap text-muted mt-0.5">{g.label}</span>}
        </span>
        <span ref={thumb} className="shrink-0 w-12 h-12 rounded-sm overflow-hidden"><Thumb placeId={g.placeId} itemId={g.itemId} cls="w-12 h-12" /></span>
      </button>
    </li>)
}

export function YourOrder({ o }) {
  const { s, markPicked, reorder, setSheet, openRestaurant, say } = useApp()
  const r = byId[o.placeId], n = o.lines.reduce((a, l) => a + l.qty, 0) || o.items.length
  const picked = o.status === 'picked'
  const mine = (s.reviews[o.placeId] || []).find(x => x.ts >= o.ts)
  return (
    <section className="mx-4 tile" data-testid="your-order" aria-label="Your order">
      <div className="flex items-center justify-between">
        <span className="eyebrow">Your order</span>
        <span data-testid="order-status" className={`chip !h-7 ${picked ? 'on' : ''}`}>{picked ? <Check size={13} strokeWidth={3} /> : <span className="w-1.5 h-1.5 rounded-full bg-accent" />}{picked ? 'Picked up' : 'Sent'}</span>
      </div>
      <button onClick={() => openRestaurant(o.placeId)} className="mt-3 w-full flex items-center gap-3 text-left">
        <Thumb placeId={o.placeId} itemId={o.lines[0]?.id} cls="w-14 h-14" />
        <span className="min-w-0"><span className="block display text-t3 truncate">{r.name}</span><span className="block text-cap text-muted">{n} item{n === 1 ? '' : 's'} · ${o.total} · {when(o.ts)}</span></span>
      </button>
      <div className="mt-3 flex items-center gap-2 text-mini font-semibold" aria-hidden>
        <span className="text-ink">Sent</span>
        <span className="flex-1 h-[3px] rounded-full bg-surface overflow-hidden"><span className="block h-full bg-accent origin-left transition-transform duration-300" style={{ transform: `scaleX(${picked ? 1 : 0.5})` }} /></span>
        <span className={picked ? 'text-ink' : 'text-muted'}>Picked up</span>
      </div>
      {!picked ? (
        <div className="mt-3 flex gap-2">
          <button onClick={() => { markPicked(o.id); buzz(10); say('Marked as picked up') }} className="btn btn-primary flex-1">Mark picked up</button>
          <button onClick={() => reorder(o)} className="btn btn-secondary" aria-label="Reorder"><RotateCcw size={17} /> Reorder</button>
        </div>
      ) : (<>
        {mine
          ? <div className="mt-3 flex items-center gap-2 text-cap text-muted">You rated it <Stars n={mine.stars} /></div>
          : <div className="mt-3 rounded-sm bg-surface pl-3 pr-1 py-1 flex items-center gap-2" data-testid="rate-it">
              <span className="flex-1 text-ui font-semibold">Rate it</span>
              <span className="flex" role="group" aria-label={`Rate ${r.name}`}>{[1, 2, 3, 4, 5].map(k => <button key={k} aria-label={`rate ${k} star${k > 1 ? 's' : ''}`} onClick={() => setSheet({ type: 'review', placeId: o.placeId, stars: k })} className="w-10 h-10 grid place-items-center"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="none" stroke="var(--color-gold)" strokeWidth="1.6" /></svg></button>)}</span>
            </div>}
        <button onClick={() => reorder(o)} className="btn btn-secondary w-full mt-2"><RotateCcw size={17} /> Reorder</button>
      </>)}
    </section>)
}

function Requests() {
  const { s, set, addFriend, say } = useApp()
  const { data } = useQuery(['requests'], getRequests)
  const list = (data || []).filter(id => !s.reqs[id] && !s.friends[id])
  if (!list.length) return null
  const decide = (id, yes) => { set('reqs', o => ({ ...o, [id]: yes ? 'accepted' : 'declined' })); if (yes) { addFriend(id); say(`You and ${person(id).name} follow each other now`) } buzz(6) }
  return (
    <section className="mt-6" data-testid="requests">
      <Section title={`Requests · ${list.length}`} />
      <ul className="mt-2">{list.map(id => { const p = person(id); return (
        <li key={id} className="flex items-center gap-3 px-4 py-2">
          <Avatar name={p.name} color={p.color} />
          <span className="flex-1 min-w-0 text-ui leading-snug"><b className="font-semibold">{p.name}</b> <span className="text-muted max-[360px]:hidden">@{p.handle}</span><span className="block text-cap text-muted">wants to follow you</span></span>
          <button onClick={() => decide(id, true)} className="btn btn-sm bg-accent text-white" aria-label={`accept ${p.name}`}>Accept</button>
          <button onClick={() => decide(id, false)} className="icon-btn-flat" aria-label={`decline ${p.name}`}><X size={17} /></button>
        </li>) })}</ul>
    </section>)
}

function FindPeople() {
  const { s, set, addFriend, say, setSheet } = useApp()
  const [q, setQ] = useState('')
  const { data } = useQuery(['people', q.trim().toLowerCase()], () => searchPeople(q))
  const list = (data || []).slice(0, q.trim() ? 6 : 3)
  const add = p => { addFriend(p.id); set('reqs', o => (o[p.id] ? o : { ...o, [p.id]: 'accepted' })); buzz(6); say(`You follow ${p.name} now`) }
  return (
    <section className="mt-8" data-testid="find-people">
      <Section title="Find people" action={<button onClick={() => setSheet({ type: 'invite' })} className="btn-tertiary inline-flex items-center gap-1.5"><Link2 size={14} /> Invite link</button>} />
      <div className="field mx-4 mt-3 flex items-center gap-2 h-12 rounded-full bg-surface px-4">
        <Search size={18} className="text-muted shrink-0" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by username" aria-label="search people by username" className="flex-1 min-w-0 bg-transparent outline-none text-ui" autoCapitalize="none" autoCorrect="off" />
        {q && <button onClick={() => setQ('')} aria-label="clear people search" className="w-10 h-10 -mr-3 grid place-items-center text-muted"><X size={16} /></button>}
      </div>
      {list.length === 0 && <p className="px-4 mt-3 text-cap text-muted">No one goes by “{q.trim()}”. Try a first name.</p>}
      <ul className="mt-1 stagger" key={q.trim()}>{list.map(p => { const f = !!s.friends[p.id]; return (
        <li key={p.id} className="flex items-center gap-3 px-4 py-2">
          <Avatar name={p.name} color={p.color} />
          <span className="flex-1 min-w-0"><span className="block text-ui font-semibold">{p.name}</span><span className="block text-cap text-muted truncate">@{p.handle} · goes to {byId[p.most.placeId].name}</span></span>
          <button disabled={f} onClick={() => add(p)} aria-label={f ? `${p.name} added` : `add ${p.name}`} className={`btn btn-sm ${f ? 'text-muted' : 'border border-line text-ink'}`}>{f ? <><Check size={14} /> Added</> : 'Add'}</button>
        </li>) })}</ul>
    </section>)
}

// New user with zero friends: still worth opening.
function Starter() {
  const { s, go, openRestaurant, now, rating } = useApp()
  const { data } = useQuery(['trending'], getTrending)
  const refs = useRef({})
  const saved = on(s.savedPlaces).filter(id => byId[id])
  return (<>
    <section className="mt-6" data-testid="trending">
      <Section title="Trending near you this week" />
      <div className="mt-3 flex gap-3 overflow-x-auto px-4 hide-scroll snap-x snap-mandatory scroll-px-4">
        {(data || []).map(d => { const r = byId[d.placeId]; return (
          <button key={d.id} onClick={() => openRestaurant(d.placeId, { dish: d.id, from: refs.current[d.id] })} className="snap-start shrink-0 w-[168px] text-left rounded-md bg-raised card-shadow p-2.5" data-testid="trend-dish">
            <span ref={el => { refs.current[d.id] = el }} className="block h-[104px] relative rounded-sm overflow-hidden"><Thumb placeId={d.placeId} itemId={d.id} cls="w-full h-full" round="" />
              <span className="absolute left-2 top-2 h-6 px-2.5 rounded-full bg-brown text-white text-mini font-bold tracking-wide grid place-items-center">BESTSELLER</span></span>
            <span className="block mt-2.5 text-ui font-bold leading-tight truncate">{d.name}</span>
            <span className="block text-cap text-muted truncate mt-0.5">{r.name}</span>
            <span className="mt-1 flex items-center justify-between"><Rating v={rating(r.id)} cls="text-ink" />{d.price != null && <span className="display text-[18px] tabular-nums">${d.price}</span>}</span>
          </button>) })}
      </div>
    </section>
    <section className="mt-7" data-testid="saved-places">
      <Section title="Places you saved" />
      {saved.length === 0
        ? <div className="mx-4 mt-2 rounded-md bg-raised card-shadow p-3 flex items-center gap-3"><span className="flex -space-x-3 shrink-0">{['slice', 'griddle', 'sushilane'].filter(id => byId[id]).map(id => <span key={id} className="ring-2 ring-white rounded-full"><Thumb placeId={id} cls="w-11 h-11" /></span>)}</span><span className="flex-1 text-ui font-semibold leading-tight">Save a place</span><button onClick={() => go('discover')} className="btn btn-sm btn-primary">Browse</button></div>
        : <ul className="mt-1">{saved.map(id => { const r = byId[id], deal = dealFor(id, s), st = openState(id, now); return (
            <li key={id}><button onClick={() => openRestaurant(id)} className="w-full flex items-center gap-3 px-4 py-2 text-left">
              <Thumb placeId={id} cls="w-12 h-12" />
              <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{deal ? `${deal.label} this week` : st.open ? st.label : `Opens ${st.opens}`}</span></span>
              {st.open && <span className="inline-flex items-center gap-1.5 text-cap"><span className="w-1.5 h-1.5 rounded-full bg-open" />Open</span>}
            </button></li>) })}</ul>}
    </section>
  </>)
}

export default function Activity() {
  const { s, markRead, go } = useApp()
  const { items, unread, loaded, slow } = useActivityFeed()
  const friends = on(s.friends).length
  const fresh = collapse(items.filter(a => a.mins < 1440)), earlier = collapse(items.filter(a => a.mins >= 1440))
  const order = s.orders[0]
  return (
    <div className="screen pb-10">
      <Title right={<button disabled={!unread} onClick={() => { markRead(items.map(a => a.id)); buzz(5) }} className="btn-tertiary disabled:opacity-40 disabled:no-underline">Mark all read</button>}><button onClick={() => go('profile')} aria-label="back to You" className="inline-flex items-center gap-1 text-cap font-bold text-muted mb-1">‹ You</button><br />Activity</Title>
      <Requests />
      {!loaded && slow && <div className="px-4 mt-6 space-y-3" aria-label="Loading">{[0, 1, 2].map(k => <div key={k} className="h-12 rounded-sm skel" />)}</div>}
      {fresh.length > 0 && <section className="mt-6" data-testid="group-new"><Section title="New" /><ul className="mt-1 stagger">{fresh.map(g => <Row key={g.key} g={g} />)}</ul></section>}
      {earlier.length > 0 && <section className="mt-6" data-testid="group-earlier"><Section title="Earlier" /><ul className="mt-1 stagger">{earlier.map(g => <Row key={g.key} g={g} />)}</ul></section>}
      {loaded && friends > 0 && items.length === 0 && <p className="px-4 mt-6 text-cap text-muted">Nothing new from your people yet.</p>}
      {friends === 0 && items.length === 0 && <p className="px-4 mt-6 text-cap text-muted">Follow friends and you'll see what they order here.</p>}
      <FindPeople />
    </div>
  )
}
