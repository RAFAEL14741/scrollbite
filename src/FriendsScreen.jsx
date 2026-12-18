// FriendsScreen.jsx — the Friends tab: your people and what they're up to, without a chat.
//   Top: your friends as circles (tap = their page), "Add".  Plans: "Where should we go?" votes + Walk tonight.
//   Sent to you: spots friends sent you, answered with one tap (I'm in / Saved it / Been there / Not for me).
//   Lately: friends' check-ins and clips as photo cards.  Their go-tos.  What you sent.  Find people.
// Messages and answers are SIMULATED (sample inbox in api.js, answers in local state) until Supabase.
//   setSheet({ type: 'sendspot' })   pick a place, then the Share sheet sends it to a friend
import { useRef, useState } from 'react'
import { Bell, UserPlus, Send } from 'lucide-react'
import { useApp } from './store'
import { useActivityFeed } from './Activity'
import { PollCard, livePolls } from './Polls'
import { myFriends, Requests, FindPeople } from './Friends'
import { DishCard } from './DiscoverScreen'
import { Avatar, Button, Icon, Sheet, Thumb, useQuery } from './ui'
import { byId, item, person, getInbox, REPLIES, nearby, MILES, friendsWhoWent } from './api'
import DishArt from './DishArt'
import { tick, success } from './fx'

const wide = { fontStretch: '112%' }
const ago = m => (m < 1 ? 'now' : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`)

const H2 = ({ children, sub, action }) => (
  <div className="px-5 flex items-end justify-between gap-3">
    <div className="min-w-0"><h2 className="text-t3 font-extrabold" style={wide}>{children}</h2>{sub && <p className="text-cap text-muted mt-0.5">{sub}</p>}</div>{action}
  </div>)

// Friends as circles. A gold ring = they checked in somewhere today.
function Circles({ friends, onAdd }) {
  const { setSheet } = useApp()
  return (
    <div className="mt-3 flex gap-4 overflow-x-auto hide-scroll px-5 pt-1 pb-1" data-testid="friend-circles">
      <button type="button" onClick={onAdd} className="shrink-0 w-16 flex flex-col items-center gap-1.5" aria-label="Find people to follow">
        <span className="w-16 h-16 rounded-full border-[1.5px] border-dashed border-line grid place-items-center text-soft"><UserPlus size={22} /></span>
        <span className="text-mini font-semibold text-soft">Add</span>
      </button>
      {friends.map(p => { const today = p.recent.some(r => r[2] === 'today'); return (
        <button key={p.id} type="button" onClick={() => setSheet({ type: 'friend', id: p.id })} className="shrink-0 w-16 flex flex-col items-center gap-1.5" aria-label={`${p.name}, open page`}>
          <span className={`rounded-full p-[3px] ${today ? 'ring-2 ring-gold' : ''}`}><Avatar name={p.name} color={p.color} size={58} /></span>
          <span className="text-mini font-semibold truncate w-full text-center">{p.name}</span>
        </button>) })}
    </div>)
}

// Something a friend sent you: their note, the dish, one-tap answers.
function Sent({ m }) {
  const { s, set, toggle, say, openPlace, nav } = useApp()
  const p = person(m.from), r = byId[m.placeId], it = item(m.placeId, m.itemId), ref = useRef(null)
  const ans = s.answers[m.id]
  const answer = a => {
    if (ans === a) { set('answers', o => { const n = { ...o }; delete n[m.id]; return n }); return }
    set('answers', o => ({ ...o, [m.id]: a })); tick()
    if (a === 'Saved it' && !s.savedPlaces[r.id]) toggle('savedPlaces', r.id)
    success(); say(`${p.name} will see "${a}"`)
  }
  return (
    <li className="rounded-xl bg-surface overflow-hidden" data-testid="inbox-item">
      <div className="flex items-center gap-2.5 px-3.5 pt-3">
        <Avatar name={p.name} color={p.color} size={32} />
        <p className="flex-1 min-w-0 text-ui leading-snug"><b className="font-bold">{p.name}</b> sent you a spot <span className="text-muted whitespace-nowrap">· {ago(m.mins)}</span></p>
      </div>
      {m.note && <p className="px-3.5 mt-2 text-body leading-6">{m.note}</p>}
      <button type="button" onClick={() => openPlace(r.id, { dish: it.id, from: ref.current })} className="mt-3 mx-3.5 w-[calc(100%-1.75rem)] flex items-center gap-3 rounded-lg bg-bg p-2 text-left">
        <span ref={ref} className="w-16 h-16 rounded-md overflow-hidden shrink-0"><DishArt mini iid={it.id} /></span>
        <span className="flex-1 min-w-0"><span className="block text-ui font-bold truncate">{it.name}</span><span className="block text-cap text-muted truncate">{r.name} · {MILES[r.id]} mi</span></span>
        <span role="button" tabIndex={0} aria-label={`Go there: ${r.name}`} onClick={e => { e.stopPropagation(); nav(`/go/${r.id}`) }} onKeyDown={e => { if (e.key === 'Enter') { e.stopPropagation(); nav(`/go/${r.id}`) } }} className="w-11 h-11 rounded-full border-[1.5px] border-gold text-gold grid place-items-center shrink-0"><Icon.Go size={17} /></span>
      </button>
      <div className="px-3.5 pt-3 pb-3.5 grid grid-cols-4 gap-1.5" role="group" aria-label={`Answer ${p.name}`}>
        {REPLIES.map(a => <button key={a} type="button" aria-pressed={ans === a} onClick={() => answer(a)} className={`h-11 px-1 rounded-full text-mini font-bold border whitespace-nowrap ${ans === a ? 'bg-gold border-gold text-on-gold' : 'border-line text-ink'}`}>{a}</button>)}
      </div>
    </li>)
}

// A friend's check-in or clip as a photo card.
function Moment({ g }) {
  const { openPlace, nav, markRead, s } = useApp()
  const p = person(g.who), r = byId[g.placeId], it = item(g.placeId, g.itemId), ref = useRef(null)
  if (!p || !r || !it) return null
  const unread = !s.read[g.id]
  const verb = g.kind === 'posted' ? 'posted a clip at' : g.kind === 'rated' ? 'left a note about' : 'checked in at'
  const open = () => { markRead([g.id]); openPlace(r.id, { dish: it.id, from: ref.current }) }
  return (
    <li className="shrink-0 snap-start w-[260px]" data-testid="moment">
      <div className="relative">
        <button type="button" onClick={open} className="block w-full text-left" aria-label={`${p.name} ${verb} ${r.name}`}>
          <span ref={ref} className="relative block aspect-[4/5] rounded-xl overflow-hidden"><DishArt mini iid={it.id} />
            <span aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[rgb(12_11_10/.75)] to-transparent" />
            <span aria-hidden className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[rgb(12_11_10/.9)] to-transparent" />
            <span className="absolute left-3 right-3 top-3 flex items-center gap-2"><Avatar name={p.name} color={p.color} size={30} /><span className="min-w-0 text-cap leading-tight"><b className="block font-bold truncate">{p.name}</b><span className="block text-soft truncate">{verb}</span></span><span className="ml-auto text-mini text-soft shrink-0 inline-flex items-center gap-1.5">{unread && <span className="w-2 h-2 rounded-full bg-gold" aria-label="new" />}{ago(g.mins)}</span></span>
            <span className="absolute left-3 right-16 bottom-3"><span className="block text-t4 font-extrabold leading-tight line-clamp-2" style={wide}>{r.name}</span><span className="block text-cap text-soft mt-0.5 truncate">{it.name}</span></span>
          </span>
        </button>
        <button type="button" onClick={() => nav(`/go/${r.id}`)} aria-label={`Go there: ${r.name}`} className="absolute right-3 bottom-3 w-11 h-11 rounded-full bg-gold text-on-gold grid place-items-center shadow-lift"><Icon.Go size={18} /></button>
      </div>
      {g.text && <p className="mt-2 text-cap text-soft leading-[17px] line-clamp-2">"{g.text}"</p>}
    </li>)
}

// Pick a place, then the Share sheet sends it to a friend with a note.
function SendSpotSheet({ onClose }) {
  const { s, setSheet, now } = useApp()
  const rows = nearby({ checkins: s.checkins, friends: s.friends, now })
  return (
    <Sheet title="Send a spot" onClose={onClose}>
      <p className="text-ui text-soft">Pick a place. Then choose who gets it.</p>
      <ul className="mt-2 divide-y divide-hair">{rows.map(({ place: r, visited }) => (
        <li key={r.id}><button type="button" data-testid="sendspot-pick" onClick={() => setSheet({ type: 'share', text: `${r.name} · ${r.cuisine} on ${r.street}`, placeId: r.id })} className="w-full flex items-center gap-3 py-2 text-left min-h-[64px]">
          <Thumb placeId={r.id} cls="w-12 h-12" round="rounded-md" /><span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.cuisine} · {MILES[r.id]} mi · {visited ? 'Been here' : 'New to you'}</span></span><Icon.ChevronRight size={18} className="text-muted shrink-0" />
        </button></li>))}</ul>
    </Sheet>)
}
export const FRIENDS_TAB_SHEETS = { sendspot: SendSpotSheet }

export default function FriendsScreen() {
  const { s, go, setSheet } = useApp()
  const { items, unread } = useActivityFeed()
  const [finding, setFinding] = useState(false), [allIn, setAllIn] = useState(false)
  const friends = myFriends(s), polls = livePolls(s)
  const { data: inbox = [] } = useQuery(['inbox', Object.keys(s.friends).filter(k => s.friends[k]).sort().join()], () => getInbox(s.friends))
  const moments = items.filter(a => ['checkedin', 'posted', 'rated'].includes(a.kind)).slice(0, 8)
  const gotos = friends.map(p => ({ who: p, ...p.goTo })).filter(g => item(g.placeId, g.itemId))
  const sent = s.outbox.slice(0, 4)
  const together = friends.length ? Object.keys(byId).filter(id => friendsWhoWent(id, s.friends).length >= 2) : []

  return (
    <div className="screen pb-14" data-testid="friends-screen">
      <div className="px-5 pt-[max(12px,env(safe-area-inset-top))] flex justify-between items-center">
        <h1 className="display text-t2" style={wide}>Friends</h1>
        <span className="flex gap-1 -mr-2">
          <button type="button" onClick={() => setSheet({ type: 'sendspot' })} aria-label="Send a spot to a friend" className="icon-btn-flat"><Send size={21} /></button>
          <button type="button" onClick={() => go('activity')} aria-label="Activity" className="icon-btn-flat relative"><Bell size={22} />{unread > 0 && <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-gold border-2 border-bg" />}</button>
        </span>
      </div>

      <Circles friends={friends} onAdd={() => setFinding(f => !f)} />
      {(finding || friends.length === 0) && <div className="mt-5 fade-up"><FindPeople /></div>}
      <Requests />

      <section className="mt-8" data-testid="plans">
        <H2 sub="Pick spots, friends vote, go together">Plans</H2>
        <div className="mt-3 px-5 grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setSheet({ type: 'poll' })} className="rounded-xl bg-surface p-4 text-left min-h-[112px] flex flex-col justify-between border border-hair hover:border-line" data-testid="plan-vote">
            <span className="w-10 h-10 rounded-full bg-gold text-on-gold grid place-items-center"><Icon.Friends size={20} /></span>
            <span><span className="block text-ui font-extrabold" style={wide}>Where should we go?</span><span className="block text-cap text-muted mt-0.5">Friends vote between 2 spots</span></span>
          </button>
          <button type="button" onClick={() => setSheet({ type: 'walk' })} className="rounded-xl bg-surface p-4 text-left min-h-[112px] flex flex-col justify-between border border-hair hover:border-line" data-testid="plan-walk">
            <span className="w-10 h-10 rounded-full border-[1.5px] border-gold text-gold grid place-items-center"><Icon.Walk size={20} /></span>
            <span><span className="block text-ui font-extrabold" style={wide}>Walk tonight</span><span className="block text-cap text-muted mt-0.5">2-3 spots, one easy walk</span></span>
          </button>
        </div>
        {polls.length > 0 && <div className="mt-3 space-y-3">{polls.slice(0, 3).map(p => <PollCard key={p.id} poll={p} cls="mx-5" />)}</div>}
      </section>

      {inbox.length > 0 && <section className="mt-9" data-testid="inbox">
        <H2 sub="Answer with one tap">Sent to you</H2>
        <ul className="mt-3 px-5 space-y-3 min-[1024px]:grid min-[1024px]:grid-cols-2 min-[1024px]:gap-3 min-[1024px]:space-y-0">{(allIn ? inbox : inbox.slice(0, 2)).map(m => <Sent key={m.id} m={m} />)}</ul>
        {inbox.length > 2 && <button type="button" onClick={() => setAllIn(x => !x)} className="mx-5 mt-2 h-11 px-1 text-cap font-bold text-gold">{allIn ? 'Show less' : `Show ${inbox.length - 2} more`}</button>}
      </section>}

      {moments.length > 0 && <section className="mt-9" data-testid="lately">
        <H2 action={<button type="button" onClick={() => go('activity')} className="h-11 px-1 text-cap font-bold text-gold shrink-0">See all</button>}>Lately</H2>
        <ul className="mt-3 flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 pb-1 overscroll-x-contain">{moments.map(g => <Moment key={g.id} g={g} />)}</ul>
      </section>}

      {gotos.length > 0 && <section className="mt-9" data-testid="gotos">
        <H2 sub="What each of them always gets">Their go-tos</H2>
        <div className="mt-3 flex gap-3 overflow-x-auto hide-scroll snap-x snap-mandatory scroll-px-5 px-5 pb-1">{gotos.map(g => <DishCard key={g.who.id} placeId={g.placeId} itemId={g.itemId} who={g.who} />)}</div>
      </section>}

      {together.length > 0 && <section className="mt-9" data-testid="together">
        <H2 sub="Two or more of your friends have been">Your friends' spots</H2>
        <ul className="mt-3 mx-5 rounded-xl bg-surface divide-y divide-hair overflow-hidden">{together.map(id => { const r = byId[id], who = friendsWhoWent(id, s.friends).map(c => c.person); return (
          <li key={id}><button type="button" onClick={() => setSheet({ type: 'poll', placeId: id })} className="w-full flex items-center gap-3 px-3 py-2.5 text-left min-h-[68px]" aria-label={`Ask friends about ${r.name}`}>
            <Thumb placeId={id} cls="w-12 h-12" round="rounded-md" />
            <span className="flex-1 min-w-0"><span className="block text-ui font-bold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{who.map(p => p.name).join(', ')}</span></span>
            <span className="text-cap font-bold text-gold shrink-0">Ask</span>
          </button></li>) })}</ul>
      </section>}

      {sent.length > 0 && <section className="mt-9" data-testid="you-sent">
        <H2>You sent</H2>
        <ul className="mt-2">{sent.map(o => { const p = person(o.to), it = item(o.placeId, o.itemId) || byId[o.placeId].menu[0]; return (
          <li key={o.id} className="px-5 py-2 flex items-center gap-3"><Avatar name={p.name} color={p.color} size={36} /><span className="flex-1 min-w-0 text-ui leading-snug truncate">To <b className="font-semibold">{p.name}</b>: {it.name}{o.note ? ` · ${o.note}` : ''}</span><Thumb placeId={o.placeId} itemId={it.id} cls="w-10 h-10" round="rounded-md" /></li>) })}</ul>
      </section>}

      {friends.length > 0 && !finding && <Button variant="outline" size="md" className="mx-5 mt-9 w-[calc(100%-2.5rem)]" icon={<UserPlus size={18} />} onClick={() => setFinding(true)}>Find people</Button>}
      <p className="px-5 mt-4 text-mini text-muted">Sample friends. Messages and votes are not sent anywhere yet.</p>
    </div>)
}
