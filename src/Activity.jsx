// Activity.jsx — /activity (owner: you builder). Ordering removed by foundation; not restyled yet.
import { useRef, useState } from 'react'
import { Check, X, Search, Store, Link2, Heart } from 'lucide-react'
import { useApp } from './store'
import { Thumb, Avatar, Title, Section, Stars, useQuery, Button } from './ui'
import { byId, item, person, getActivity, getRequests, searchPeople } from './api'
import { buzz } from './fx'

const on = o => Object.keys(o).filter(k => o[k]).sort()

// Shared by the Activity screen and the nav dot, so both read the same rows.
export function useActivityFeed() {
  const { s, now } = useApp()
  const key = ['activity', on(s.friends), on(s.savedPlaces), s.posts[0]?.id || 0, Math.floor(now / 15)]
  const { data } = useQuery(key, () => getActivity({ friends: s.friends, savedPlaces: s.savedPlaces, posts: s.posts, now }))
  // Dishes you sent to friends (simulated outbox) show as your own "sent" rows. They never count as unread.
  const sent = s.outbox.map(o => ({ id: o.id, kind: 'sent', who: o.to, placeId: o.placeId, itemId: o.itemId, note: o.note, mins: Math.max(0, Math.round((Date.now() - o.ts) / 60000)) }))
  const items = data ? [...sent, ...data].sort((a, b) => a.mins - b.mins) : []
  return { items, unread: items.filter(a => a.kind !== 'sent' && !s.read[a.id]).length, loaded: !!data }
}

const ago = m => (m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`)
// Same kind about the same place collapses into one row: "Maria +2 checked in at Slice Brothers".
function collapse(items) {
  const out = [], by = {}
  for (const a of items) {
    const k = ['checkedin', 'posted', 'rated'].includes(a.kind) ? `${a.kind}:${a.placeId}` : a.id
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
    case 'checkedin': return <>{who} checked in at {place}</>
    case 'posted': return more ? <>{who} posted clips from {place}</> : <>{who} posted a clip of {it.name}</>
    case 'rated': return <>{who} rated {place}</>
    case 'likes': { const n = g.others.length; return <><b className="font-semibold">{p?.name}{n ? ` +${n}` : ''}</b> liked your clip of {it.name}</> }
    case 'sent': return <>You sent <b className="font-semibold">{p?.name}</b> {it.name}{g.note ? ` ${g.note}` : ''}</>
    case 'opened': return <>{place}, a place you saved, just opened</>
    default: return null
  }
}

function Row({ g }) {
  const { s, markRead, openPlace } = useApp()
  const thumb = useRef(null)
  const ids = g.items.map(a => a.id), unread = g.kind !== 'sent' && ids.some(i => !s.read[i])
  const people = g.kind === 'likes' ? [g.who, ...g.others] : g.items.map(a => a.who)
  const open = () => {
    markRead(ids)
    if (g.kind === 'rated') { openPlace(g.placeId, { dish: g.itemId }); setTimeout(() => document.getElementById('reviews')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 420); return }
    openPlace(g.placeId, { dish: g.itemId, from: thumb.current })
  }
  return (
    <li>
      <button onClick={open} data-row={g.kind} data-unread={unread || undefined} className="relative w-full flex items-center gap-3 pl-5 pr-4 py-2.5 text-left">
        {unread && <span data-testid="unread-dot" className="absolute left-1.5 top-1/2 -mt-1 w-2 h-2 rounded-full bg-gold" aria-label="unread" />}
        {g.kind === 'opened'
          ? <span className="w-10 h-10 rounded-full bg-surface grid place-items-center shrink-0"><Store size={18} className="text-neon" /></span>
          : <span className="relative w-10 h-10 shrink-0">
              {people.slice(0, 2).map((id, k) => { const p = person(id); return <span key={id} className={`absolute ${people.length > 1 ? (k ? 'right-0 bottom-0' : 'left-0 top-0') : 'inset-0'}`}><Avatar name={p.name} color={p.color} size={people.length > 1 ? 28 : 40} ring={people.length > 1} /></span> })}
            </span>}
        <span className="flex-1 min-w-0">
          <span className="block text-ui leading-snug">{sentence(g)}{g.kind === 'likes' && <Heart size={13} className="inline ml-1 -mt-0.5 text-gold" fill="currentColor" />} <span className="text-muted whitespace-nowrap">· {ago(g.mins)}</span></span>
          {g.kind === 'rated' && <span className="mt-1 flex items-center gap-2 text-cap text-muted"><Stars n={g.stars} size={11} /><span className="truncate">“{g.text}”</span></span>}
          {g.kind === 'opened' && <span className="block text-cap text-muted mt-0.5">{g.label}</span>}
        </span>
        <span ref={thumb} className="shrink-0 w-12 h-12 rounded-sm overflow-hidden"><Thumb placeId={g.placeId} itemId={g.itemId} cls="w-12 h-12" /></span>
      </button>
    </li>)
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
          <Button size="md" onClick={() => decide(id, true)} aria-label={`accept ${p.name}`}>Accept</Button>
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

export default function Activity() {
  const { s, markRead, go } = useApp()
  const { items, unread, loaded } = useActivityFeed()
  const friends = on(s.friends).length
  const fresh = collapse(items.filter(a => a.mins < 1440)), earlier = collapse(items.filter(a => a.mins >= 1440))
  return (
    <div className="screen pb-10">
      <Title right={<button disabled={!unread} onClick={() => { markRead(items.map(a => a.id)); buzz(5) }} className="btn-tertiary disabled:opacity-40 disabled:no-underline">Mark all read</button>}><button onClick={() => go('you')} aria-label="back to You" className="inline-flex items-center gap-1 min-h-11 min-w-11 -ml-1 px-1 text-cap font-bold text-muted">‹ You</button><br />Activity</Title>
      <Requests />
      {fresh.length > 0 && <section className="mt-6" data-testid="group-new"><Section title="New" /><ul className="mt-1 stagger">{fresh.map(g => <Row key={g.key} g={g} />)}</ul></section>}
      {earlier.length > 0 && <section className="mt-6" data-testid="group-earlier"><Section title="Earlier" /><ul className="mt-1 stagger">{earlier.map(g => <Row key={g.key} g={g} />)}</ul></section>}
      {loaded && friends > 0 && items.length === 0 && <p className="px-4 mt-6 text-cap text-muted">Nothing new from your people yet.</p>}
      {friends === 0 && items.length === 0 && <p className="px-4 mt-6 text-cap text-muted">Follow friends and you'll see where they check in here.</p>}
      <FindPeople />
    </div>
  )
}
