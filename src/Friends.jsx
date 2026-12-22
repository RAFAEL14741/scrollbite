// Friends.jsx — the Friends tab and /u/:username. Friends = you follow each other. Real people first; the labelled demo people
// (demo.js) stand in until you have your first friend, and only ever at demo places.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { isDemo, from } from './demo'
import { byDbId, legOf } from './places'
import { visible, covers, coverUrl } from './feed'
import { ClipGrid, GuestPanel, GoPill } from './rows'
import { shareUrl } from './invite'
import { toneFor } from './cuts'
import { Icon, IconButton, SearchField, Bite, Button, Screen, Hero, BigName, H2, Face, FoodTile, DemoTag, Who, Failed, RowBones, Bone, Empty, toneOfFood, useBar, ago } from './ui'

export const REPLIES = ["I'm in", 'Saved it', 'Been there', 'Not for me']
export const FollowBtn = ({ p }) => { const { iFollow, followsMe, toggleFollow } = useApp(), on = iFollow(p.id); return <Button size="md" variant={on ? 'outline' : 'primary'} aria-pressed={on} className="shrink-0" onClick={() => toggleFollow(p)}>{on ? (followsMe(p.id) ? 'Friends' : 'Following') : followsMe(p.id) ? 'Follow back' : 'Follow'}</Button> }
export function PersonRow({ p, right }) {
  const { nav, setSheet } = useApp()
  return <li className="flex items-center pr-5" data-testid="person-row"><button type="button" onClick={() => { setSheet(null); nav(`/u/${p.username}`) }} className="row-press flex-1 min-w-0 min-h-[72px] pl-5 pr-2 py-2 flex items-center gap-4 text-left"><Face p={p} size={48} /><span className="min-w-0"><Who p={p} className="text-t4 font-bold" /><span className="block mt-0.5 text-cap font-semibold text-muted truncate">@{p.username}</span></span></button>{right === undefined ? <FollowBtn p={p} /> : right}</li>
}
const at = x => (isDemo(x) || !x.at ? null : ago(x.at))
const when = x => { const t = at(x); return t && (t === 'now' ? 'just now' : /[mhd]$/.test(t) ? `${t} ago` : t) }

/** A friend sent you a place: their picture of it, their words, your answer. lead = the newest you said yes to: the way there is the button. */
function Sent({ m, cover, lead }) {
  const { people, openPlace, answer, nav, spot, now, setSheet } = useApp(), who = people[m.from_id], p = byDbId(m.place_id); if (!who || !p) return null
  const leg = legOf(p, spot, now)
  return (
    <li className="relative" data-testid="send"><div className="rounded-lg bg-white shadow-float">
      <div className="flex">
        <button type="button" onClick={() => openPlace(p)} aria-label={`Open ${p.name}`} className="relative shrink-0 w-[116px] min-h-[138px] self-stretch !rounded-l-lg"><FoodTile place={p} cover={cover} big className="absolute inset-0 rounded-tl-lg" /><span className="absolute -right-4 bottom-3 rounded-full ring-[3px] ring-white"><Face p={who} size={40} /></span></button>
        <div className="min-w-0 flex-1 pl-7 pr-4 pt-3.5 pb-3"><p className="flex items-center gap-1.5 flex-wrap text-cap font-semibold text-muted"><span className="truncate">{who.name} sent you</span>{isDemo(m) ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span>{when(m)}</span>}</p>
          <h3><button type="button" onClick={() => openPlace(p)} className="text-left min-h-11 min-w-11 flex items-center"><BigName as="span" name={p.name} width={170} max={28} lines={3} className="!text-[26px] !leading-[28px] line-clamp-3" /></button></h3>
          {m.note && <p className="human text-say3 line-clamp-3 [overflow-wrap:anywhere]">&#8220;{m.note}&#8221;</p>}</div></div>
      <div className="px-3.5 py-3.5 grid grid-cols-2 gap-2" role="group" aria-label={`Answer ${who.name}`}>{REPLIES.map(a => <button key={a} type="button" aria-pressed={m.answer === a} onClick={() => answer(m, a)} className="answer">{a}</button>)}</div></div>
      {lead && <div className="pt-3 fade-up"><Bite mins={leg.real ? leg.mins : undefined} sub={leg.demo ? 'Practice, no walking' : leg.arrive ? leg.arrive.charAt(0).toLowerCase() + leg.arrive.slice(1) : undefined} aria-label={`Go there: ${p.name}`} onClick={() => nav(`/go/${p.key}`)}>Go there</Bite></div>}
    </li>)
}
/** What you sent, and what they said. */
function Out({ m, cover }) {
  const { people, openPlace } = useApp(), who = people[m.to_id], p = byDbId(m.place_id); if (!who || !p) return null
  return (
    <li data-testid="send"><button type="button" onClick={() => openPlace(p)} className="row-press w-full min-h-20 px-5 py-2 flex items-center gap-4 text-left"><Corner p={p} who={who} cover={cover} /><span className="flex-1 min-w-0"><span className="flex items-center gap-2 text-cap font-semibold text-muted"><span className="truncate">You sent {who.name}{at(m) ? `, ${when(m)}` : ''}</span>{isDemo(m) && <DemoTag />}</span><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span><span className={`block mt-0.5 text-cap font-semibold ${m.answer ? 'text-ink' : 'text-muted'}`}>{m.answer ? `${who.name}: ${m.answer}` : 'No answer yet'}</span></span></button></li>)
}
const Corner = ({ p, who, cover }) => <span className="relative shrink-0 mr-1"><FoodTile place={p} cover={cover} size={64} /><span className="absolute -right-2 -bottom-1.5 rounded-full ring-[3px] ring-bg"><Face p={who} size={30} /></span></span>
function Went({ c, cover }) {
  const { people, openPlace } = useApp(), p = byDbId(c.place_id), w = people[c.user_id]; if (!p || !w) return null
  return <li className="flex items-center gap-1 pr-5"><button type="button" onClick={() => openPlace(p)} className="row-press flex-1 min-w-0 min-h-20 pl-5 py-2 flex items-center gap-4 text-left"><Corner p={p} who={w} cover={cover} /><span className="min-w-0"><span className="flex items-center gap-2 text-cap font-semibold text-muted"><span className="truncate">{w.name}{at(c) ? `, ${when(c)}` : ''}</span>{isDemo(p) && <DemoTag />}</span><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span></span></button><GoPill place={p} /></li>
}

function useFind() {
  const { uid } = useApp(), [q, setQ] = useState(''), [st, setSt] = useState({ s: '', list: [] }), term = q.trim().replace(/^@/, ''), [n, setN] = useState(0)
  useEffect(() => { if (!term) { setSt({ s: '', list: [] }); return undefined } let on = true; const t = setTimeout(() => { setSt(o => ({ ...o, s: 'busy' })); db.searchPeople(term).then(l => on && setSt({ s: 'ok', list: l.filter(p => p.id !== uid) }), () => on && setSt({ s: 'error', list: [] })) }, 300); return () => { on = false; clearTimeout(t) } }, [term, n]) // eslint-disable-line react-hooks/exhaustive-deps
  return { q, setQ, term, ...st, retry: () => setN(x => x + 1) }
}
function Found({ f, invite }) {
  return (
    <div data-testid="find-people" className="pt-2">
      {f.s === 'error' && <Failed text="Search did not work." onRetry={f.retry} />}{f.s === 'busy' && !f.list.length && <RowBones n={2} />}
      {f.s === 'ok' && !f.list.length && <div className="px-5 pt-3"><p className="human text-say2">Nobody goes by @{f.term}.</p><Button variant="text" className="mt-2" onClick={invite}>Invite them</Button></div>}
      <ul>{f.list.map(p => <PersonRow key={p.id} p={p} />)}</ul>
    </div>)
}
/** How many things on Friends are waiting for you (the dot on the tab). */
export const waiting = ({ sends, demoSends = [], uid, blocks }) => sends.filter(s => s.to_id === uid && !s.answer && !blocks[s.from_id]).length + demoSends.filter(s => isDemo(s.from_id) && !s.answer).length

export default function Friends() {
  const { guest, uid, me, feed, blocks, follows, people, sends, checkins, demo, demoFriends, demoSends, demoPlaces, isFriend, iFollow, followsMe, load, refresh, nav, say } = useApp(), [all, setAll] = useState(false), f = useFind()
  const cov = useMemo(() => ({ ...covers(demo.clips), ...covers(visible(feed, blocks)) }), [feed, blocks, demo]), ok = id => people[id] && !blocks[id], left = id => demoPlaces.some(p => p.id === id)
  const pic = m => { const c = m.clip_id && (isDemo(m.clip_id) ? demo.clips : feed || []).find(x => x.id === m.clip_id); return (c && coverUrl(c)) || cov[m.place_id] }
  const fans = follows.filter(x => x.followee === uid && !iFollow(x.follower) && ok(x.follower)).map(x => people[x.follower]), mine = follows.filter(x => x.follower === uid && ok(x.followee)).map(x => people[x.followee]), friends = mine.filter(p => isFriend(p.id)), pending = mine.filter(p => !isFriend(p.id))
  const cast = demoFriends ? Object.values(demo.people).filter(p => p.been.some(left)) : [], dFans = cast.filter(p => followsMe(p.id) && !iFollow(p.id)), dFriends = cast.filter(p => isFriend(p.id)), dSome = cast.filter(p => !followsMe(p.id))
  const box = [...sends.filter(s => !blocks[s.from_id] && !blocks[s.to_id]).sort((a, b) => ((b.to_id === uid && !b.answer) - (a.to_id === uid && !a.answer)) || b.at - a.at), ...demoSends.filter(s => left(s.place_id))].filter(s => byDbId(s.place_id))
  const got = box.filter(s => s.to_id === uid && s.from_id !== uid), out = box.filter(s => s.from_id === uid && s.to_id !== uid), lead = got.find(s => s.answer === "I'm in")?.id, shown = all ? got : got.slice(0, 2)
  const lately = [...checkins.filter(c => c.user_id !== uid && isFriend(c.user_id) && ok(c.user_id)), ...(demoFriends ? demo.visits.filter(c => isFriend(c.user_id) && left(c.place_id)) : [])].filter(c => byDbId(c.place_id)).slice(0, 12)
  const invite = async () => { const text = `${me ? `Find me on ScrollBite, I am @${me.username}. ` : 'See food near you and go tonight: '}${shareUrl('/')}`; try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); say('Copied. Paste it to a friend.') } } catch { /* closed */ } }
  if (guest && !cast.length) return <Screen title="Friends" tab="friends" testid="friends" hero={false}><GuestPanel title="Eat with people you know" text="See where your friends really ate, and send each other places for tonight." cut="dumplings" /></Screen>
  const alone = !guest && !fans.length && !mine.length && !cast.length && !got.length
  return (
    <Screen title="Friends" tab="friends" testid="friends" className="pb-12" human="Eat with your" word="Friends" food={{ id: 'dumplings' }} collapsed={!!f.term} right={<IconButton label="Invite a friend" onClick={invite}><Icon.Share size={22} /></IconButton>}
      field={guest ? undefined : <SearchField float value={f.q} onChange={f.setQ} label="Find someone by username" clearLabel="Clear" autoCapitalize="none" spellCheck={false} />}>
      {f.term ? <Found f={f} invite={invite} /> : !feed && !guest ? (load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="mt-8"><RowBones n={4} /></div>) : <>
        {shown.length > 0 && <section className="pt-8" data-testid="inbox"><h2 className="sr-only">Sent to you</h2><ul className="px-5 space-y-5">{shown.map(m => <Sent key={m.id} m={m} cover={pic(m)} lead={m.id === lead} />)}</ul>{got.length > 2 && !all && <Button variant="text" className="mx-5 mt-3" onClick={() => setAll(true)}>Show all {got.length}</Button>}</section>}
        {fans.length + dFans.length > 0 && <section className="mt-9" data-testid="follow-back"><H2>They follow you</H2><ul className="mt-2">{[...fans, ...dFans].map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {lately.length > 0 && <section className="mt-9" data-testid="lately"><H2>Where they went</H2><ul className="mt-2">{lately.map(c => <Went key={c.user_id + c.place_id + c.at} c={c} cover={cov[c.place_id]} />)}</ul></section>}
        {out.length > 0 && <section className="mt-9" data-testid="sent"><H2>You sent</H2><ul className="mt-2">{out.slice(0, 6).map(m => <Out key={m.id} m={m} cover={pic(m)} />)}</ul></section>}
        {friends.length + dFriends.length > 0 && <section className="mt-9" data-testid="friends-list"><H2>Your friends</H2><ul className="mt-2">{[...friends, ...dFriends].map(p => <PersonRow key={p.id} p={p} right={null} />)}</ul></section>}
        {pending.length > 0 && <section className="mt-9"><H2 sub="Friends once they follow you back">You follow</H2><ul className="mt-2">{pending.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {dSome.length > 0 && <section className="mt-9"><H2>More people</H2><ul className="mt-2">{dSome.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {alone && <Empty cut="pizza_whole" className="pt-12" title="Eat with people you know" text="Follow each other and you see where they ate, and send places back and forth." action={<Bite onClick={invite}>Invite a friend</Bite>} />}
        {guest && <section className="on-food bleed mt-10 pt-8 pb-10 -mb-12"><div className="px-5"><BigName as="h2" name="Now with people you know" max={48} lines={2} /><p className="mt-3 text-body font-semibold max-w-[300px]">See where your friends really ate, and send each other places for tonight.</p>{lead ? <Button variant="outline" size="xl" full className="mt-5" onClick={() => nav('/join')}>Join</Button> : <Bite className="mt-5" sub="Free, about a minute" aria-label="Join" onClick={() => nav('/join')}>Join</Bite>}<Button variant="text" className="mt-2" onClick={() => nav('/signin')}>I have an account</Button></div></section>}
        {!guest && !alone && <div className="px-5 mt-8"><Button variant="text" onClick={invite}>Invite a friend</Button></div>}
      </>}
    </Screen>)
}

export function Person({ username }) {
  const { uid, blocks, people, setSheet, back, isFriend, checkins, demo, feed, openPlace } = useApp(), src = from(username, db), made = isDemo(username) || src !== db
  const known = Object.values(people).find(p => p.username === username), [p, setP] = useState(known || null), [st, setSt] = useState('busy'), [clips, setClips] = useState(null)
  const get = async () => { setSt('busy'); try { const x = known || await src.getByUsername(username); setP(x); if (x) setClips(await src.getClips('user_id', x.id)); setSt(x ? 'ok' : 'none') } catch { setSt('error') } }
  useEffect(() => { get() }, [username]) // eslint-disable-line react-hooks/exhaustive-deps
  useBar(toneFor('icetea')[0])
  const cov = useMemo(() => ({ ...covers(demo.clips), ...covers(visible(feed, blocks)) }), [demo, feed, blocks])
  const been = !p ? [] : made ? demo.visits.filter(c => c.user_id === p.id) : isFriend(p.id) ? [...new Map(checkins.filter(c => c.user_id === p.id && byDbId(c.place_id)).map(c => [c.place_id, c])).values()].slice(0, 8) : [], more = p && p.id !== uid && !made
  return (
    <div className="min-h-full pb-12" data-testid="person" style={toneOfFood('icetea')}>
      <div className="on-food sticky top-0 z-20 pt-[env(safe-area-inset-top)]"><div className="h-14 px-4 flex items-center justify-between"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton>{more && <IconButton label={`More about ${p.name}`} onClick={() => setSheet({ type: 'person', person: p })}><Icon.More size={22} /></IconButton>}</div></div>
      {st === 'none' ? <Empty cut="pretzel" className="pt-12" title="Nobody by that name" action={<Bite onClick={back}>Go back</Bite>} /> : st === 'error' && !p ? <Failed text="This profile could not load." onRetry={get} /> : !p ? <div className="mt-6"><RowBones n={2} /></div> : <>
        <Hero name={p.name} sub={made ? 'Demo person. Not a real account.' : `@${p.username}`} height={118} end={<span className="block rounded-full ring-4 ring-bg"><Face p={p} size={96} /></span>} />
        <div><div className="px-5 pt-4 min-h-[60px] pr-[136px] flex flex-wrap items-center gap-2">{p.id === uid ? <Button size="md" variant="outline" onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Button> : !blocks[p.id] && <FollowBtn p={p} />}{made && <DemoTag onClick={() => setSheet({ type: 'demo' })} />}</div>
          {blocks[p.id] ? <p className="px-5 mt-8 human text-say2">You blocked {p.name}. You do not see each other here.</p> : <>
            {been.length > 0 && <section className="mt-8"><H2>Been to</H2><ul className="mt-5 pl-5 pr-2 flex gap-4 overflow-x-auto hide-scroll pb-1">{been.map(c => { const x = byDbId(c.place_id); return x && <li key={c.place_id} className="shrink-0 w-[132px]"><button type="button" onClick={() => openPlace(x)} className="block w-full text-left"><FoodTile place={x} cover={cov[x.id]} big className="w-full aspect-square rounded-lg" /><span className="block mt-2 text-ui font-bold line-clamp-2">{x.name}</span>{at(c) !== null && <span className="block text-cap font-semibold text-muted">{when({ at: Date.parse(c.created_at) || c.at })}</span>}</button></li> })}</ul></section>}
            <section className="mt-9">{st === 'error' ? <Failed text="Clips could not load." onRetry={get} /> : !clips ? <div className="px-5"><Bone className="h-40 w-full" /></div> : clips.length ? <><H2>Clips</H2><div className="mt-4"><ClipGrid clips={clips} /></div></> : <p className="px-5 human text-say2 text-soft">Nothing filmed yet.</p>}</section></>}</div>
      </>}
    </div>)
}
