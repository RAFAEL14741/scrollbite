// Polls.jsx — "Where should we go?" (owner: you builder). You pick two places, friends vote, the winner leads to Go there.
//   setSheet({ type: 'poll', placeId? })   make a poll (placeId = first place, optional).   <PollCard poll={...} /> shows one.
// Friends' votes are SIMULATED (store.jsx gives each followed friend a timer, 1-3s) until polls live in Supabase.
//
// STORE LIMIT (see requests/you.md): the store only keeps a poll if `a` and `b` are menu items of `placeId`, so two
// different places cannot be stored directly. Until the store takes `{ a: placeId, b: placeId }`, the second place is
// packed into the item pair (a, b) of the first place, and unpacked by `pollPlaces`. Everything else reads `pollPlaces`.
import { useEffect, useRef, useState } from 'react'
import { Swap, Roll } from './motion'
import { useApp } from './store'
import { Avatar, Sheet, Button, Icon, Thumb, PlaceName } from './ui'
import { byId, RESTAURANTS, MILES, nearby } from './api'
import { myFriends } from './Friends'
import { tick } from './fx'

export const voters = s => myFriends(s).slice(0, 3)

const others = id => RESTAURANTS.filter(r => r.id !== id)
// Two place ids -> [placeId, a, b] for the store.
const packPoll = (idA, idB) => {
  const A = byId[idA], n = A.menu.length, k = others(idA).findIndex(r => r.id === idB)
  return [idA, A.menu[Math.floor(k / n)].id, A.menu[k % n].id]
}
// A stored poll -> [placeA, placeB] (places), or null for an old or broken poll.
export const pollPlaces = poll => {
  const A = byId[poll.placeId]; if (!A) return null
  const n = A.menu.length, ia = A.menu.findIndex(m => m.id === poll.a), ib = A.menu.findIndex(m => m.id === poll.b)
  const B = others(A.id)[ia * n + ib]
  return ia < 0 || ib < 0 || !B ? null : [A, B]
}

function PollSheet({ sheet, onClose }) {
  const { s, newPoll } = useApp()
  const [pick, setPick] = useState(sheet.placeId ? [sheet.placeId] : [])
  const fr = voters(s)
  const rows = nearby({ checkins: s.checkins, friends: s.friends })
  const toggle = id => { tick(); setPick(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]) }
  const [st, setSt] = useState(''), tm = useRef([])
  useEffect(() => () => tm.current.forEach(clearTimeout), [])
  const post = () => { if (pick.length < 2 || st) return; setSt('posting'); tm.current.push(setTimeout(() => setSt('done'), 300), setTimeout(() => { newPoll(...packPoll(pick[0], pick[1])); onClose() }, 620)) }
  return (
    <Sheet title="Where should we go?" onClose={onClose}>
      <p className="text-ui text-soft">Pick two places. {fr.length ? `${fr.map(p => p.name).join(' and ')} vote${fr.length > 1 ? '' : 's'}, and the winner is where you go.` : 'Follow friends first so they can vote.'}</p>
      <ul className="mt-2 divide-y divide-hair" role="group" aria-label="Places">
        {rows.map(({ place: r, visited }) => { const k = pick.indexOf(r.id); return (
          <li key={r.id}><button onClick={() => toggle(r.id)} aria-pressed={k >= 0} data-testid="poll-pick" className="w-full flex items-center gap-3 py-2 text-left min-h-[64px]">
            <span className={`relative shrink-0 rounded-md ${k >= 0 ? 'ring-2 ring-cream ring-offset-2 ring-offset-surface' : ''}`}><Thumb placeId={r.id} cls="w-12 h-12" round="rounded-md" />
              {k >= 0 && <span className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-cream text-bg grid place-items-center font-extrabold text-[12px]">{'AB'[k]}</span>}</span>
            <span className="flex-1 min-w-0"><span className="block text-ui font-semibold truncate">{r.name}</span><span className="block text-cap text-muted truncate">{r.cuisine} · {MILES[r.id]} mi · {visited ? 'Been here' : 'New to you'}</span></span>
          </button></li>) })}
      </ul>
      <div className="sticky bottom-0 -mx-5 px-5 pt-3 pb-1 bg-surface">
        <Button full onClick={post} disabled={pick.length < 2} data-testid="poll-post" aria-label="Send poll"><Swap k={st || 'i'}>{st === 'posting' ? 'Sending' : st === 'done' ? <><Icon.Check size={19} />Sent to friends</> : pick.length < 2 ? `Pick ${2 - pick.length} more` : 'Send poll'}</Swap></Button>
      </div>
    </Sheet>)
}

export function PollCard({ poll, cls = '' }) {
  const { s, votePoll, patchPoll, nav, visited } = useApp()
  const pair = pollPlaces(poll), fr = voters(s)
  if (!pair) return null
  const opts = [['a', pair[0]], ['b', pair[1]]]
  const v = poll.votes || {}, all = Object.entries(v).filter(([who]) => who === 'you' || fr.some(p => p.id === who))
  const count = k => all.filter(([, x]) => x === k).length, total = all.length
  const friendsIn = fr.every(p => v[p.id])
  const ca = count('a'), cb = count('b')
  const win = !friendsIn || total === 0 ? null : ca === cb ? (v.you || 'a') : ca > cb ? 'a' : 'b'
  const winner = win && opts.find(o => o[0] === win)[1]
  const vote = k => { if (v.you === k) return; votePoll(poll.id, 'you', k); tick() }
  const waiting = fr.filter(p => !v[p.id]).map(p => p.name)
  return (
    <section className={`tile ${cls}`} data-testid="poll-card" aria-label="Where should we go poll">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0"><div className="eyebrow">Asking friends</div><div className="display text-t4 mt-0.5" style={{ fontStretch: '112%' }}>Where should we go?</div></div>
        <button onClick={() => patchPoll(poll.id, { hidden: true })} aria-label="Hide poll" className="w-11 h-11 -mr-2 -mt-2 grid place-items-center text-muted shrink-0"><Icon.Close size={18} /></button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {opts.map(([k, r]) => { const n = count(k), pct = total ? n / total : 0, mineV = v.you === k, won = win === k, who = fr.filter(p => v[p.id] === k)
          return (
          <button key={k} onClick={() => vote(k)} aria-pressed={mineV} aria-label={`Vote ${r.name}, ${n} vote${n === 1 ? '' : 's'}`} data-testid={`poll-vote-${k}`} className={`min-w-0 rounded-md overflow-hidden text-left bg-bg ${won ? 'ring-2 ring-gold' : mineV ? 'ring-2 ring-cream' : ''}`}>
            <span className="block aspect-[4/3] overflow-hidden"><Thumb placeId={r.id} cls="w-full h-full" round="" /></span>
            <span className="block px-2.5 pt-2 pb-2.5">
              <PlaceName place={r} as="span" size="xs" className="block line-clamp-2 min-h-[36px]" />
              <span className="block text-mini text-muted mt-0.5 truncate">{visited(r.id) ? 'Been here' : 'New to you'} · {MILES[r.id]} mi</span>
              <span className="mt-2 block h-1.5 rounded-full bg-surface overflow-hidden"><span className={`poll-bar block h-full rounded-full ${won ? 'bg-gold' : 'bg-cream'}`} style={{ transform: `scaleX(${pct})`, transformOrigin: 'left' }} /></span>
              <span className="mt-1.5 flex items-center justify-between gap-1 text-mini text-muted min-h-5"><span className="tabular font-semibold"><Roll v={Math.round(pct * 100) + '%'} /></span>
                <span className="flex">{who.map((p, i) => <span key={p.id} style={{ marginLeft: i ? -5 : 0 }}><Avatar name={p.name} color={p.color} size={20} ring /></span>)}</span></span>
            </span>
          </button>) })}
      </div>
      {winner
        ? <div className="mt-3"><p className="text-cap text-soft mb-2">Most votes: <b className="font-semibold text-ink">{winner.name}</b></p><Button full size="md" icon={<Icon.Go size={18} />} onClick={() => nav(`/go/${winner.id}`)}>Go there</Button></div>
        : <div className="mt-3 min-h-11 flex items-center justify-between gap-2 text-cap text-muted"><span className="truncate">{fr.length ? `Waiting for ${waiting.join(' and ')}…` : 'Follow friends so they can vote'}</span>{!v.you && <span className="shrink-0 font-semibold text-ink">Tap to vote</span>}</div>}
    </section>)
}

export const livePolls = s => s.polls.filter(p => !p.hidden && pollPlaces(p))
export const POLL_SHEETS = { poll: PollSheet }
