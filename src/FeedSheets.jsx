// FeedSheets.jsx — sheets opened from the Watch feed (owner: feed builder).
//   setSheet({ type: 'comments', f })                       comments under a clip (f = feed item)
//   setSheet({ type: 'share', text, placeId?, itemId? })    send to a friend / copy link (used app-wide)
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useApp } from './store'
import { commentsSync, byId, PEOPLE } from './api'
import { success, tick } from './fx'
import { Sheet, Avatar, Button, useCopy, CopyBtn } from './ui'

const LINK = () => location.href

function CommentsSheet({ sheet, onClose }) {
  const { s, set, toggle, say, openPlace, visited } = useApp()
  const [txt, setTxt] = useState('')
  const f = sheet.f, r = byId[f.placeId]
  const all = [...(s.comments[f.id] || []), ...commentsSync(f.itemId)]
  const post = () => { if (!txt.trim()) return; set('comments', c => ({ ...c, [f.id]: [{ who: 'You', text: txt.trim(), verified: visited(r.id) }, ...(c[f.id] || [])] })); setTxt('') }
  return (
    <Sheet title={`Comments (${all.length})`} onClose={onClose}>
      {f.by !== '@you' && <div className="flex items-center justify-between gap-3 mb-3 rounded-md bg-bg p-3"><span className="text-ui"><span className="text-muted">Clip by </span><b>{f.by}</b></span><Button size="md" variant={s.follows[f.by] ? 'outline' : 'primary'} onClick={() => { toggle('follows', f.by); if (!s.follows[f.by]) success(); say(s.follows[f.by] ? 'Unfollowed' : `Following ${f.by}`) }}>{s.follows[f.by] ? 'Following' : 'Follow'}</Button></div>}
      <div className="space-y-3">
        {all.map((c, i) => <div key={i} className="flex gap-3"><Avatar name={c.who} color="#3A3631" size={32} /><div><div className="text-ui"><b>{c.who}</b> {c.verified && <span className="text-mini text-gold font-bold ml-1">Checked in</span>}</div><div className="text-ui text-soft">{c.text}</div></div></div>)}
      </div>
      <div className="flex gap-2 mt-4">
        <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} aria-label="write a comment" placeholder="Add a comment" className="field flex-1 min-w-0 rounded-md px-4 h-11 text-ui outline-none" />
        <Button size="md" onClick={post}>Post</Button>
      </div>
      <button onClick={() => { onClose(); openPlace(r.id) }} className="mt-3 w-full min-h-11 rounded-md border-[1.5px] border-line font-semibold text-ui">See {r.name}</button>
    </Sheet>)
}

// Share: send the place/dish straight to a friend (simulated outbox, store sendTo) with a note, or copy the link.
const NOTES = [['😋', 'yum'], ['🔥', 'fire'], ['👀', 'eyes'], ['go here!', 'go']]
function ShareSheet({ sheet, onClose }) {
  const { s, sendTo } = useApp()
  const copy = useCopy()
  const [note, setNote] = useState(''), [sent, setSent] = useState({}), tm = useRef([])
  useEffect(() => () => tm.current.forEach(clearTimeout), [])
  const fr = PEOPLE.filter(p => s.friends[p.id]), dish = !!sheet.placeId
  const send = p => { if (sent[p.id]) return; sendTo(p.id, { placeId: sheet.placeId, itemId: sheet.itemId, note }); setSent(o => ({ ...o, [p.id]: 'sending' })); tm.current.push(setTimeout(() => setSent(o => ({ ...o, [p.id]: 'sent' })), 420)) }
  return (
    <Sheet title="Share" onClose={onClose}>
      <div className="text-ui text-soft mb-3">{sheet.text}</div>
      {dish && fr.length > 0 && <>
        <div className="eyebrow">Send to</div>
        <div className="mt-2 -mx-5 px-5 flex gap-3 overflow-x-auto hide-scroll" role="group" aria-label="Friends">
          {fr.map(p => <button key={p.id} onClick={() => send(p)} aria-label={`Send to ${p.name}`} data-testid="send-friend" className="shrink-0 w-16 flex flex-col items-center gap-1.5">
            <span className="relative"><Avatar name={p.name} color={p.color} size={56} />{sent[p.id] === 'sent' && <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-gold text-on-gold grid place-items-center ring-2 ring-surface"><Check size={13} strokeWidth={3} className="check-pop" /></span>}</span>
            <span className="text-cap font-semibold truncate w-full text-center">{sent[p.id] === 'sent' ? 'Sent' : sent[p.id] ? 'Sending' : p.name}</span>
          </button>)}
        </div>
        <div className="mt-3 flex gap-2 flex-wrap" role="group" aria-label="Add a note">
          {NOTES.map(([n, k]) => <button key={k} onClick={() => { setNote(x => x === n ? '' : n); tick() }} aria-pressed={note === n} aria-label={`Note ${n}`} className="chip">{n}</button>)}
        </div>
        <div className="mt-4 border-t border-hair" />
      </>}
      <div className="mt-3 rounded-sm bg-bg p-3 text-cap break-all select-all text-muted">{LINK()}</div>
      <CopyBtn copy={copy} msg="Link copied" label="Copy link" onDone={onClose} />
    </Sheet>)
}

export const FEED_SHEETS = { comments: CommentsSheet, share: ShareSheet }
