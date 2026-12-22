import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { isDemo, from } from '../demo'
import { shareUrl } from '../invite'
import { coverUrl, visible, covers } from '../feed'
import { buzz, success, tick } from '../fx'
import { isApple } from '../inapp'
import { Sheet, Bite, Field, Face, Icon, FoodTile, Button, OpenStatus } from '../ui'
import { Chain } from './parts'

const RING = 900 // the ring round a face: time to change your mind before it goes
const Bubble = p => <svg aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2.800c5.500 0 9.800 3.600 9.800 8.200s-4.300 8.200-9.800 8.200c-1.200 0-2.300-.2-3.400-.5L4.200 21a.8.8 0 0 1-1.100-1l1.300-3.200A7.700 7.700 0 0 1 2.200 11c0-4.600 4.300-8.200 9.800-8.200z" /></svg>
/** Send a place: pick a line, tap a face. Under it the ways out of the app. */
function ShareSheet({ sheet, onClose }) {
  const { uid, now, follows, people, demo, demoFriends, isFriend, blocks, say, oops, go, ensure, refresh, feed } = useApp(), p = sheet.place, made = isDemo(p), url = shareUrl('/place/' + p.key)
  const LINES = [now.mins < 1260 ? 'Tonight?' : 'Tomorrow?', 'This weekend?', 'You need this.'], [line, setLine] = useState(sheet.note ? null : LINES[0]), [note, setNote] = useState(sheet.note || ''), [st, setSt] = useState({}), wait = useRef(new Map()), words = line ?? note.trim(), live = useRef(true)
  const friends = made ? (demoFriends ? Object.values(demo.people).filter(f => isFriend(f.id)) : []) : follows.filter(f => f.follower === uid && isFriend(f.followee) && !blocks[f.followee]).map(f => people[f.followee]).filter(Boolean)
  const pic = (sheet.clip && coverUrl(sheet.clip)) || covers(made ? demo.clips : visible(feed, blocks))[p.id], mark = (id, v) => live.current && setSt(o => ({ ...o, [id]: v }))
  const send = async (f, w) => { wait.current.delete(f.id); mark(f.id, 'busy'); try { const id = made ? p.id : await ensure(p); await from(f.id, db).send({ from_id: uid, to_id: f.id, place_id: id, ...(sheet.clip && { clip_id: sheet.clip.id }), ...(w && { note: w }) }); mark(f.id, 'ok'); success(); if (!live.current) say(`Sent to ${f.name}`); if (!made) refresh(true) } catch (e) { mark(f.id, null); oops(e, `It did not reach ${f.name}.`) } }
  const tap = f => {
    const s = st[f.id], w = wait.current.get(f.id); if (s === 'ok' || s === 'busy') return
    if (w) { clearTimeout(w.t); wait.current.delete(f.id); mark(f.id, null); tick(); return }
    buzz(6); mark(f.id, 'ring'); wait.current.set(f.id, { f, words, t: setTimeout(() => send(f, words), RING) })
  }
  // Closing the sheet does not take a face back: what is still turning goes now.
  const flush = useRef(null); flush.current = send
  useEffect(() => { live.current = true; const w = wait.current; return () => { live.current = false; [...w.values()].forEach(x => { clearTimeout(x.t); flush.current(x.f, x.words) }) } }, [])
  const text = `${p.name}${p.street ? `, ${p.street}` : ''}`
  const copy = async () => { try { await navigator.clipboard.writeText(url); say('Link copied') } catch { say('Press and hold the address to copy it') } }, more = async () => { try { if (navigator.share) await navigator.share({ title: p.name, text, url }); else await copy() } catch { /* closed */ } }
  const Out = ({ icon, label, ...a }) => { const In = <><span className="q-out"><span>{icon}</span></span>{label}</>; return a.href ? <a className="q-way" {...a}>{In}</a> : <button type="button" className="q-way" {...a}>{In}</button> }
  return (
    <Sheet title="Send to" onClose={onClose}>
      <div className="q-ticket"><FoodTile place={p} cover={pic} size={72} /><span className="flex-1 min-w-0"><span className="block display name text-t3 line-clamp-2">{p.name}</span><span className="block mt-0.5 text-cap text-soft"><OpenStatus place={p} /></span></span></div>
      {friends.length > 0 ? <>
        <div className="q-chips !px-5 -mx-5 mt-5" role="group" aria-label="What you say">{LINES.map(l => <button key={l} type="button" aria-pressed={line === l} className="chip" onClick={() => { tick(); setLine(l) }}>{l}</button>)}<button type="button" aria-pressed={line === null} className="chip" onClick={() => { tick(); setLine(null) }}>Write it</button></div>
        {line === null && <Field className="mt-2 fade-up" label="Add a note" value={note} onChange={e => setNote(e.target.value)} maxLength={100} placeholder="Save me a seat" autoCapitalize="sentences" />}
        <ul className="q-faces">{friends.map(f => { const s = st[f.id]; return <li key={f.id}><button type="button" onClick={() => tap(f)} aria-label={s === 'ok' ? `Sent to ${f.name}` : s === 'ring' ? `Sending to ${f.name}. Tap to stop` : `Send to ${f.name}`} data-s={s || undefined} className="q-send-to"><span className="q-ring"><svg aria-hidden viewBox="0 0 84 84"><circle cx="42" cy="42" r="39" /></svg><Face p={f} size={70} />{s === 'ok' && <span className="q-pick"><Icon.Check size={14} /></span>}</span><span className="block mt-1.5 text-cap font-semibold truncate">{s === 'ring' ? 'Tap to stop' : s === 'busy' ? 'Sending' : s === 'ok' ? 'Sent' : f.name.split(' ')[0]}</span></button></li> })}</ul></>
        : <p className="mt-5 text-body">{made ? 'Follow Dev back on Friends, and you can practise sending him places.' : 'No friends in here yet. Send it the way you always do.'}</p>}
      {url && (friends.length ? <div className="q-ways">{<Out icon={<Bubble />} label="Messages" href={`sms:${isApple ? '&' : '?'}body=${encodeURIComponent(`${text} ${url}`)}`} />}<Out icon={<Chain size={25} />} label="Copy link" onClick={copy} /><Out icon={<Icon.More size={24} />} label="More" onClick={more} /></div>
        : <><Bite className="mt-5" icon={<Icon.Share />} onClick={more}>Send the link</Bite><div className="mt-2 flex flex-wrap justify-between gap-x-6"><Button variant="text" onClick={copy}>Copy it</Button><Button variant="text" onClick={() => { onClose(); go('friends') }}>Find a friend</Button></div></>)}
    </Sheet>)
}
export default ShareSheet
