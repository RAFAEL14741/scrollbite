// Polls.jsx — friend polls (owner: you builder). "Which should I get at Slice Brothers?" with 2 dishes; friends vote.
//   setSheet({ type: 'poll', placeId })   make a poll.   <PollCard poll={...} /> shows one (place page, You).
// Friends' votes are SIMULATED (store.jsx gives each followed friend a timer, 1-3s) until polls live in Supabase.
import { useEffect, useRef, useState } from 'react'
import { X, Check } from 'lucide-react'
import { Swap, Roll } from './motion'
import { useApp } from './store'
import { Avatar, Sheet, Button } from './ui'
import DishArt from './DishArt'
import { byId, item } from './api'
import { myFriends } from './Friends'
import { tick } from './fx'

export const voters = s => myFriends(s).slice(0, 3)

function PollSheet({ sheet, onClose }) {
  const { s, newPoll } = useApp()
  const placeId = sheet.placeId, r = byId[placeId], [pick, setPick] = useState([])
  const fr = voters(s)
  const toggle = id => { tick(); setPick(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]) }
  const [st, setSt] = useState(''), tm = useRef([])
  useEffect(() => () => tm.current.forEach(clearTimeout), [])
  const post = () => { if (pick.length < 2 || st) return; setSt('posting'); tm.current.push(setTimeout(() => setSt('done'), 300), setTimeout(() => { newPoll(placeId, pick[0], pick[1]); onClose() }, 620)) }
  return (
    <Sheet title="Which should I get?" onClose={onClose}>
      <p className="text-ui text-soft">Pick 2 dishes from {r.name}. {fr.length ? `${fr.map(p => p.name).join(' and ')} vote${fr.length > 1 ? '' : 's'}.` : 'Follow friends so they can vote.'}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5" role="group" aria-label="Dishes">
        {r.menu.map(m => { const k = pick.indexOf(m.id); return (
          <button key={m.id} onClick={() => toggle(m.id)} aria-pressed={k >= 0} aria-label={`${m.name}, $${m.price}`} data-testid="poll-pick" className={`relative rounded-md overflow-hidden text-left bg-bg ${k >= 0 ? 'ring-2 ring-cream' : ''}`}>
            <span className="block aspect-[4/3]"><DishArt thumb iid={m.id} /></span>
            <span className="block px-2.5 py-2"><span className="text-cap font-bold leading-tight line-clamp-1">{m.name}</span><span className="block text-cap text-muted tabular">${m.price}</span></span>
            {k >= 0 && <span className="absolute top-2 left-2 w-7 h-7 rounded-full bg-cream text-bg grid place-items-center font-extrabold text-[14px]">{'AB'[k]}</span>}
          </button>) })}
      </div>
      <div className="sticky bottom-0 -mx-5 px-5 pt-3 bg-surface">
        <Button full onClick={post} disabled={pick.length < 2} data-testid="poll-post" aria-label="Post poll"><Swap k={st || 'i'}>{st === 'posting' ? 'Posting' : st === 'done' ? <><Check size={19} strokeWidth={3} className="check-pop" />Sent to friends</> : pick.length < 2 ? `Pick ${2 - pick.length} more` : 'Post poll'}</Swap></Button>
      </div>
    </Sheet>)
}

export function PollCard({ poll, cls = '' }) {
  const { s, votePoll, patchPoll, nav } = useApp()
  const r = byId[poll.placeId], fr = voters(s)
  const opts = ['a', 'b'].map(k => ({ k, it: item(poll.placeId, poll[k]) }))
  const v = poll.votes || {}, all = Object.entries(v).filter(([who]) => who === 'you' || fr.some(p => p.id === who))
  const count = k => all.filter(([, x]) => x === k).length, total = all.length
  const friendsIn = fr.every(p => v[p.id])
  const ca = count('a'), cb = count('b')
  const win = !friendsIn || total === 0 ? null : ca === cb ? (v.you || 'a') : ca > cb ? 'a' : 'b'
  const winner = win && opts.find(o => o.k === win).it
  const vote = k => { if (v.you === k) return; votePoll(poll.id, 'you', k); tick() }
  const waiting = fr.filter(p => !v[p.id]).map(p => p.name)
  return (
    <section className={`tile ${cls}`} data-testid="poll-card" aria-label="Friend poll">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0"><div className="eyebrow">Poll · {r.name}</div><div className="text-t4 font-bold mt-0.5">Which should I get?</div></div>
        <button onClick={() => patchPoll(poll.id, { hidden: true })} aria-label="Hide poll" className="w-11 h-11 -mr-2 -mt-2 grid place-items-center text-muted shrink-0"><X size={18} /></button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {opts.map(({ k, it }) => { const n = count(k), pct = total ? n / total : 0, mineV = v.you === k, won = win === k, who = fr.filter(p => v[p.id] === k)
          return (
          <button key={k} onClick={() => vote(k)} aria-pressed={mineV} aria-label={`Vote ${it.name}, ${n} vote${n === 1 ? '' : 's'}`} data-testid={`poll-vote-${k}`} className={`relative min-w-0 rounded-md overflow-hidden text-left bg-bg ${won ? 'ring-2 ring-gold' : mineV ? 'ring-2 ring-cream' : ''}`}>
            <span className="relative block aspect-[4/3]"><DishArt thumb iid={it.id} />
              {won && <span className="absolute top-2 left-2 h-6 px-2 rounded-sm bg-gold text-on-gold text-mini font-bold inline-flex items-center">Most votes</span>}
            </span>
            <span className="block px-2.5 pt-2 pb-2.5">
              <span className="text-cap font-bold leading-tight line-clamp-1">{it.name}</span>
              <span className="mt-2 block h-1.5 rounded-full bg-surface overflow-hidden"><span className={`poll-bar block h-full rounded-full ${won ? 'bg-gold' : 'bg-cream'}`} style={{ transform: `scaleX(${pct})` }} /></span>
              <span className="mt-1.5 flex items-center justify-between gap-1 text-mini text-muted"><span className="tabular font-semibold"><Roll v={Math.round(pct * 100) + '%'} /></span>
                <span className="flex">{who.map((p, i) => <span key={p.id} style={{ marginLeft: i ? -5 : 0 }}><Avatar name={p.name} color={p.color} size={20} ring /></span>)}</span></span>
            </span>
          </button>) })}
      </div>
      {winner
        ? <Button full size="md" className="mt-3" onClick={() => nav(`/go/${poll.placeId}`)}>Go get the {winner.name.toLowerCase()}</Button>
        : <div className="mt-3 h-11 flex items-center justify-between gap-2 text-cap text-muted"><span className="truncate">{fr.length ? `Waiting for ${waiting.join(' and ')}…` : 'Follow friends so they can vote'}</span>{!v.you && <span className="shrink-0 font-semibold text-ink">Tap to vote</span>}</div>}
    </section>)
}

export const livePolls = s => s.polls.filter(p => !p.hidden)
export const POLL_SHEETS = { poll: PollSheet }
