// Friends.jsx — the Friends tab and /u/:username. Friends = you follow each other. All of it is real people.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { byDbId, legOf } from './places'
import { visible, covers } from './feed'
import { ClipGrid } from './Place'
import { GuestPanel } from './You'
import { craveOf } from './crave'
import { savedInvite } from './invite'
import { GoPill } from './Discover'
import { Icon, Button, Screen, BackBtn, H2, Face, PlaceArt, Failed, RowBones, Bone, Empty, ago } from './ui'

export const REPLIES = ["I'm in", 'Saved it', 'Been there', 'Not for me']
export const FollowBtn = ({ p }) => { const { iFollow, followsMe, toggleFollow } = useApp(), on = iFollow(p.id); return <Button size="md" variant={on ? 'outline' : 'primary'} aria-pressed={on} className="shrink-0" onClick={() => toggleFollow(p)}>{on ? (followsMe(p.id) ? 'Friends' : 'Following') : followsMe(p.id) ? 'Follow back' : 'Follow'}</Button> }
export function PersonRow({ p, right }) {
  const { nav, setSheet } = useApp()
  return <li className="flex items-center pr-5"><button type="button" onClick={() => { setSheet(null); nav(`/u/${p.username}`) }} className="row-press flex-1 min-w-0 min-h-[68px] pl-5 pr-2 py-2 flex items-center gap-3 text-left"><Face p={p} size={46} /><span className="min-w-0"><span className="block text-ui font-bold truncate">{p.name}</span><span className="block text-cap text-muted truncate">@{p.username}</span></span></button>{right === undefined ? <FollowBtn p={p} /> : right}</li>
}
function Sent({ m, cover }) {
  const { uid, people, openPlace, answer, spot, now } = useApp(), mine = m.from_id === uid, who = people[mine ? m.to_id : m.from_id], p = byDbId(m.place_id); if (!who || !p) return null
  return (
    <li className="rounded-lg bg-surface overflow-hidden" data-testid="send">
      <button type="button" onClick={() => openPlace(p)} className="row-press w-full p-3.5 flex items-center gap-3.5 text-left"><PlaceArt place={p} cover={cover} className="w-16 h-16 rounded-md" /><span className="flex-1 min-w-0"><span className="block text-cap text-soft truncate">{mine ? <>You sent <b className="text-ink">{who.name}</b></> : <><b className="text-ink">{who.name}</b> sent you</>} · {ago(m.at)}</span><span className="block mt-0.5 text-[16px] leading-5 font-extrabold semiwide truncate">{p.name}</span>{m.note && <span className="block mt-0.5 text-ui text-ink line-clamp-2">{m.note}</span>}{mine && <span className="block mt-0.5 text-cap text-muted">{m.answer ? `${who.name}: ${m.answer}` : 'No answer yet'}</span>}</span></button>
      {!mine && <div className="px-3 pb-3 grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5" role="group" aria-label={`Answer ${who.name}`}>{REPLIES.map(a => <button key={a} type="button" aria-pressed={m.answer === a} onClick={() => answer(m, a)} className={`h-11 px-1 rounded-full text-mini font-bold whitespace-nowrap ${m.answer === a ? 'bg-gold text-on-gold' : 'bg-raised'}`}>{a}</button>)}</div>}
      {!mine && m.answer === "I'm in" && <div className="px-3.5 pb-3 flex items-center justify-between gap-3 fade-up"><span className="text-cap text-soft">{legOf(p, spot, now).arrive || 'Going now?'}</span><GoPill place={p} /></div>}
    </li>)
}
export function FindPeople({ autoFocus }) {
  const { uid } = useApp(), [q, setQ] = useState(''), [st, setSt] = useState({ s: '', list: [] }), term = q.trim().replace(/^@/, ''), [n, setN] = useState(0)
  useEffect(() => { if (!term) { setSt({ s: '', list: [] }); return undefined } let on = true; const t = setTimeout(() => { setSt(o => ({ ...o, s: 'busy' })); db.searchPeople(term).then(l => on && setSt({ s: 'ok', list: l.filter(p => p.id !== uid) }), () => on && setSt({ s: 'error', list: [] })) }, 300); return () => { on = false; clearTimeout(t) } }, [term, n]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-testid="find-people">
      <label className="mx-5 h-12 rounded-md bg-white border border-line flex items-center gap-2.5 pl-4 pr-1"><Icon.Search size={19} className="text-soft shrink-0" /><input value={q} autoFocus={autoFocus} onChange={e => setQ(e.target.value)} placeholder="Find someone by username" aria-label="Find someone by username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" className="flex-1 min-w-0 bg-transparent outline-none" />{q && <button type="button" onClick={() => setQ('')} aria-label="Clear" className="w-11 h-11 grid place-items-center text-muted"><Icon.Close size={17} /></button>}</label>
      {st.s === 'error' && <Failed text="Search did not work." onRetry={() => setN(x => x + 1)} />}
      {term && st.s === 'ok' && !st.list.length && <p className="px-5 mt-3 text-ui text-soft">Nobody goes by @{term}.</p>}
      <ul className="mt-1">{st.list.map(p => <PersonRow key={p.id} p={p} />)}</ul>
    </div>)
}
/** How many things on Friends are waiting for you (the dot on the tab). */
export const waiting = ({ sends, uid, blocks }) => sends.filter(s => s.to_id === uid && !s.answer && !blocks[s.from_id]).length

export default function Friends() {
  const { guest } = useApp(); if (!guest) return <MyFriends />
  return <Screen title="Friends" tab="friends" testid="friends" className="pb-10"><GuestPanel title="Eat with people you know" text="See where your friends really ate, and send each other places for tonight." img={craveOf('pizza').poster} /></Screen>
}
function MyFriends() {
  const { uid, me, feed, blocks, follows, people, sends, checkins, isFriend, iFollow, load, refresh, openPlace, say } = useApp(), [all, setAll] = useState(false)
  const cov = useMemo(() => covers(visible(feed, blocks)), [feed, blocks])
  const ok = id => people[id] && !blocks[id]
  const back = follows.filter(f => f.followee === uid && !iFollow(f.follower) && ok(f.follower)).map(f => people[f.follower])
  const mine = follows.filter(f => f.follower === uid && ok(f.followee)).map(f => people[f.followee]), friends = mine.filter(p => isFriend(p.id)), pending = mine.filter(p => !isFriend(p.id))
  const inbox = sends.filter(s => !blocks[s.from_id] && !blocks[s.to_id]).sort((a, b) => ((b.to_id === uid && !b.answer) - (a.to_id === uid && !a.answer)) || b.at - a.at)
  const lately = checkins.filter(c => c.user_id !== uid && isFriend(c.user_id) && ok(c.user_id) && byDbId(c.place_id)).slice(0, 12)
  const invite = async () => { const text = `Find me on ScrollBite, I am @${me.username}. ${location.origin}${import.meta.env.BASE_URL.replace(/^\.\//, '/')}${savedInvite() ? `?invite=${savedInvite()}` : ''}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say('Copied. Paste it to a friend.') } } catch { /* closed */ } }
  return (
    <Screen title="Friends" tab="friends" testid="friends" className="pb-10" right={<button type="button" onClick={invite} aria-label="Invite a friend" className="w-11 h-11 grid place-items-center"><Icon.Share size={22} /></button>}>
      <div className="mt-3"><FindPeople /></div>
      {!feed ? (load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="mt-5"><RowBones n={4} /></div>) : <>
        {back.length > 0 && <section className="mt-6" data-testid="follow-back"><H2>They follow you</H2><ul className="mt-1">{back.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {inbox.length > 0 && <section className="mt-7" data-testid="inbox"><H2>Between you</H2><ul className="mt-3 px-5 space-y-2.5">{(all ? inbox : inbox.slice(0, 3)).map(m => <Sent key={m.id} m={m} cover={cov[m.place_id]} />)}</ul>{inbox.length > 3 && !all && <button type="button" onClick={() => setAll(true)} className="mx-5 h-11 text-cap font-bold text-accent">Show all</button>}</section>}
        {lately.length > 0 && <section className="mt-7" data-testid="lately"><H2>Where they went</H2><ul className="mt-1">{lately.map(c => { const p = byDbId(c.place_id), w = people[c.user_id]; return <li key={c.user_id + c.place_id + c.at} className="flex items-center gap-1 pr-5"><button type="button" onClick={() => openPlace(p)} className="row-press flex-1 min-w-0 min-h-[68px] pl-5 py-2 flex items-center gap-3 text-left"><Face p={w} size={46} /><span className="min-w-0"><span className="block text-ui truncate"><b>{w.name}</b> · {ago(c.at)}</span><span className="block text-cap text-soft truncate">{p.name}</span></span></button><GoPill place={p} /></li> })}</ul></section>}
        {friends.length > 0 && <section className="mt-7" data-testid="friends-list"><H2>Your friends</H2><ul className="mt-1">{friends.map(p => <PersonRow key={p.id} p={p} right={null} />)}</ul></section>}
        {pending.length > 0 && <section className="mt-7"><H2 sub="You are friends once they follow you back">Following</H2><ul className="mt-1">{pending.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {!back.length && !mine.length && <Empty icon={Icon.FriendsTab} title="Eat with people you know" text="Find a friend by username. When you follow each other you see where they ate, and you can send places back and forth." action={<Button onClick={invite}>Invite a friend</Button>} />}
      </>}
    </Screen>)
}

export function Person({ username }) {
  const { uid, blocks, people, setSheet, back, nav, isFriend, checkins } = useApp()
  const known = Object.values(people).find(p => p.username === username), [p, setP] = useState(known || null), [st, setSt] = useState('busy'), [clips, setClips] = useState(null)
  const get = async () => { setSt('busy'); try { const x = known || await db.getByUsername(username); setP(x); if (x) setClips(await db.getClips('user_id', x.id)); setSt(x ? 'ok' : 'none') } catch { setSt('error') } }
  useEffect(() => { get() }, [username]) // eslint-disable-line react-hooks/exhaustive-deps
  const been = p && isFriend(p.id) ? [...new Map(checkins.filter(c => c.user_id === p.id && byDbId(c.place_id)).map(c => [c.place_id, c])).values()].slice(0, 5) : []
  return (
    <div className="min-h-full pb-10" data-testid="person">
      <div className="sticky top-0 z-10 bg-bg h-[calc(52px+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-2 flex items-center justify-between"><BackBtn onClick={back} /><span className="text-ui font-bold truncate">@{username}</span>{p && p.id !== uid ? <button type="button" aria-label={`More about ${p.name}`} onClick={() => setSheet({ type: 'person', person: p })} className="w-11 h-11 grid place-items-center"><Icon.More size={22} /></button> : <span className="w-11" />}</div>
      {st === 'none' ? <Empty title="Nobody by that name" /> : st === 'error' && !p ? <Failed text="This profile could not load." onRetry={get} /> : !p ? <div className="mt-6"><RowBones n={1} /></div> : <>
        <div className="px-5 mt-3 flex items-center gap-4"><Face p={p} size={84} /><div className="min-w-0"><h1 className="display text-t3 truncate">{p.name}</h1>{p.id !== uid && !blocks[p.id] && <div className="mt-2.5"><FollowBtn p={p} /></div>}{p.id === uid && <Button size="md" variant="outline" className="mt-2.5" onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Button>}</div></div>
        {blocks[p.id] ? <p className="px-5 mt-6 text-ui text-soft">You blocked {p.name}. You do not see each other here.</p> : <>
          {been.length > 0 && <section className="mt-7"><H2>Been to</H2><ul className="mt-1">{been.map(c => { const x = byDbId(c.place_id); return <li key={c.place_id}><button type="button" onClick={() => nav(`/place/${x.key}`)} className="row-press w-full px-5 min-h-[60px] py-1.5 flex items-center gap-3 text-left"><PlaceArt place={x} className="w-11 h-11 rounded-md" glyph={20} /><span className="flex-1 min-w-0 text-ui font-bold truncate">{x.name}</span><span className="text-cap text-muted">{ago(Date.parse(c.created_at) || c.at)}</span></button></li> })}</ul></section>}
          <section className="mt-7">{st === 'error' ? <Failed text="Clips could not load." onRetry={get} /> : !clips ? <div className="px-5"><Bone className="h-40 w-full" /></div> : clips.length ? <ClipGrid clips={clips} /> : <p className="px-5 text-ui text-soft">No clips yet.</p>}</section></>}
      </>}
    </div>)
}
