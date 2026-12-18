// FeedSheets.jsx — sheets opened from the Watch feed (owner: feed builder).
//   setSheet({ type: 'comments', f })                       comments under a clip (f = feed item)
//   setSheet({ type: 'share', text, placeId?, itemId? })    send to a friend / copy link (used app-wide)
//   setSheet({ type: 'quicklook', f })                      press and hold a clip: the place at a glance, reactions, comments
import { useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { useApp } from './store'
import { commentsSync, byId, PEOPLE, MILES, friendsWhoWent, daysAgoText } from './api'
import { success, tick } from './fx'
import { Sheet, Avatar, Button, useCopy, CopyBtn, ShopFront, StatusTag, OpenStatus, PlaceName, Signoff, DealLine, FriendLine } from './ui'

const LINK = () => location.href

// Comments, TikTok pattern: "N comments", avatar + name + text, "2d · Reply", a small heart with its count on the
// right, quick replies and the input pinned at the bottom with your photo.
const QUICK = ['Going this week', 'Saving this', 'How big is it?', 'Best in the area']
function CommentsSheet({ sheet, onClose }) {
  const { s, set, visited } = useApp()
  const [txt, setTxt] = useState(''), input = useRef(null)
  const f = sheet.f, r = byId[f.placeId]
  const ages = ['2h', '5h', '1d', '2d', '3d', '5d']
  const all = [...(s.comments[f.id] || []).map(c => ({ ...c, age: 'now' })), ...commentsSync(f.itemId).map((c, i) => ({ ...c, age: ages[i % ages.length] }))]
  const post = t => { const v = (t ?? txt).trim(); if (!v) return; set('comments', c => ({ ...c, [f.id]: [{ who: 'You', text: v.slice(0, 300), verified: visited(r.id) }, ...(c[f.id] || [])] })); setTxt(''); success() }
  const key = (c, i) => `c:${f.id}:${c.who}:${i}`
  const base = (c, i) => { let h = 7; for (const ch of c.who + c.text) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return c.who === 'You' ? 0 : 2 + (h % 60) - i * 3 }
  return (
    <Sheet title={`${all.length} comment${all.length === 1 ? '' : 's'}`} onClose={onClose}>
      {all.length === 0 && <p className="text-cap text-muted py-6 text-center">No comments yet. Say what you thought of {r.name}.</p>}
      <ul className="space-y-4 pb-2" data-testid="comments">
        {all.map((c, i) => { const k = key(c, i), on = !!s.helpful[k], n = Math.max(0, base(c, i)) + (on ? 1 : 0), p = PEOPLE.find(x => x.name === c.who); return (
          <li key={k} className="flex gap-3">
            <Avatar name={c.who} color={p?.color || '#3A3631'} size={36} src={c.who === 'You' ? s.photo : undefined} />
            <div className="flex-1 min-w-0">
              <div className="text-cap text-muted font-semibold flex items-center gap-1.5">{c.who === 'You' ? (s.name || 'You') : c.who}{c.verified && <span className="h-[18px] px-1.5 rounded-[5px] bg-cream text-bg text-[11px] leading-[18px] font-bold">Been here</span>}</div>
              <p className="text-ui text-ink mt-0.5 [overflow-wrap:anywhere]">{c.text}</p>
              <div className="mt-1 flex items-center gap-3 text-mini text-muted font-semibold"><span>{c.age}</span><button type="button" onClick={() => { setTxt(`@${c.who} `); input.current?.focus() }} className="min-h-8 px-0.5">Reply</button></div>
            </div>
            <button type="button" onClick={() => { set('helpful', o => ({ ...o, [k]: !o[k] })); tick() }} aria-pressed={on} aria-label={`Like comment from ${c.who}`} className={`w-11 shrink-0 flex flex-col items-center pt-1 ${on ? 'text-gold' : 'text-muted'}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden><path d="M19.5 12.57L12 20l-7.5-7.43A5 5 0 1 1 12 6.01a5 5 0 1 1 7.5 6.57" /></svg>
              {n > 0 && <span className="text-mini tabular mt-0.5">{n}</span>}
            </button>
          </li>) })}
      </ul>
      <div className="sticky bottom-0 -mx-5 px-4 pt-2 pb-1 bg-surface border-t border-hair">
        <div className="flex gap-2 overflow-x-auto hide-scroll pb-2" role="group" aria-label="Quick comments">{QUICK.map(q => <button key={q} type="button" onClick={() => post(q)} className="shrink-0 h-9 px-3 rounded-full bg-bg text-cap font-semibold text-soft">{q}</button>)}</div>
        <div className="flex items-center gap-2.5">
          <Avatar name={s.name || null} color="#3A3631" size={34} src={s.photo} />
          <label className="flex-1 min-w-0 h-11 rounded-full bg-bg flex items-center pl-4 pr-1">
            <input ref={input} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && post()} aria-label="write a comment" placeholder="Add comment..." className="flex-1 min-w-0 bg-transparent outline-none text-ui" />
            <button type="button" onClick={() => post()} disabled={!txt.trim()} aria-label="Post comment" className={`w-9 h-9 rounded-full grid place-items-center ${txt.trim() ? 'bg-gold text-on-gold' : 'text-muted'}`}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg></button>
          </label>
        </div>
      </div>
    </Sheet>)
}

// Share: send the place/dish straight to a friend (simulated outbox, store sendTo) with a note, or copy the link.
const NOTES = [['Try this', 'try'], ['Friday?', 'fri'], ['Go here', 'go'], ['You would love it', 'love']]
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
  const { s, setSheet, nav, openPlace, visited, lastVisit } = useApp()
  const f = sheet.f, r = byId[f.placeId], been = visited(r.id)
  const fr = friendsWhoWent(r.id, s.friends)[0]
  const n = (s.comments[f.id] || []).length + commentsSync(f.itemId).length
  const days = been ? Math.max(0, Math.round((Date.now() - lastVisit(r.id)) / 864e5)) : 0
  return (
    <Sheet title="Quick look" onClose={onClose}>
      <div className="flex gap-4 items-start">
        <ShopFront place={r} width={112} />
        <div className="min-w-0 flex-1 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 flex-wrap"><StatusTag visited={been} size="sm" /></div>
          <PlaceName place={r} as="h3" size="sm" tone="gold" className="[overflow-wrap:anywhere]" />
          <OpenStatus placeId={r.id} className="text-cap" />
          <div className="text-cap text-soft">{r.cuisine} · {MILES[r.id]} mi{r.familyRun ? ' · Family-run' : ''}</div>
        </div>
      </div>
      <p className="text-ui text-soft mt-4">{r.story}</p>
      <Signoff place={r} prefix="– " className="mt-1" />
      <div className="mt-3 flex flex-col gap-2">
        {fr && <FriendLine who={fr.person} text={`checked in here · ${daysAgoText(fr.daysAgo)}`} />}
        {!been && <DealLine place={r} />}
        {been && <div className="text-cap text-soft">You checked in {days < 1 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`}</div>}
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
