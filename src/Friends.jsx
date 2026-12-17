// Friends.jsx — friend helpers + friend sheets (owner: you builder).
//   setSheet({ type: 'friend', id })            a friend: their go-to, recent check-ins, plate together
//   setSheet({ type: 'pickplace', id })          where to build a plate with that friend
//   setSheet({ type: 'pickfriend', placeId })    which friend to build a plate with at this place
import { ChevronRight, Users, Hand, Check } from 'lucide-react'
import { useApp } from './store'
import { Avatar, AvatarStack, Thumb, Sheet, Button } from './ui'
import { PEOPLE, person, byId, item, friendsWhoWent } from './api'
import { success } from './fx'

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

function FriendSheet({ sheet, onClose }) {
  const { s, addFriend, setSheet, say, openPlace } = useApp()
  const p = person(sheet.id); if (!p) return null
  const on = !!s.friends[p.id]
  const go = item(p.goTo.placeId, p.goTo.itemId)
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar name={p.name} color={p.color} size={56} />
        <div className="flex-1 min-w-0"><div className="text-ui font-bold">{p.name}</div><div className="text-cap text-muted">@{p.handle} · goes to {byId[p.most.placeId].name} a lot</div></div>
        <Button size="md" variant={on ? 'outline' : 'primary'} onClick={() => { if (!on) { addFriend(p.id); say(`You follow ${p.name} now`); success() } }}>{on ? <><Check size={15} strokeWidth={3} />Following</> : 'Follow'}</Button>
      </div>
      {go && <button onClick={() => { onClose(); openPlace(p.goTo.placeId, { dish: p.goTo.itemId }) }} className="mt-4 w-full rounded-md bg-bg p-3 flex items-center gap-3 text-left">
        <Thumb placeId={p.goTo.placeId} itemId={p.goTo.itemId} cls="w-14 h-14" />
        <span className="flex-1 min-w-0"><span className="eyebrow">Their go-to</span><span className="block text-ui font-semibold truncate">{go.name}</span><span className="block text-cap text-muted truncate">{byId[p.goTo.placeId].name}</span></span>
        <ChevronRight size={18} className="text-muted" />
      </button>}
      <div className="mt-4 eyebrow">Recent check-ins</div>
      <ul className="mt-1">{p.recent.map(([pl, it, when]) => { const d = item(pl, it); return d ? (
        <li key={pl + it}><button onClick={() => { onClose(); openPlace(pl, { dish: it }) }} className="w-full flex items-center gap-3 py-2 text-left min-h-11">
          <Thumb placeId={pl} itemId={it} cls="w-11 h-11" /><span className="flex-1 min-w-0"><span className="block text-ui truncate">{byId[pl].name}</span><span className="block text-cap text-muted truncate">Got the {d.name.toLowerCase()}</span></span><span className="text-cap text-muted">{when}</span>
        </button></li>) : null })}</ul>
      <Button full className="mt-3" icon={<Users size={19} />} onClick={() => setSheet({ type: 'pickplace', id: p.id })} data-testid="plate-with">Plate with {p.name}</Button>
    </Sheet>)
}

function PickPlaceSheet({ sheet, onClose }) {
  const { openPlace, setPlate } = useApp()
  const p = person(sheet.id); if (!p) return null
  const places = [...new Set([p.goTo.placeId, p.most.placeId, ...p.recent.map(x => x[0])])].map(x => byId[x]).filter(r => r && r.menu.length > 2 && r.category === 'food')
  return (
    <Sheet title={`Where with ${p.name}?`} onClose={onClose}>
      <p className="text-ui text-soft">You both swipe the same menu and see what you both want to try.</p>
      <ul className="mt-2">{places.map(r => (
        <li key={r.id}><button onClick={() => { onClose(); openPlace(r.id); setTimeout(() => setPlate(true, p.id, r.id), 480) }} className="w-full flex items-center gap-3 py-2.5 text-left" data-testid="plate-place">
          <Thumb placeId={r.id} cls="w-12 h-12" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.cuisine} · {r.hood}</span></span><Hand size={18} className="text-gold" />
        </button></li>))}</ul>
    </Sheet>)
}

function PickFriendSheet({ sheet, onClose }) {
  const { s, setPlate, setSheet } = useApp()
  const mine = myFriends(s), r = byId[sheet.placeId]
  return (
    <Sheet title={`Plate at ${r.name} with…`} onClose={onClose}>
      {mine.length === 0 ? <p className="text-ui text-soft">Follow a friend first, then you can swipe a menu together.</p> : (
        <ul>{mine.map(p => (
          <li key={p.id}><button onClick={() => { onClose(); setTimeout(() => setPlate(true, p.id, r.id), 240) }} className="w-full flex items-center gap-3 py-2.5 text-left min-h-11" data-testid="plate-friend">
            <Avatar name={p.name} color={p.color} size={44} /><span className="flex-1 text-ui font-semibold">{p.name}</span>
            {friendsAt(s, r.id).some(f => f.id === p.id) && <span className="text-cap text-muted">has been here</span>}<ChevronRight size={18} className="text-muted" />
          </button></li>))}</ul>)}
      <button onClick={() => setSheet({ type: 'invite' })} className="btn-tertiary w-full mt-2">Invite someone new</button>
    </Sheet>)
}

export const FRIEND_SHEETS = { friend: FriendSheet, pickplace: PickPlaceSheet, pickfriend: PickFriendSheet }
