// FeedSheets.jsx — sheets opened from the Watch feed (owner: feed builder).
//   setSheet({ type: 'comments', f })                       comments under a clip (f = feed item)
//   setSheet({ type: 'share', text, placeId?, itemId? })    send to a friend / copy link (used app-wide)
//   setSheet({ type: 'quicklook', f })                      press and hold a clip: the place at a glance, reactions, comments
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useApp, REACTIONS } from './store'
import { commentsSync, byId, PEOPLE, MILES, friendsWhoWent, daysAgoText } from './api'
import { success, tick, buzz } from './fx'
import { Sheet, Avatar, Button, useCopy, CopyBtn, ShopFront, StatusTag, OpenStatus, PlaceName, Signoff, DealLine, FriendLine } from './ui'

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
      {all.length === 0 && <p className="text-cap text-muted py-4 text-center">No comments yet. Say what you thought of {r.name}.</p>}
      <div className="space-y-3">
        {all.map((c, i) => <div key={i} className="flex gap-3"><Avatar name={c.who} color="#3A3631" size={32} /><div><div className="text-ui"><b>{c.who}</b> {c.verified && <span className="inline-flex items-center gap-1 h-5 px-1.5 ml-1.5 rounded-xs bg-cream text-bg text-mini font-bold align-middle">Been here</span>}</div><div className="text-ui text-soft [overflow-wrap:anywhere]">{c.text}</div></div></div>)}
      </div>
      <div className="flex gap-2 mt-4">
        <input value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} aria-label="write a comment" placeholder="Add a comment" className="field flex-1 min-w-0 rounded-md px-4 h-11 text-ui outline-none" />
        <Button size="md" onClick={post}>Post</Button>
      </div>
      <button onClick={() => { onClose(); openPlace(r.id) }} className="mt-4 w-full min-h-11 rounded-md border-[1.5px] border-line font-semibold text-ui px-3">See {r.name}</button>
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
      {dish && fr.length === 0 && <p className="text-cap text-muted mb-1">Follow friends in You and you can send places straight to them.</p>}
      <div className="mt-3 rounded-sm bg-bg p-3 text-cap break-all select-all text-muted">{LINK()}</div>
      <CopyBtn copy={copy} msg="Link copied" label="Copy link" onDone={onClose} />
    </Sheet>)
}

// Press and hold a clip: the place at a glance. Nothing here adds or buys anything; it reacts, comments, or goes to the place.
function QuickLookSheet({ sheet, onClose }) {
  const { s, react, setSheet, nav, openPlace, visited, lastVisit } = useApp()
  const f = sheet.f, r = byId[f.placeId], been = visited(r.id)
  const fr = friendsWhoWent(r.id, s.friends)[0], mine = s.reactions[f.id]
  const n = (s.comments[f.id] || []).length + commentsSync(f.itemId).length
  const days = been ? Math.max(0, Math.round((Date.now() - lastVisit(r.id)) / 864e5)) : 0
  return (
    <Sheet title="Quick look" onClose={onClose}>
      <div className="flex gap-4 items-start">
        <ShopFront place={r} lit={false} width={132} className="shrink-0" />
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap"><StatusTag visited={been} size="sm" /></div>
          <PlaceName place={r} as="h3" size="sm" tone="gold" className="[overflow-wrap:anywhere]" />
          <OpenStatus placeId={r.id} className="text-cap" />
          <div className="text-cap text-soft">{r.cuisine} · {MILES[r.id]} mi{r.familyRun ? ' · Family-run' : ''}</div>
        </div>
      </div>
      <p className="text-ui text-soft mt-4">{r.story}</p>
      <Signoff place={r} prefix="from " tone="cream" size={22} className="mt-1" />
      <div className="mt-3 flex flex-col gap-2">
        {fr && <FriendLine who={fr.person} text={`checked in here · ${daysAgoText(fr.daysAgo)}`} />}
        {!been && <DealLine place={r} />}
        {been && <div className="text-cap text-soft">You checked in {days < 1 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}</div>}
      </div>
      <div className="eyebrow mt-5">What did you think of the clip?</div>
      <div className="mt-2 flex gap-2" role="group" aria-label="Reactions">
        {REACTIONS.map(e => <button key={e} onClick={() => { react(f.id, e); if (mine !== e) buzz(8) }} aria-pressed={mine === e} aria-label={`React ${e}`} className={`w-12 h-12 rounded-md grid place-items-center text-[22px] border-[1.5px] ${mine === e ? 'border-gold bg-raised' : 'border-line'}`}>{e}</button>)}
      </div>
      <div className="mt-5 flex flex-col gap-2.5">
        <Button full onClick={() => { onClose(); nav(`/go/${r.id}`) }}>Go there</Button>
        <div className="flex gap-2.5">
          <Button variant="outline" className="flex-1 min-w-0" onClick={() => { onClose(); openPlace(r.id) }}>See place</Button>
          <Button variant="outline" className="flex-1 min-w-0" onClick={() => setSheet({ type: 'comments', f })}>Comments{n ? ` (${n})` : ''}</Button>
        </div>
      </div>
    </Sheet>)
}

export const FEED_SHEETS = { comments: CommentsSheet, share: ShareSheet, quicklook: QuickLookSheet }
