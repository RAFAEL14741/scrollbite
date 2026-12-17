// Friends.jsx — friend helpers + friend sheets (owner: you builder).
//   setSheet({ type: 'friend', id })            a friend's page: go-to spots, recent check-ins, follow
// Also exports <Requests /> and <FindPeople /> (shown on You and Activity).
//   setSheet({ type: 'pickplace', id })          where to build a plate with that friend
//   setSheet({ type: 'pickfriend', placeId })    which friend to build a plate with at this place
import { useState } from 'react'
import { useApp } from './store'
import { Avatar, AvatarStack, Thumb, Sheet, Button, Icon, Section, useQuery, PlaceName } from './ui'
import { PEOPLE, person, byId, item, friendsWhoWent, getRequests, searchPeople } from './api'
import { success, buzz } from './fx'

export const myFriends = s => PEOPLE.filter(p => s.friends[p.id])
// Friends who checked in at a place.
export const friendsAt = (s, placeId) => friendsWhoWent(placeId, s.friends).map(c => c.person)
// What a friend would swipe right on at a place. Simulated (real version = their own swipes, synced).
export const friendPicks = (p, r) => {
  const ids = new Set()
  if (p.goTo.placeId === r.id) ids.add(p.goTo.itemId)
  p.recent.forEach(([pl, it]) => { if (pl === r.id) ids.add(it) })
  r.menu.forEach(m => { let h = 0; for (const c of p.id + m.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; if (h % 3 === 0) ids.add(m.id) })
  if (ids.size < 2) r.menu.slice(0, 2).forEach(m => ids.add(m.id))
  return r.menu.filter(m => ids.has(m.id))
}
// Friends' reactions on a feed clip. SIMULATED (a stable hash of friend + clip) until reactions sync.
const RX = ['🔥', '😋', '🤤', '💯']
export const friendReactions = (frs, fid) => frs.map(p => { let h = 7; for (const c of p.id + fid) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 4 === 3 ? null : { p, e: RX[h % 4] } }).filter(Boolean)
export const Stack = ({ people, size = 24, max = 3 }) => <AvatarStack people={people} size={size} max={max} />

// "Where" line for a place: "Pizza · Frankford Ave".
const where = r => `${r.cuisine} · ${r.street}`

function FriendSheet({ sheet, onClose }) {
  const { s, addFriend, setSheet, say, openPlace } = useApp()
  const p = person(sheet.id); if (!p) return null
  const on = !!s.friends[p.id], fav = byId[p.most.placeId]
  const go = item(p.goTo.placeId, p.goTo.itemId), goPlace = byId[p.goTo.placeId]
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="flex items-center gap-3.5">
        <Avatar name={p.name} color={p.color} size={60} />
        <div className="flex-1 min-w-0"><div className="display text-t4 truncate">{p.name}</div><div className="text-cap text-muted break-all">@{p.handle}</div></div>
        <Button size="md" variant={on ? 'outline' : 'primary'} aria-pressed={on} onClick={() => { if (!on) { addFriend(p.id); say(`You follow ${p.name} now`); success() } }}>{on ? <><Icon.Check size={15} />Following</> : 'Follow'}</Button>
      </div>
      <p className="mt-3 text-ui text-soft">Goes to <b className="font-semibold text-ink">{fav.name}</b> a lot.</p>
      {go && <>
        <div className="mt-5 eyebrow">Their go-to spot</div>
        <button onClick={() => { onClose(); openPlace(p.goTo.placeId, { dish: p.goTo.itemId }) }} className="mt-2 w-full rounded-lg bg-bg p-2.5 flex items-center gap-3 text-left min-h-[72px]">
          <Thumb placeId={p.goTo.placeId} itemId={p.goTo.itemId} cls="w-14 h-14" round="rounded-md" />
          <span className="flex-1 min-w-0"><PlaceName place={goPlace} as="span" size="sm" className="block truncate !text-[16px] !leading-[20px]" /><span className="block text-cap text-soft truncate mt-0.5">Gets the {go.name.toLowerCase()}</span></span>
          <Icon.ChevronRight size={18} className="text-muted shrink-0" />
        </button></>}
      <div className="mt-5 eyebrow">Recent check-ins</div>
      <ul className="mt-1 divide-y divide-hair">{p.recent.map(([pl, it, when]) => { const d = item(pl, it); return d ? (
        <li key={pl + it}><button onClick={() => { onClose(); openPlace(pl, { dish: it }) }} className="w-full flex items-center gap-3 py-2.5 text-left min-h-[60px]">
          <Thumb placeId={pl} itemId={it} cls="w-11 h-11" round="rounded-md" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{byId[pl].name}</span><span className="block text-cap text-muted truncate">{byId[pl].street}</span></span><span className="text-cap text-muted shrink-0">{when}</span>
        </button></li>) : null })}</ul>
      <Button full variant="outline" className="mt-4" icon={<Icon.Friends size={19} />} onClick={() => setSheet({ type: 'pickplace', id: p.id })} data-testid="plate-with">Plate with {p.name}</Button>
    </Sheet>)
}

function PickPlaceSheet({ sheet, onClose }) {
  const { openPlace, setPlate } = useApp()
  const p = person(sheet.id); if (!p) return null
  const places = [...new Set([p.goTo.placeId, p.most.placeId, ...p.recent.map(x => x[0])])].map(x => byId[x]).filter(r => r && r.menu.length > 2 && r.category === 'food')
  return (
    <Sheet title={`Which place, with ${p.name}?`} onClose={onClose}>
      <p className="text-ui text-soft">You both swipe the same menu and see what you both want to try. It is a cost preview only.</p>
      <ul className="mt-2 divide-y divide-hair">{places.map(r => (
        <li key={r.id}><button onClick={() => { onClose(); openPlace(r.id); setTimeout(() => setPlate(true, p.id, r.id), 480) }} className="w-full flex items-center gap-3 py-2.5 text-left min-h-[64px]" data-testid="plate-place">
          <Thumb placeId={r.id} cls="w-12 h-12" round="rounded-md" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{where(r)}</span></span><Icon.ChevronRight size={18} className="text-muted shrink-0" />
        </button></li>))}</ul>
    </Sheet>)
}

function PickFriendSheet({ sheet, onClose }) {
  const { s, setPlate, setSheet } = useApp()
  const mine = myFriends(s), r = byId[sheet.placeId]
  return (
    <Sheet title={`Plate at ${r.name} with…`} onClose={onClose}>
      {mine.length === 0 ? <p className="text-ui text-soft">Follow a friend first, then you can swipe a menu together.</p> : (
        <ul className="divide-y divide-hair">{mine.map(p => (
          <li key={p.id}><button onClick={() => { onClose(); setTimeout(() => setPlate(true, p.id, r.id), 240) }} className="w-full flex items-center gap-3 py-2.5 text-left min-h-[60px]" data-testid="plate-friend">
            <Avatar name={p.name} color={p.color} size={44} /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold">{p.name}</span>{friendsAt(s, r.id).some(f => f.id === p.id) && <span className="block text-cap text-muted">Has been here</span>}</span><Icon.ChevronRight size={18} className="text-muted shrink-0" />
          </button></li>))}</ul>)}
      <button onClick={() => setSheet({ type: 'invite' })} className="btn-tertiary w-full mt-2">Invite someone new</button>
    </Sheet>)
}

// A person row. Tap the row = their page. Right side = Follow / Following.
export function PersonRow({ p, right, sub }) {
  const { setSheet } = useApp()
  return (
    <li className="flex items-center gap-1 px-5">
      <button onClick={() => setSheet({ type: 'friend', id: p.id })} className="flex items-center gap-3 flex-1 min-w-0 min-h-[60px] text-left" aria-label={`${p.name}, open page`}>
        <Avatar name={p.name} color={p.color} size={44} />
        <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{p.name}</span><span className="block text-cap text-muted truncate">{sub || `Goes to ${byId[p.most.placeId].name}`}</span></span>
      </button>
      {right}
    </li>)
}

// Friend requests: shown on Activity, and only when there are some.
export function Requests() {
  const { s, set, addFriend, say } = useApp()
  const { data } = useQuery(['requests'], getRequests)
  const list = (data || []).filter(id => !s.reqs[id] && !s.friends[id])
  if (!list.length) return null
  const decide = (id, yes) => { set('reqs', o => ({ ...o, [id]: yes ? 'accepted' : 'declined' })); if (yes) { addFriend(id); say(`You and ${person(id).name} follow each other now`) } buzz(6) }
  return (
    <section className="mt-5" data-testid="requests">
      <Section title="Asking to follow you" />
      <ul className="mt-2 mx-5 rounded-lg bg-surface py-1 divide-y divide-hair">{list.map(id => { const p = person(id); return (
        <li key={id} className="flex items-center gap-2 pl-3 pr-2 min-h-[64px]">
          <Avatar name={p.name} color={p.color} size={44} />
          <span className="flex-1 min-w-0 pl-1"><span className="block text-ui font-semibold truncate">{p.name}</span><span className="block text-cap text-muted truncate">@{p.handle}</span></span>
          <Button size="md" variant="outline" className="shrink-0 max-[359px]:!px-2.5" onClick={() => decide(id, true)} aria-label={`accept ${p.name}`}>Accept</Button>
          <button onClick={() => decide(id, false)} className="w-11 h-11 grid place-items-center text-muted" aria-label={`decline ${p.name}`}><Icon.Close size={17} /></button>
        </li>) })}</ul>
    </section>)
}

// Find and follow people (on You).
export function FindPeople() {
  const { s, set, addFriend, say, setSheet } = useApp()
  const [q, setQ] = useState('')
  const { data } = useQuery(['people', q.trim().toLowerCase()], () => searchPeople(q))
  const list = (data || []).filter(p => q.trim() || !s.friends[p.id]).slice(0, q.trim() ? 6 : 3)
  const add = p => { addFriend(p.id); set('reqs', o => (o[p.id] ? o : { ...o, [p.id]: 'accepted' })); buzz(6); say(`You follow ${p.name} now`) }
  return (
    <div data-testid="find-people">
      <div className="field mx-5 flex items-center gap-2.5 h-12 rounded-md px-3.5">
        <Icon.Search size={19} color="var(--color-muted)" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find people by name" aria-label="find people by name" className="flex-1 min-w-0 h-12 bg-transparent outline-none text-ui" autoCapitalize="none" autoCorrect="off" />
        {q && <button onClick={() => setQ('')} aria-label="clear people search" className="w-11 h-11 -mr-3 grid place-items-center text-muted"><Icon.Close size={16} /></button>}
      </div>
      {list.length === 0 && <p className="px-5 mt-3 text-cap text-muted">{q.trim() ? `No one goes by "${q.trim()}". Try a first name.` : 'You follow everyone nearby so far.'}</p>}
      <ul className="mt-1" key={q.trim()}>{list.map(p => { const f = !!s.friends[p.id]; return (
        <PersonRow key={p.id} p={p} right={<Button size="md" variant="outline" disabled={f} onClick={() => add(p)} aria-label={f ? `${p.name} followed` : `follow ${p.name}`} className="shrink-0">{f ? <><Icon.Check size={14} />Following</> : 'Follow'}</Button>} />) })}</ul>
      <button onClick={() => setSheet({ type: 'invite' })} className="mx-5 !px-0 mt-1 btn-tertiary inline-flex items-center gap-1.5"><Icon.Share size={15} /> Invite someone with a link</button>
    </div>)
}

export const FRIEND_SHEETS = { friend: FriendSheet, pickplace: PickPlaceSheet, pickfriend: PickFriendSheet }
