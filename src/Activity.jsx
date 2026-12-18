// Activity.jsx — /activity (owner: you builder). Friends' check-ins and clips, deals at places you saved, saved places that just opened.
// Wording is always "checked in". Rows sit in surface cards, newest first, a gold dot marks what you have not opened.
import { useRef } from 'react'
import { useApp } from './store'
import { Thumb, Avatar, Title, Section, Icon, Empty, DealLine, useQuery, Button } from './ui'
import { byId, item, person, getActivity } from './api'
import { Requests } from './Friends'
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
    case 'rated': return <>{who} left a note about {place}</>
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
      <button onClick={open} data-row={g.kind} data-unread={unread || undefined} className="relative w-full flex items-center gap-3 pl-4 pr-3 py-2.5 text-left min-h-[68px]">
        {unread && <span data-testid="unread-dot" className="absolute left-1 top-1/2 -mt-1 w-2 h-2 rounded-full bg-gold" aria-label="unread" />}
        {g.kind === 'opened'
          ? <span className="w-10 h-10 rounded-full bg-bg grid place-items-center shrink-0"><span className="w-2.5 h-2.5 rounded-full bg-neon" /></span>
          : <span className="relative w-10 h-10 shrink-0">
              {people.slice(0, 2).map((id, k) => { const p = person(id); return <span key={id} className={`absolute ${people.length > 1 ? (k ? 'right-0 bottom-0' : 'left-0 top-0') : 'inset-0'}`}><Avatar name={p.name} color={p.color} size={people.length > 1 ? 28 : 40} ring={people.length > 1} /></span> })}
            </span>}
        <span className="flex-1 min-w-0">
          <span className="block text-ui leading-snug">{sentence(g)} <span className="text-muted whitespace-nowrap">· {ago(g.mins)}</span></span>
          {g.kind === 'opened' && <span className="block text-cap text-neon mt-0.5">{g.label}</span>}
          {g.kind !== 'opened' && <span className="block text-cap text-muted mt-0.5 truncate">{byId[g.placeId].street}</span>}
        </span>
        <span ref={thumb} className="shrink-0 w-12 h-12 rounded-md overflow-hidden"><Thumb placeId={g.placeId} itemId={g.itemId} cls="w-12 h-12" round="" /></span>
      </button>
    </li>)
}

function DealRow({ id }) {
  const { openPlace } = useApp(), r = byId[id]
  return (
    <li><button onClick={() => openPlace(id)} className="w-full flex items-center gap-3 px-4 py-2.5 text-left min-h-[68px]">
      <Thumb placeId={id} cls="w-12 h-12" round="rounded-md" />
      <span className="flex-1 min-w-0"><span className="block text-ui font-bold truncate">{r.name}</span><DealLine place={r} prefix="" className="!text-cap !leading-snug mt-0.5 !items-start" /><span className="block text-mini text-muted mt-0.5">Yours when you check in here</span></span>
      <Icon.ChevronRight size={16} color="var(--color-muted)" />
    </button></li>)
}

const Group = ({ title, testid, children }) => (
  <section className="mt-6" data-testid={testid}><Section title={title} /><ul className="mt-2.5 mx-5 rounded-lg bg-surface divide-y divide-hair overflow-hidden">{children}</ul></section>)

export default function Activity() {
  const { s, markRead, go, visited } = useApp()
  const { items, unread, loaded } = useActivityFeed()
  const friends = on(s.friends).length
  const fresh = collapse(items.filter(a => a.mins < 1440)), earlier = collapse(items.filter(a => a.mins >= 1440))
  const deals = on(s.savedPlaces).filter(id => byId[id]?.firstVisit && !visited(id))
  return (
    <div className="screen pb-12">
      <Title right={<button disabled={!unread} onClick={() => { markRead(items.map(a => a.id)); buzz(5) }} className="btn-tertiary disabled:opacity-40 disabled:no-underline">Mark all read</button>}><button onClick={() => go('friends')} aria-label="back to Friends" className="inline-flex items-center gap-1 min-h-11 min-w-11 -ml-1 px-1 text-cap font-bold text-muted"><Icon.Back size={16} />Friends</button><br />Activity</Title>
      <Requests />
      {deals.length > 0 && <Group title="Deals at places you saved" testid="group-deals">{deals.map(id => <DealRow key={id} id={id} />)}</Group>}
      {fresh.length > 0 && <Group title="New" testid="group-new">{fresh.map(g => <Row key={g.key} g={g} />)}</Group>}
      {earlier.length > 0 && <Group title="Earlier" testid="group-earlier">{earlier.map(g => <Row key={g.key} g={g} />)}</Group>}
      {loaded && friends > 0 && items.length === 0 && deals.length === 0 && <Empty title="Nothing new yet" text="When your friends check in or post a clip, it shows up here." action={<Button variant="outline" size="md" className="mt-5" onClick={() => go('discover')}>Discover places</Button>} />}
      {friends === 0 && items.length === 0 && deals.length === 0 && <Empty title="No one to follow along with yet" text="Follow friends and you will see where they check in." action={<Button variant="outline" size="md" className="mt-5" onClick={() => go('friends')}>Find friends</Button>} />}
    </div>
  )
}
