import { useEffect, useRef, useState } from 'react'
import { useOnChange, burst, Swap, Roll } from './motion'
import { X, Check, Trophy } from 'lucide-react'
import { useApp } from './store'
import { Avatar } from './ui'
import DishArt from './DishArt'
import { byId, item } from './api'
import { myFriends } from './Friends'
import { flyToBag, tick, success } from './fx'
import { missingGroup, defaultSel } from './options'

// Friend polls: "Which should I order?" with 2 dishes from one place.
// Friends' votes are SIMULATED (store.jsx gives each followed friend a timer, 1-3s) until polls live in Supabase.
export const voters = s => myFriends(s).slice(0, 3)

export function PollSheet({ placeId, onClose, Sheet }) {
  const { s, newPoll } = useApp()
  const r = byId[placeId], [pick, setPick] = useState([])
  const fr = voters(s)
  const toggle = id => { tick(); setPick(p => p.includes(id) ? p.filter(x => x !== id) : p.length >= 2 ? [p[1], id] : [...p, id]) }
  // Posting: a short spinner, then a check pops, then the poll goes out and the sheet closes.
  const [st, setSt] = useState(''), tm = useRef([])
  useEffect(() => () => tm.current.forEach(clearTimeout), [])
  const post = () => { if (pick.length < 2 || st) return; setSt('posting'); tm.current.push(setTimeout(() => setSt('done'), 300), setTimeout(() => { newPoll(placeId, pick[0], pick[1]); onClose() }, 620)) }
  return (
    <Sheet title="Which should I order?" onClose={onClose}>
      <p className="text-ui text-muted">Pick 2 dishes from {r.name}. {fr.length ? `${fr.map(p => p.name).join(' and ')} vote${fr.length > 1 ? '' : 's'}.` : 'Follow friends so they can vote.'}</p>
      <div className="mt-3 grid grid-cols-2 gap-2.5" role="group" aria-label="Dishes">
        {r.menu.map(m => { const k = pick.indexOf(m.id); return (
          <button key={m.id} onClick={() => toggle(m.id)} aria-pressed={k >= 0} aria-label={`${m.name}, $${m.price}`} data-testid="poll-pick" className={`relative rounded-md overflow-hidden text-left bg-surface ${k >= 0 ? 'ring-2 ring-ink' : ''}`}>
            <span className="block aspect-[4/3]"><DishArt thumb iid={m.id} /></span>
            <span className="block px-2.5 py-2"><span className="text-cap font-bold leading-tight line-clamp-1">{m.name}</span><span className="block text-cap text-muted tabular-nums">${m.price}</span></span>
            {k >= 0 && <span className="react-in absolute top-2 left-2 w-7 h-7 rounded-full bg-ink text-white grid place-items-center display text-[14px]">{'AB'[k]}</span>}
          </button>) })}
      </div>
      <div className="sticky bottom-0 -mx-5 px-5 pt-3 bg-bg">
        <button onClick={post} disabled={pick.length < 2} data-testid="poll-post" data-state={st || undefined} aria-label="Post poll" className={`btn btn-primary w-full ${st === 'done' ? '!bg-leaf' : ''}`}><Swap k={st || 'i'}>{st === 'posting' ? <><span className="spin w-4 h-4 rounded-full border-2 border-white/35 border-t-white" />Posting</> : st === 'done' ? <><Check size={19} strokeWidth={3} className="check-pop" />Sent to friends</> : pick.length < 2 ? `Pick ${2 - pick.length} more` : 'Post poll'}</Swap></button>
      </div>
    </Sheet>)
}

export function PollCard({ poll, cls = '' }) {
  const { s, votePoll, patchPoll, addToCart, openRestaurant, setSheet } = useApp()
  const r = byId[poll.placeId], fr = voters(s)
  const opts = ['a', 'b'].map(k => ({ k, it: item(poll.placeId, poll[k]) }))
  const v = poll.votes || {}, all = Object.entries(v).filter(([who]) => who === 'you' || fr.some(p => p.id === who))
  const count = k => all.filter(([, x]) => x === k).length, total = all.length
  const friendsIn = fr.every(p => v[p.id])
  const ca = count('a'), cb = count('b')
  const win = !friendsIn || total === 0 ? null : ca === cb ? (v.you || 'a') : ca > cb ? 'a' : 'b'
  const winner = win && opts.find(o => o.k === win).it
  const vote = k => { if (v.you === k) return; votePoll(poll.id, 'you', k); tick() }
  const order = e => { if (missingGroup(winner.id, defaultSel(winner.id))) { setSheet({ type: 'options', placeId: poll.placeId, itemId: winner.id }); return } flyToBag(e.currentTarget); addToCart(poll.placeId, winner); patchPoll(poll.id, { ordered: true }); success() }
  const waiting = fr.filter(p => !v[p.id]).map(p => p.name)
  // The winner badge sparkles once when the result comes in (gold, small: no confetti).
  const box = useRef(null)
  useOnChange(win, (p, w) => { if (w && !p) requestAnimationFrame(() => burst(box.current?.querySelector('[data-testid=poll-winner]'), { color: '#F5B400', r: 22 })) })
  return (
    <section ref={box} className={`tile !p-3.5 ${cls}`} data-testid="poll-card" aria-label="Friend poll">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0"><div className="eyebrow">Poll · {r.name}</div><div className="display text-t3 mt-0.5">Which should I order?</div></div>
        <button onClick={() => patchPoll(poll.id, { hidden: true })} aria-label="Hide poll" data-testid="poll-hide" className="w-10 h-10 -mr-1.5 -mt-1.5 rounded-full grid place-items-center text-muted shrink-0"><X size={18} /></button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {opts.map(({ k, it }) => { const n = count(k), pct = total ? n / total : 0, mineV = v.you === k, won = win === k, who = fr.filter(p => v[p.id] === k)
          return (
          <button key={k} onClick={() => vote(k)} aria-pressed={mineV} aria-label={`Vote ${it.name}, ${n} vote${n === 1 ? '' : 's'}`} data-testid={`poll-vote-${k}`}
            className={`relative min-w-0 rounded-md overflow-hidden text-left bg-surface ${won ? 'ring-2 ring-accent' : mineV ? 'ring-2 ring-ink' : ''}`}>
            <span className="relative block aspect-[4/3]"><DishArt thumb iid={it.id} />
              {won && <span data-testid="poll-winner" className="react-in absolute top-2 left-2 h-6 px-2 rounded-full bg-accent text-white text-mini font-bold inline-flex items-center gap-1"><Trophy size={11} aria-hidden />Winner</span>}
              {mineV && <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-ink text-white grid place-items-center" aria-hidden><Check size={13} strokeWidth={3} /></span>}
            </span>
            <span className="block px-2.5 pt-2 pb-2.5">
              <span className="text-cap font-bold leading-tight line-clamp-1">{it.name}</span>
              <span className="mt-2 block h-1.5 rounded-full bg-bg overflow-hidden"><span data-testid="poll-bar" className={`poll-bar block h-full rounded-full ${won ? 'bg-accent' : 'bg-ink'}`} style={{ transform: `scaleX(${pct})` }} /></span>
              <span className="mt-1.5 flex items-center justify-between gap-1 text-mini text-muted"><span className="tabular-nums font-semibold"><Roll v={Math.round(pct * 100) + '%'} /></span>
                <span className="flex">{who.map((p, i) => <span key={p.id} className="rise-in" style={{ marginLeft: i ? -5 : 0 }}><Avatar name={p.name} color={p.color} cls="w-5 h-5 text-[10px] ring-2 ring-surface" /></span>)}</span>
              </span>
            </span>
          </button>) })}
      </div>
      {poll.ordered
        ? <div className="mt-3 flex items-center justify-center gap-2 h-11 rounded-full bg-surface text-cap font-bold" data-testid="poll-done"><Check size={15} className="text-leaf" strokeWidth={3} /> {winner?.name} is in your bag</div>
        : winner
          ? <button onClick={order} data-testid="poll-order" aria-label={`Order the winner, ${winner.name}`} className="mt-3 btn btn-primary w-full !h-12">Order the winner</button>
          : <div className="mt-3 h-11 flex items-center justify-between gap-2 text-cap text-muted"><span className="truncate">{fr.length ? `Waiting for ${waiting.join(' and ')}…` : 'Follow friends so they can vote'}</span>{!v.you && <span className="shrink-0 font-semibold text-ink">Tap to vote</span>}</div>}
      <button onClick={() => openRestaurant(poll.placeId)} className="sr-only">Open {r.name}</button>
    </section>)
}

// The newest poll that is still worth showing.
export const livePolls = s => s.polls.filter(p => !p.hidden)
