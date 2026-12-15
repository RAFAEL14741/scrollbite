import { Plus, Users, ChevronRight, Hand } from 'lucide-react'
import { useApp } from './store'
import { Avatar, Thumb } from './ui'
import { PEOPLE, person, byId, item } from './api'
import { buzz, success } from './fx'
import { Swap } from './motion'
import { Check } from 'lucide-react'

// ---- shared helpers ----
export const myFriends = s => PEOPLE.filter(p => s.friends[p.id])
// Friends who go to a place (their most-visited, go-to, or a recent order there).
export const friendsAt = (s, placeId) => myFriends(s).filter(p => p.most.placeId === placeId || p.goTo.placeId === placeId || p.recent.some(x => x[0] === placeId))
// What a friend would swipe right on at a place. Simulated for now (real version = their own swipes, synced).
export const friendPicks = (p, r) => {
  const ids = new Set()
  if (p.goTo.placeId === r.id) ids.add(p.goTo.itemId)
  p.recent.forEach(([pl, it]) => { if (pl === r.id) ids.add(it) })
  r.menu.forEach(m => { let h = 0; for (const c of p.id + m.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; if (h % 3 === 0) ids.add(m.id) })
  if (ids.size < 2) r.menu.slice(0, 2).forEach(m => ids.add(m.id))
  return r.menu.filter(m => ids.has(m.id))
}
// Friends' reactions on a feed video. SIMULATED (a stable hash of friend + video) until reactions sync via Supabase.
const RX = ['🔥', '😋', '🤤', '💯']
export const friendReactions = (frs, fid) => frs.map(p => { let h = 7; for (const c of p.id + fid) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 4 === 3 ? null : { p, e: RX[h % 4] } }).filter(Boolean)
// One-line status for a friend: their latest order.
const lastLine = p => { const [pl, it, when] = p.recent[0]; const d = item(pl, it); return d ? { dish: d.name, place: byId[pl].name, when, pl, it } : null }

export const Stack = ({ people, size = 'w-6 h-6 text-[11px]', max = 3 }) => (
  <span className="flex">{people.slice(0, max).map((f, k) => <span key={f.id} style={{ marginLeft: k ? -7 : 0 }}><Avatar name={f.name} color={f.color} cls={`${size} ring-2 ring-white`} /></span>)}</span>
)

// ---- Friends row (top of Explore) ----
export function FriendsRow() {
  const { s, setSheet, go } = useApp()
  const mine = myFriends(s), sug = PEOPLE.filter(p => !s.friends[p.id]).slice(0, 3)
  return (
    <section className="mt-5" data-testid="friends-row" aria-label="Friends">
      <div className="px-4 flex items-baseline justify-between">
        <h2 className="display text-t3">Friends</h2>
        <button onClick={() => go('activity')} className="text-cap font-bold text-accent min-h-8">{mine.length ? 'See all' : 'Find people'}</button>
      </div>
      <div className="mt-2.5 flex gap-4 overflow-x-auto hide-scroll px-4 py-1 scroll-px-4 snap-x">
        <button onClick={() => setSheet({ type: 'invite' })} aria-label="invite a friend" className="snap-start shrink-0 w-[68px] flex flex-col items-center gap-1.5">
          <span className="w-[60px] h-[60px] rounded-full grid place-items-center border-2 border-dashed border-ink/25 text-ink"><Plus size={22} /></span>
          <span className="text-cap font-bold">Invite</span>
        </button>
        {mine.map(p => { const l = lastLine(p); return (
          <button key={p.id} onClick={() => { buzz(5); setSheet({ type: 'friend', id: p.id }) }} aria-label={`${p.name}, ${l ? 'last had ' + l.dish : ''}`} className="snap-start shrink-0 w-[68px] flex flex-col items-center gap-1.5 text-center" data-testid="friend-bubble">
            <span className="relative">
              <span className="block p-[3px] rounded-full bg-accent"><span className="block p-[2px] rounded-full bg-white"><Avatar name={p.name} color={p.color} cls="w-[52px] h-[52px] text-[22px]" /></span></span>
              {l && <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-white"><Thumb placeId={l.pl} itemId={l.it} cls="w-6 h-6" round="rounded-full" /></span>}
            </span>
            <span className="text-cap font-bold truncate w-full">{p.name}</span>
            {l && <span className="-mt-1.5 text-mini text-muted truncate w-full">{l.when}</span>}
          </button>) })}
        {mine.length === 0 && sug.map(p => (
          <button key={p.id} onClick={() => setSheet({ type: 'friend', id: p.id })} aria-label={`${p.name}, suggested`} className="snap-start shrink-0 w-[68px] flex flex-col items-center gap-1.5">
            <span className="p-[3px] rounded-full bg-line"><span className="block p-[2px] rounded-full bg-white"><Avatar name={p.name} color={p.color} cls="w-[52px] h-[52px] text-[22px]" /></span></span>
            <span className="text-cap font-bold truncate w-full">{p.name}</span>
          </button>))}
      </div>
      {mine.length > 0 && (() => { const p = mine[0], l = lastLine(p); return l ? (
        <button onClick={() => setSheet({ type: 'friend', id: p.id })} className="mx-4 mt-2 w-[calc(100%-2rem)] rounded-md bg-surface px-3.5 py-3 flex items-center gap-3 text-left">
          <Thumb placeId={l.pl} itemId={l.it} cls="w-11 h-11" round="rounded-sm" />
          <span className="flex-1 min-w-0"><span className="block text-ui"><b>{p.name}</b> had {l.dish}</span><span className="block text-cap text-muted truncate">{l.place} · {l.when}</span></span>
          <ChevronRight size={18} className="text-muted" />
        </button>) : null })()}
      {mine.length === 0 && <p className="px-4 mt-2 text-cap text-muted">Tap someone to follow them and see what they order.</p>}
    </section>
  )
}

// ---- Friend sheet: what they eat + start a group plate ----
export function FriendSheet({ id, onClose, Sheet }) {
  const { s, addFriend, setSheet, say, openRestaurant } = useApp()
  const p = person(id); if (!p) return null
  const on = !!s.friends[id]
  const go = item(p.goTo.placeId, p.goTo.itemId)
  return (
    <Sheet title={p.name} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar name={p.name} color={p.color} cls="w-14 h-14 text-[24px]" />
        <div className="flex-1 min-w-0"><div className="text-ui font-bold">{p.name}</div><div className="text-cap text-muted">@{p.handle} · {p.most.times} orders at {byId[p.most.placeId].name}</div></div>
        <button onClick={() => { if (!on) { addFriend(id); say(`You follow ${p.name} now`); success() } }} className={`btn ${on ? 'btn-secondary' : 'btn-primary'} !h-10 !px-4`}>{on ? <Swap k="on"><Check size={15} strokeWidth={3} className="check-pop text-leaf" />Following</Swap> : <Swap k="off">Follow</Swap>}</button>
      </div>
      {go && <button onClick={() => { onClose(); openRestaurant(p.goTo.placeId, { dish: p.goTo.itemId }) }} className="mt-4 w-full rounded-md bg-surface p-3 flex items-center gap-3 text-left">
        <Thumb placeId={p.goTo.placeId} itemId={p.goTo.itemId} cls="w-14 h-14" />
        <span className="flex-1 min-w-0"><span className="eyebrow">Their go-to</span><span className="block text-ui font-semibold truncate">{go.name}</span><span className="block text-cap text-muted truncate">{byId[p.goTo.placeId].name}</span></span>
        <ChevronRight size={18} className="text-muted" />
      </button>}
      <div className="mt-4 eyebrow">Recent</div>
      <ul className="mt-1">{p.recent.map(([pl, it, when]) => { const d = item(pl, it); return d ? (
        <li key={pl + it}><button onClick={() => { onClose(); openRestaurant(pl, { dish: it }) }} className="w-full flex items-center gap-3 py-2 text-left">
          <Thumb placeId={pl} itemId={it} cls="w-11 h-11" /><span className="flex-1 min-w-0"><span className="block text-ui truncate">{d.name}</span><span className="block text-cap text-muted truncate">{byId[pl].name}</span></span><span className="text-cap text-muted">{when}</span>
        </button></li>) : null })}</ul>
      <button onClick={() => { onClose(); setTimeout(() => { setSheet({ type: 'pickplace', id }) }, 220) }} className="mt-3 w-full btn btn-primary" data-testid="plate-with"><Users size={19} /> Plate with {p.name}</button>
    </Sheet>)
}

// ---- Pick a place to plate at (from a friend) ----
export function PickPlaceSheet({ id, onClose, Sheet }) {
  const { openRestaurant, setSwipe, rest } = useApp()
  const p = person(id); if (!p) return null
  const places = [...new Set([p.goTo.placeId, p.most.placeId, ...p.recent.map(x => x[0])])].map(x => byId[x]).filter(r => r && r.menu.length > 2 && r.category === 'food')
  return (
    <Sheet title={`Where with ${p.name}?`} onClose={onClose}>
      <p className="text-ui text-muted">You both swipe the same menu. You only see what you both want.</p>
      <ul className="mt-2">{places.map(r => (
        <li key={r.id}><button onClick={() => { onClose(); openRestaurant(r.id); setTimeout(() => setSwipe(true, id, r.id), 420) }} className="w-full flex items-center gap-3 py-2.5 text-left" data-testid="plate-place">
          <Thumb placeId={r.id} cls="w-12 h-12" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.cuisine} · {r.hood}</span></span><Hand size={18} className="text-accent" />
        </button></li>))}</ul>
    </Sheet>)
}

// ---- Pick a friend to plate with (from a restaurant) ----
export function PickFriendSheet({ placeId, onClose, Sheet }) {
  const { s, setSwipe, setSheet } = useApp()
  const mine = myFriends(s), r = byId[placeId]
  return (
    <Sheet title={`Plate at ${r.name} with…`} onClose={onClose}>
      {mine.length === 0 ? <p className="text-ui text-muted">Follow a friend first, then you can swipe a menu together.</p> : (
        <ul>{mine.map(p => (
          <li key={p.id}><button onClick={() => { onClose(); setTimeout(() => setSwipe(true, p.id), 220) }} className="w-full flex items-center gap-3 py-2.5 text-left" data-testid="plate-friend">
            <Avatar name={p.name} color={p.color} cls="w-11 h-11 text-[19px]" /><span className="flex-1 text-ui font-semibold">{p.name}</span>
            {friendsAt(s, placeId).some(f => f.id === p.id) && <span className="text-cap text-muted">goes here</span>}<ChevronRight size={18} className="text-muted" />
          </button></li>))}</ul>)}
      <button onClick={() => setSheet({ type: 'invite' })} className="mt-2 btn btn-tertiary !no-underline text-muted w-full">Invite someone new</button>
    </Sheet>)
}
