import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { isDemo, from } from '../demo'
import { shareUrl } from '../invite'
import { cutOf } from '../cuts'
import { buzz, success } from '../fx'
import { Sheet, Bite, Button, Field, Face, Who, Dots } from '../ui'
import { Chain, Row } from './parts'

function ShareSheet({ sheet, onClose }) {
  const { uid, follows, people, demo, demoFriends, isFriend, blocks, say, oops, go, ensure, refresh } = useApp(), p = sheet.place, made = isDemo(p), [note, setNote] = useState(sheet.note || ''), [st, setSt] = useState({}), url = shareUrl('/place/' + p.key)
  const friends = made ? (demoFriends ? Object.values(demo.people).filter(f => isFriend(f.id)) : []) : follows.filter(f => f.follower === uid && isFriend(f.followee) && !blocks[f.followee]).map(f => people[f.followee]).filter(Boolean)
  const send = async f => { if (st[f.id]) return; setSt(o => ({ ...o, [f.id]: 'busy' })); buzz(6); try { const id = made ? p.id : await ensure(p); await from(f.id, db).send({ from_id: uid, to_id: f.id, place_id: id, ...(sheet.clip && { clip_id: sheet.clip.id }), ...(note.trim() && { note: note.trim() }) }); setSt(o => ({ ...o, [f.id]: 'ok' })); success(); if (!made) refresh(true) } catch (e) { setSt(o => ({ ...o, [f.id]: null })); oops(e, `It did not reach ${f.name}.`) } }
  const link = async () => { try { if (navigator.share) await navigator.share({ title: p.name, text: `${p.name}${p.street ? `, ${p.street}` : ''}`, url }); else { await navigator.clipboard.writeText(url); say('Link copied') } } catch { /* closed */ } }
  return (
    <Sheet title={`Send ${p.name}`} cut={cutOf(p).id} onClose={onClose}>
      {friends.length ? <><Field label="Add a note" value={note} onChange={e => setNote(e.target.value)} maxLength={100} placeholder="Tonight?" autoCapitalize="sentences" />
        <ul className="mt-3 lines">{friends.map(f => <li key={f.id} className="min-h-[72px] flex items-center gap-4"><Face p={f} size={46} /><Who p={f} className="flex-1 text-t4 font-bold" /><Button size="md" variant={st[f.id] === 'ok' ? 'outline' : 'primary'} disabled={!!st[f.id]} onClick={() => send(f)} className="min-w-[84px]">{st[f.id] === 'busy' ? <Dots /> : st[f.id] === 'ok' ? 'Sent' : 'Send'}</Button></li>)}</ul></>
        : made ? <p className="text-ui text-soft">Follow Dev back on Friends, and you can practise sending him places.</p>
        : <><p className="text-ui text-soft">Friends are people you follow who follow you back. You have none here yet.</p><Button size="md" variant="outline" className="mt-4" onClick={() => { onClose(); go('friends') }}>Find a friend</Button></>}
      {url && (friends.length ? <div className="mt-1 border-t border-hair"><Row icon={Chain} onClick={link}>Share a link instead</Row></div> : <Bite className="mt-5" icon={<Chain size={24} />} onClick={link}>Share a link instead</Bite>)}
    </Sheet>)
}
export default ShareSheet
