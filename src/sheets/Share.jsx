import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { isDemo, isPractice, from } from '../demo'
import { shareUrl } from '../invite'
import { coverUrl, visible, covers } from '../feed'
import { buzz, success, tick } from '../fx'
import { isApple } from '../inapp'
import { sendPlace } from '../db/friends'
import { account } from '../quiet/state'
import { usePeople } from '../people'
import { openChat } from '../chat/open'
import { Sheet, Bite, Failed, Field, Face, Icon, FoodTile, Button, OpenStatus, Bone } from '../ui'
import { Chain } from './parts'
import AskFriends from './AskFriends'
import PlanMenu from './PlanMenu'
import ThreadMenu from './ThreadMenu'
import MessageReport from './MessageReport'
import PlaceInto from './PlaceInto'
import AddFriend from './AddFriend'
import '../friends.css'

const RING = 900 // the ring round a face: time to change your mind before it goes
const Bubble = p => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2.800c5.500 0 9.800 3.600 9.800 8.200s-4.300 8.200-9.800 8.200c-1.200 0-2.300-.2-3.400-.5L4.200 21a.8.8 0 0 1-1.100-1l1.300-3.200A7.700 7.700 0 0 1 2.200 11c0-4.600 4.300-8.200 9.800-8.200z" /></svg>
const Out = ({ icon, label, ...a }) => { const In = <><span className="q-out"><span>{icon}</span></span>{label}</>; return a.href ? <a className="q-way" {...a}>{In}</a> : <button type="button" className="q-way" {...a}>{In}</button> }
/** Send a place: pick a line, tap a face. Over it the question for a whole group, under it the ways out of the app. */
function SendSheet({ sheet, onClose }) {
  const app = useApp(), { uid, guest, now, demo, say, oops, ensure, refresh, feed, blocks, setSheet, flags, need } = app, p = sheet.place, made = isDemo(p), url = isPractice(p) ? '' : shareUrl('/place/' + p.key) /* your practice shop is on this phone only: a link would show somebody else a different one */, { friends: real, practice, state, again } = usePeople(), a = account.use(uid)
  // The first ones are also the server's own quick lines: those go through between everybody.
  const LINES = [now.mins < 1260 && now.mins >= 300 ? 'Tonight?' : null, 'This weekend?', 'You\u2019d love this'].filter(Boolean), start = sheet.note && !/^(Tonight\?|Come with me)$/.test(sheet.note) ? sheet.note : '', [line, setLine] = useState(start ? null : LINES[0]), [note, setNote] = useState(start), [st, setSt] = useState({}), wait = useRef(new Map()), words = (line ?? note.trim()).replace('\u2019', "'"), live = useRef(true)
  const friends = made ? practice : real, own = made || !!a?.adult
  const pic = (sheet.clip && coverUrl(sheet.clip)) || covers(made ? demo.clips : visible(feed, blocks))[p.id], mark = (id, v) => live.current && setSt(o => ({ ...o, [id]: v }))
  const send = async (f, w) => {
    wait.current.delete(f.id); mark(f.id, 'busy')
    try {
      const id = made ? p.id : await ensure(p), row = { from_id: uid, to_id: f.id, place_id: id, ...(sheet.clip && { clip_id: sheet.clip.id }), ...(w && { note: w }) }, r = made ? await from(f.id, db).send(row) : await sendPlace(row)
      mark(f.id, 'ok'); success(); if (r && w && !r.note) say(`${f.name.split(' ')[0]} got the place, without your words`); else if (!live.current) say(`Sent to ${f.name}`); if (!made) refresh(true)
    } catch (e) { mark(f.id, null); oops(e, `It did not reach ${f.name}.`) }
  }
  const tap = f => {
    const s = st[f.id], w = wait.current.get(f.id); if (s === 'busy') return
    if (s === 'ok') { if (!made && flags.chat) openChat(app, f); return }
    if (w) { clearTimeout(w.t); wait.current.delete(f.id); mark(f.id, null); tick(); return }
    buzz(6); mark(f.id, 'ring'); wait.current.set(f.id, { f, words, t: setTimeout(() => send(f, words), RING) })
  }
  // Closing the sheet does not take a face back: what is still turning goes now.
  const flush = useRef(null); flush.current = send
  useEffect(() => { live.current = true; const w = wait.current; return () => { live.current = false; [...w.values()].forEach(x => { clearTimeout(x.t); flush.current(x.f, x.words) }) } }, [])
  const text = `${p.name}${p.street ? `, ${p.street}` : ''}`, ask = () => { const x = { type: 'share', what: 'ask', place: p, clip: sheet.clip }; if (!need('ask your friends', 'setSheet', x)) setSheet(x) }
  const copy = async () => { try { await navigator.clipboard.writeText(url); say('Link copied') } catch { say('Press and hold the address to copy it') } }, more = async () => { try { if (navigator.share) await navigator.share({ title: p.name, text, url }); else await copy() } catch { /* closed */ } }
  const Ways = url && <div className="q-ways"><Out icon={<Bubble />} label="Messages" href={`sms:${isApple ? '&' : '?'}body=${encodeURIComponent(`${text} ${url}`)}`} /><Out icon={<Chain size={25} />} label="Copy link" onClick={copy} /><Out icon={<Icon.More size={24} />} label="More" onClick={more} /></div>
  const Group = !made && <button type="button" className="pp-group on-food" onClick={ask} data-testid="ask-friends"><span className="flex-1 min-w-0"><span className="display text-t3 block">Ask friends</span><span className="block text-cap font-semibold">They vote in your group chat, no account</span></span><Icon.ChevronRight size={22} /></button>
  return (
    <Sheet title="Send to" onClose={onClose}>
      <div className="q-ticket"><FoodTile place={p} cover={pic} size={72} /><span className="flex-1 min-w-0"><span className="block display name text-t3 line-clamp-2">{p.name}</span><span className="block mt-0.5 text-cap text-soft"><OpenStatus place={p} /></span></span></div>
      {friends.length > 0 ? <>
        <div className="q-chips !px-5 -mx-5 mt-5" role="group" aria-label="What you say">{LINES.map(l => <button key={l} type="button" aria-pressed={line === l} className="chip" onClick={() => { tick(); setLine(l) }}>{l}</button>)}{(own || line === null) && <button type="button" aria-pressed={line === null} className="chip" onClick={() => { tick(); setLine(null) }}>Write it</button>}</div>
        {line === null && <Field className="mt-2 fade-up" label="Add a note" value={note} onChange={e => setNote(e.target.value)} maxLength={100} placeholder="Save me a seat" autoCapitalize="sentences" />}
        <ul className="q-faces">{friends.map(f => { const s = st[f.id], talk = s === 'ok' && !made && flags.chat; return <li key={f.id}><button type="button" onClick={() => tap(f)} aria-label={s === 'ok' ? `Sent to ${f.name}${talk ? '. Open the chat' : ''}` : s === 'ring' ? `Sending to ${f.name}. Tap to stop` : `Send to ${f.name}`} data-s={s || undefined} className="q-send-to"><span className="q-ring"><svg aria-hidden viewBox="0 0 84 84"><circle cx="42" cy="42" r="39" /></svg><Face p={f} size={70} />{s === 'ok' && <span className="q-pick"><Icon.Check size={14} /></span>}</span><span className={`block mt-1.5 text-cap font-semibold truncate ${talk ? 'underline underline-offset-4 decoration-2' : ''}`}>{s === 'ring' ? 'Tap to stop' : s === 'busy' ? 'Sending' : talk ? 'Open chat' : s === 'ok' ? 'Sent' : f.name.split(' ')[0]}</span></button></li> })}</ul>{Group}{Ways}</>
        : state === 'busy' ? <><div className="q-faces mt-5" aria-label="Loading your friends" data-testid="people-loading">{[0, 1, 2].map(i => <span key={i} className="grid justify-items-center gap-2"><Bone className="w-[70px] h-[70px] !rounded-full" /><Bone className="h-3 w-12 !rounded-[6px]" /></span>)}</div>{Group}{Ways}</>
          : state === 'error' ? <><Failed className="!px-0 mt-3" text="Your friends could not load." onRetry={again} />{Group}{Ways}</>
            : made ? <p className="mt-5 text-body">Accept Dev on Friends, and you can practice sending him places.</p>
              : <><p className="mt-5 text-body">{guest ? 'Send it the way you always do.' : 'No friends in here yet. Your group chat works too.'}</p><Bite className="mt-4" sub="They say yes without an account" aria-label="Ask friends" onClick={ask}>Ask friends</Bite>{Ways}{!guest && <Button variant="text" className="mt-3" onClick={() => setSheet({ type: 'share', what: 'add' })}>Add a friend</Button>}</>}
    </Sheet>)
}

// This file is the one door for everything between people: setSheet({ type: 'share', what: '...', ... }). Without `what` it sends a place.
const ALL = { ask: AskFriends, plan: PlanMenu, thread: ThreadMenu, message: MessageReport, into: PlaceInto, add: AddFriend }
export default function ShareSheet({ sheet, onClose }) { const C = ALL[sheet.what] || SendSheet; return <C key={sheet.what || 'send'} sheet={sheet} onClose={onClose} /> }
