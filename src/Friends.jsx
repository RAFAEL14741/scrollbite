// Friends.jsx — the Friends tab and /u/:username. One word for it: friends. Two people who added each other are friends, before that somebody asked.
// Order: plans that are open, what you were sent, who asked you, where friends went (days, never hours), your friends. The labelled demo people
// (demo.js) stand in until you have your first friend, and only ever at demo places.
import { useEffect, useMemo, useState } from 'react'
import { useApp } from './store'
import * as db from './db'
import { isDemo, from } from './demo'
import { byDbId, legOf } from './places'
import { visible, covers, coverUrl, dayOnly } from './feed'
import { ClipGrid, GuestPanel, GoPill } from './rows'
import { cleanName, decline, findFriend } from './db/friends'
import { getPlates, getTone } from './db/quiet'
import { openPlan } from './db/plans'
import { usePeople } from './people'
import { useInbox } from './inbox'
import { usePlans } from './chat/plans'
import { openChat } from './chat/open'
import { CHAT, FRIEND } from './practice/door'
import { Letters, tonesFor, paint, Dish } from './plan/parts'
import { first, list as names, timeOf, whenLine } from './plan/words'
import { Plates } from './quiet/parts'
import { foodOfTone, wear } from './quiet/state'
import { savedInvite } from './invite'
import { TONES } from './cuts'
import { Icon, IconButton, SearchField, Bite, Button, Screen, BigName, H2, Face, FoodTile, Food, DemoTag, Who, Failed, RowBones, Bone, Empty, OpenStatus, useBar, ago } from './ui'
import './friends.css'
import './chat.css'

/** Add friend / Asked / Accept / Friends: one button, whatever it is between you. */
export function FriendBtn({ p, size = 'md' }) {
  const { iFollow, followsMe, toggleFollow } = useApp(), mine = iFollow(p.id), theirs = followsMe(p.id), both = mine && theirs
  if (both) return <span className="shrink-0 inline-flex items-center gap-1.5 min-h-11 text-ui font-bold"><Icon.Check size={16} />Friends</span> // a fact, not a button. Stopping is at the foot of their page
  return <Button size={size} variant={mine ? 'outline' : 'primary'} className="shrink-0" aria-label={`${mine ? 'Asked' : theirs ? 'Accept' : 'Add friend'} ${p.name}`} onClick={() => toggleFollow(p)}>{mine ? 'Asked' : theirs ? 'Accept' : 'Add friend'}</Button>
}
export function PersonRow({ p, right, sub }) {
  const { nav } = useApp()
  return <li className="flex items-center gap-1 pr-5" data-testid="person-row"><button type="button" onClick={() => nav(`/u/${p.username}`)} className="row-press flex-1 min-w-0 min-h-[76px] pl-5 pr-2 py-2 flex items-center gap-4 text-left"><Face p={p} size={52} /><span className="min-w-0"><Who p={p} className="text-t4 font-bold" /><span className="block mt-0.5 text-cap font-semibold text-muted truncate">{sub || `@${p.username}`}</span></span></button>{right === undefined ? <FriendBtn p={p} /> : right}</li>
}
/** Days, never hours. */
const dayOf = x => (x.created_at ? dayOnly(Date.parse(x.created_at)) : ''), when = x => (isDemo(x) || !x.at ? '' : x.day ? dayOf(x) : ago(x.at) === 'now' ? 'just now' : /[mh]$/.test(ago(x.at)) ? `${ago(x.at)} ago` : dayOnly(x.at))

/** "Where are we eating?" in a list. */
export function PlanCard({ p }) {
  const { nav } = useApp(), w = p.options.find(o => o.place_id === p.winner), o = w || p.options[0], t = tonesFor(p.options)[p.options.indexOf(o)], said = p.votes.filter(v => v.answer === 'vote').map(v => v.name), open = p.state === 'open'
  return (
    <li><button type="button" className="pp-plan on-food" style={paint(t)} onClick={() => openPlan(p.token, nav)} data-testid="plan-card">
      <span className="human text-say3 block">{w ? 'It\u2019s settled' : p.yours ? (open ? 'You asked' : 'You pick') : open ? `${p.host} is asking` : `${p.host} picks`}</span>
      <BigName as="span" name={w ? w.place.name : p.options.length > 1 ? 'Where are we eating?' : o.place.name} width={210} max={32} lines={2} className="block" />
      <span className="mt-1.5 block text-cap font-bold">{whenLine(p.eat)}{open ? `. Vote by ${timeOf(p.closes)}` : ''}</span>
      {said.length > 0 && <span className="mt-2 flex items-center gap-2"><Letters names={said} size={26} max={5} /><span className="text-cap font-semibold truncate">{names(said, 3)}</span></span>}
      {open && !said.length && <span className="mt-2 block text-cap font-semibold">Nobody voted yet</span>}
      <span className="pp-art" aria-hidden><Dish o={o} px={128} /></span></button></li>)
}

/** A friend sent you a place: its food as big as the card, their face on it, and the answer everybody hopes for as the button. */
function Sent({ m, cover, lead }) {
  const { people, openPlace, answer, nav, spot, now, setSheet } = useApp(), who = people[m.from_id], p = byDbId(m.place_id); if (!who || !p) return null
  const leg = legOf(p, spot, now), mins = leg.real ? leg.mins : undefined, inn = m.answer === "I'm in"
  return (
    <li data-testid="send"><div className="pp-sent">
      <span className="relative block"><button type="button" onClick={() => openPlace(p)} aria-label={`Open ${p.name}`} className="block w-full"><span className="pp-pic"><FoodTile place={p} cover={cover} big className="absolute inset-0" /></span></button><button type="button" className="pp-from" aria-label={`Open ${who.name}`} onClick={() => nav(`/u/${who.username}`)}><Face p={who} size={52} /></button></span>
      <div className="px-4 pt-3 pb-3.5"><p className="pl-[62px] flex items-center gap-1.5 flex-wrap text-cap font-semibold text-muted min-h-[18px]"><span className="truncate">{who.name}</span>{isDemo(m) ? <DemoTag onClick={() => setSheet({ type: 'demo' })} /> : <span>{when(m)}</span>}</p>
        {m.note && <p className="human text-say2 mt-3 [overflow-wrap:anywhere]">{m.note.replace(/'/g, '\u2019')}</p>}
        <h3 className={m.note ? 'mt-0.5' : 'mt-3'}><button type="button" onClick={() => openPlace(p)} className="text-left min-h-11 flex items-center"><BigName as="span" name={p.name} width={300} max={40} lines={2} className="block" /></button></h3>
        <p className="text-cap"><OpenStatus place={p} /></p>
        <div className="mt-3">{inn ? (lead ? <Bite mins={mins} icon={<Icon.Go />} sub={leg.demo ? 'Practice, no walking' : leg.arrive || undefined} aria-label={`Go there: ${p.name}`} onClick={() => nav(`/go/${p.key}`)}>Go there</Bite> : <Button size="md" onClick={() => nav(`/go/${p.key}`)}>Go there</Button>)
          : m.answer ? null : lead ? <Bite mins={mins} icon={<Icon.Check />} aria-label={`I'm in: ${p.name}`} onClick={() => answer(m, "I'm in")}>I&#8217;m in</Bite> : <Button size="md" full aria-label={`I'm in: ${p.name}`} onClick={() => answer(m, "I'm in")}>I&#8217;m in</Button>}</div>
        {m.answer ? <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-5"><p className="text-ui font-bold min-h-11 flex items-center">You said: {m.answer.replace("'", '\u2019')}</p>{!inn && <Button variant="text" onClick={() => answer(m, "I'm in")}>I&#8217;m in after all</Button>}</div>
          : <div className="mt-1 flex justify-between"><Button variant="text" onClick={() => answer(m, 'Another night')}>Another night</Button><Button variant="text" onClick={() => answer(m, 'Been there')}>Been there</Button></div>}</div></div></li>)
}
/** What you sent, and what they said. */
function Out({ m, cover }) {
  const { people, openPlace } = useApp(), who = people[m.to_id], p = byDbId(m.place_id); if (!who || !p) return null
  return (
    <li data-testid="send"><button type="button" onClick={() => openPlace(p)} className="row-press w-full min-h-20 px-5 py-2 flex items-center gap-4 text-left"><Corner p={p} who={who} cover={cover} /><span className="flex-1 min-w-0"><span className="flex items-center gap-2 text-cap font-semibold text-muted"><span className="truncate">You sent {first(who.name)}{when(m) ? `, ${when(m)}` : ''}</span>{isDemo(m) && <DemoTag />}</span><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span></span><span className={`shrink-0 max-w-[36%] text-ui ${m.answer ? 'font-bold' : 'font-medium text-muted'}`}>{m.answer ? m.answer.replace("'", '\u2019') : 'No answer yet'}</span></button></li>)
}
const Corner = ({ p, who, cover }) => <span className="relative shrink-0 mr-1"><FoodTile place={p} cover={cover} size={64} /><span className="absolute -right-2 -bottom-1.5 rounded-full ring-[3px] ring-bg"><Face p={who} size={30} /></span></span>
function Went({ c, cover }) {
  const { people, openPlace } = useApp(), p = byDbId(c.place_id), w = people[c.user_id]; if (!p || !w) return null
  return <li className="flex items-center gap-1 pr-5"><button type="button" onClick={() => openPlace(p)} className="row-press flex-1 min-w-0 min-h-20 pl-5 py-2 flex items-center gap-4 text-left"><Corner p={p} who={w} cover={cover} /><span className="min-w-0"><span className="flex items-center gap-2 text-cap font-semibold text-muted"><span className="truncate">{w.name}</span>{isDemo(p) && <DemoTag />}</span><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{p.name}</span></span></button><GoPill place={p} /></li>
}

/** Somebody by their exact username. Members cannot be browsed: that is a promise, so half a name finds nobody and the page says so. */
export function useFind() {
  const { uid, people } = useApp(), [q, setQ] = useState(''), [st, setSt] = useState({ s: '', p: null }), term = cleanName(q), [n, setN] = useState(0)
  useEffect(() => {
    if (!term) { setSt({ s: '', p: null }); return undefined } const have = Object.values(people).find(p => p.username === term && !isDemo(p)); if (have) { setSt({ s: 'ok', p: have }); return undefined } if (term.length < 3) { setSt({ s: 'short', p: null }); return undefined }
    let on = true; setSt({ s: 'wait', p: null }); const t = setTimeout(() => { setSt({ s: 'busy', p: null }); findFriend(term).then(p => on && setSt({ s: 'ok', p }), e => on && setSt({ s: e.code === 'slow' ? 'slow' : 'error', p: null })) }, 700); return () => { on = false; clearTimeout(t) }
  }, [term, n]) // eslint-disable-line react-hooks/exhaustive-deps
  return { q, setQ, term, ...st, me: st.p?.id === uid, retry: () => setN(x => x + 1) }
}
export function Found({ f, invite }) {
  return (
    <div data-testid="find-people" className="pt-2 min-h-[120px]">
      {f.s === 'error' && <Failed text="Search did not work." onRetry={f.retry} />}{(f.s === 'busy' || f.s === 'wait') && <RowBones n={1} />}
      {f.s === 'slow' && <p className="px-5 pt-3 text-body">That was a lot of names. Try again in an hour, or send your link.</p>}
      {f.s === 'short' && <p className="px-5 pt-3 text-body text-soft">Type the whole username.</p>}
      {f.s === 'ok' && (f.me ? <p className="px-5 pt-3 human text-say2">That is you.</p> : f.p ? <ul><PersonRow p={f.p} /></ul> : <div className="px-5 pt-3"><p className="human text-say2">Nobody is called @{f.term}.</p><p className="mt-1 text-ui text-soft">It has to be the whole username.</p>{invite && <Button variant="text" className="mt-1" onClick={invite}>Send them your link</Button>}</div>)}
    </div>)
}
/** How many things on Friends are waiting for you (the dot on the tab). */
export { waiting } from './waiting'

export default function Friends({ active = true }) {
  const app = useApp(), { guest, uid, feed, blocks, sends, checkins, demo, demoFriends, demoSends, demoPlaces, isFriend, iFollow, followsMe, load, refresh, nav, setSheet, flags, patch, oops } = app, [all, setAll] = useState(false), f = useFind(), { friends, asked, asking, state, again } = usePeople(), box = useInbox(uid, flags.chat), plans = usePlans(active && !!uid, 20000)
  const cov = useMemo(() => ({ ...covers(demo.clips), ...covers(visible(feed, blocks)) }), [feed, blocks, demo]), left = id => demoPlaces.some(p => p.id === id)
  const pic = m => { const c = m.clip_id && (isDemo(m.clip_id) ? demo.clips : feed || []).find(x => x.id === m.clip_id); return (c && coverUrl(c)) || cov[m.place_id] }
  const cast = demoFriends ? Object.values(demo.people).filter(p => p.been.some(left)) : [], dAsking = cast.filter(p => followsMe(p.id) && !iFollow(p.id)), dFriends = cast.filter(p => isFriend(p.id)), dSome = cast.filter(p => !followsMe(p.id))
  const mail = [...sends.filter(s => !blocks[s.from_id] && !blocks[s.to_id]).sort((a, b) => ((b.to_id === uid && !b.answer) - (a.to_id === uid && !a.answer)) || b.at - a.at), ...demoSends.filter(s => left(s.place_id))].filter(s => byDbId(s.place_id))
  const old = Date.now() - 14 * 864e5, got = mail.filter(s => s.to_id === uid && s.from_id !== uid && (isDemo(s) || !s.answer || s.at > old)), out = mail.filter(s => s.from_id === uid && s.to_id !== uid && (isDemo(s) || s.at > old)), shown = all ? got : got.slice(0, 2), lead = (shown.find(s => !s.answer) || shown.find(s => s.answer === "I'm in"))?.id
  const went = [...checkins.filter(c => c.user_id !== uid && isFriend(c.user_id) && !blocks[c.user_id]), ...(demoFriends ? demo.visits.filter(c => isFriend(c.user_id) && left(c.place_id)) : [])].filter(c => byDbId(c.place_id)).slice(0, 14), days = [...new Map(went.map(c => [isDemo(c.place_id) ? '' : dayOf(c), []]))]; went.forEach(c => days.find(d => d[0] === (isDemo(c.place_id) ? '' : dayOf(c)))[1].push(c))
  const open = (plans || []).filter(p => p.state !== 'over' && (p.yours || p.state !== 'none_worked')), add = () => setSheet({ type: 'share', what: 'add' }), ask = () => setSheet({ type: 'share', what: 'ask', places: [] })
  const no = async p => { patch('follows', l => l.filter(x => !(x.follower === p.id && x.followee === uid))); try { await decline(uid, p.id) } catch (e) { oops(e, 'That did not go through.'); refresh(true) } }
  if (guest && !cast.length) return <Screen title="Friends" tab="friends" testid="friends" hero={false}><GuestPanel title="Eat with people you know" text="See where your friends really ate, and send each other places for tonight." cut="dumplings" /></Screen>
  const alone = !guest && state === 'ok' && !friends.length && !asked.length && !asking.length && !cast.length && !got.length && !open.length
  return (
    <Screen title="Friends" tab="friends" testid="friends" className="pb-12" human="Eat with your" word="Friends" food={{ id: 'dumplings' }} collapsed={!!f.term}
      right={guest ? null : <>{flags.chat && <span className="relative"><IconButton label={box.n ? `Chats, ${box.n} new` : 'Chats'} onClick={() => nav('/chat')}><Icon.Chat size={24} /></IconButton>{box.n > 0 && <span className="ch-n ch-count" aria-hidden>{box.n > 98 ? '99' : box.n}</span>}</span>}<IconButton label="Add a friend" onClick={add}><Icon.Plus size={24} /></IconButton></>}
      field={guest ? undefined : <SearchField float value={f.q} onChange={f.setQ} label="Find someone by username" clearLabel="Clear" autoCapitalize="none" spellCheck={false} />}>
      {f.term ? <Found f={f} invite={add} /> : !feed && !guest ? (load.state === 'error' ? <Failed text={load.msg} onRetry={() => refresh()} /> : <div className="mt-8"><RowBones n={4} /></div>) : <>
        {open.length > 0 && <ul className="px-5 pt-7 space-y-3" data-testid="plans">{open.slice(0, 4).map(p => <PlanCard key={p.token} p={p} />)}</ul>}
        {shown.length > 0 && <section className="pt-7" data-testid="inbox"><h2 className="sr-only">Sent to you</h2><ul className="px-5 space-y-5 max-w-[520px]">{shown.map(m => <Sent key={m.id} m={m} cover={pic(m)} lead={m.id === lead} />)}</ul>{got.length > 2 && !all && <Button variant="text" className="mx-5 mt-3" onClick={() => setAll(true)}>Show all {got.length}</Button>}</section>}
        {asking.length + dAsking.length > 0 && <section className="mt-9" data-testid="asking"><H2>They asked you</H2><ul className="mt-2">{[...asking, ...dAsking].map(p => <PersonRow key={p.id} p={p} right={<><FriendBtn p={p} />{!isDemo(p) && <IconButton variant="plain" label={`No thanks, ${p.name}`} className="-mr-3" onClick={() => no(p)}><Icon.Close size={18} /></IconButton>}</>} />)}</ul></section>}
        {!guest && !alone && !open.length && friends.length > 0 && <AskBlock ask={ask} quiet={!!lead} />}
        {went.length > 0 && <section className="mt-9" data-testid="lately"><H2>Where they went</H2>{days.map(([d, l]) => <div key={d}>{d && <h3 className="px-5 mt-4 human text-say3 text-soft">{d.charAt(0).toUpperCase() + d.slice(1)}</h3>}<ul className={d ? '' : 'mt-2'}>{l.map(c => <Went key={c.user_id + c.place_id + c.at} c={c} cover={cov[c.place_id]} />)}</ul></div>)}</section>}
        {out.length > 0 && <section className="mt-9" data-testid="sent"><H2>You sent</H2><ul className="mt-2">{out.slice(0, 6).map(m => <Out key={m.id} m={m} cover={pic(m)} />)}</ul></section>}
        {state === 'busy' && <div className="mt-9"><RowBones n={3} /></div>}{state === 'error' && <Failed className="mt-6" text="Your friends could not load." onRetry={again} />}
        {friends.length + dFriends.length > 0 && <section className="mt-9" data-testid="friends-list"><H2>Your friends</H2><ul className="mt-2">{[...friends, ...dFriends].map(p => <PersonRow key={p.id} p={p} right={flags.chat && !isDemo(p) ? <IconButton square size={48} label={`Write to ${p.name}`} onClick={() => openChat(app, p)}><Icon.Chat size={22} /></IconButton> : p.id === FRIEND.id ? <IconButton square size={48} label={`Practice chat with ${p.name}`} onClick={() => nav(`/chat/${CHAT}`)}><Icon.Chat size={22} /></IconButton> : null} />)}</ul></section>}
        {asked.length > 0 && <section className="mt-9" data-testid="asked"><H2 sub="Friends once they say yes">You asked</H2><ul className="mt-2">{asked.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {dSome.length > 0 && <section className="mt-9"><H2>More people</H2><ul className="mt-2">{dSome.map(p => <PersonRow key={p.id} p={p} />)}</ul></section>}
        {alone && <><AskBlock ask={ask} big /><div className="px-5 mt-7"><p className="human text-say2">Nobody in here yet. Bring one person.</p><p className="mt-1.5 text-ui text-soft max-w-[320px]">You see where they really ate, and they see where you did. Days, never hours.</p><Button variant="outline" full className="mt-4" icon={<Icon.Plus size={20} />} onClick={add}>Add a friend</Button></div></>}
        {guest && <section className="on-food bleed mt-10 pt-8 pb-10 -mb-12"><div className="px-5"><BigName as="h2" name="Now with people you know" max={48} lines={2} /><p className="mt-3 text-body font-semibold max-w-[300px]">See where your friends really ate, and send each other places for tonight.</p>{lead ? <Button variant="outline" size="xl" full className="mt-5" onClick={() => nav('/join')}>Join</Button> : <Bite className="mt-5" sub="Free, about a minute" aria-label="Join" onClick={() => nav('/join')}>Join</Bite>}<Button variant="text" className="mt-2" onClick={() => nav('/signin')}>I have an account</Button></div></section>}
        {!guest && !alone && !friends.length && state === 'ok' && <div className="px-5 mt-8"><Button variant="outline" full icon={<Icon.Plus size={20} />} onClick={add}>Add a friend</Button></div>}
      </>}
    </Screen>)
}
/** The group chat question. It works with nobody in here at all: that is why it is the first thing somebody alone sees. */
const AskBlock = ({ ask, big, quiet }) => (
  <section className={`pp-block on-food ${big ? 'mt-11' : 'mt-10'}`} style={wear('red')} data-testid="ask-block"><span className="pp-art" aria-hidden><Food id="pizza_whole" px={176} shadow rotate={-14} /></span>
    <p className="human text-say relative">60 messages, no dinner?</p><h2 className="display relative mt-1" style={{ fontSize: big ? 52 : 46, lineHeight: 1.02 }}>Where are<br />we eating?</h2><p className="relative mt-2 text-ui font-semibold max-w-[240px]">Pick a few places. They vote from your group chat, no account.</p>
    {quiet ? <Button variant="outline" size="xl" full className="mt-4 relative" onClick={ask}>Ask friends</Button> : <Bite className="mt-4 relative" onClick={ask}>Ask friends</Bite>}</section>)

export function Person({ username }) {
  const app = useApp(), { uid, blocks, people, setSheet, back, isFriend, checkins, demo, feed, openPlace, flags, guest, need, mine, toggleFollow } = app, src = from(username, db), made = isDemo(username) || src !== db
  const known = Object.values(people).find(p => p.username === username), [p, setP] = useState(known || null), [st, setSt] = useState('busy'), [clips, setClips] = useState(null), [look, setLook] = useState({}) // look = { tone, plates }
  const get = async () => { if (guest && !made) return; setSt('busy'); try { const x = known || await src.getByUsername(username); setP(x); if (x) { if (!made) Promise.all([getTone(x.id).catch(() => null), getPlates(x.id).catch(() => [])]).then(([tone, plates]) => { plates.forEach(i => app.learnPlace(i).catch(() => {})); setLook({ tone, plates }) }); setClips(await src.getClips('user_id', x.id)) } setSt(x ? 'ok' : 'none') } catch { setSt('error') } }
  useEffect(() => { get() }, [username, guest]) // eslint-disable-line react-hooks/exhaustive-deps
  const tone = TONES[look.tone] ? look.tone : 'butter'; useBar(TONES[tone][0])
  const cov = useMemo(() => ({ ...covers(demo.clips), ...covers(visible(feed, blocks)) }), [demo, feed, blocks]), covAll = useMemo(() => ({ ...covers(clips || []), ...cov }), [clips, cov])
  const been = !p ? [] : made ? demo.visits.filter(c => c.user_id === p.id) : isFriend(p.id) ? [...new Map(checkins.filter(c => c.user_id === p.id && byDbId(c.place_id)).map(c => [c.place_id, c])).values()].slice(0, 8) : [], self = p?.id === uid, more = p && !self && !made, off = p && blocks[p.id], friend = p && isFriend(p.id)
  // Their four: what they chose; else, for friends, the last places they were at.
  const four = [...(look.plates || []).map(byDbId).filter(Boolean), ...(look.plates?.length ? [] : been.map(c => byDbId(c.place_id)))].filter(Boolean).slice(0, 4), both = friend && !made ? [...new Set(mine.map(c => c.place_id))].filter(id => been.some(c => c.place_id === id)).map(byDbId).filter(Boolean).slice(0, 3) : []
  if (guest && !made) return <Invited username={username} need={need} back={back} />
  return (
    <div className="min-h-full pb-12 overflow-x-clip" data-testid="person" style={wear(tone)}>
      <div className="on-food sticky top-0 z-20 pt-[env(safe-area-inset-top)]"><div className="h-14 px-4 flex items-center justify-between"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton>{more && <IconButton label={`More about ${p.name}`} onClick={() => setSheet({ type: 'person', person: p })}><Icon.More size={22} /></IconButton>}</div></div>
      {st === 'none' ? <Empty cut="pretzel" className="pt-12" title="Nobody by that name" action={<Bite onClick={back}>Go back</Bite>} /> : st === 'error' && !p ? <Failed text="This profile could not load." onRetry={get} /> : !p ? <div className="mt-6"><RowBones n={2} /></div> : <>
        <header className="on-food relative px-5 pt-1 overflow-x-clip" style={{ paddingBottom: four.length && !off ? 62 : 22 }}>
          <span aria-hidden className="absolute -right-12  top-2">{!p.photo_path && <Food id={foodOfTone(tone)} px={150} eager shadow rotate={8} />}</span>{p.photo_path && <span className="absolute right-5 top-1 rounded-full ring-4 ring-white"><Face p={p} size={104} /></span>}
          <BigName name={p.name} pad={160} max={76} lines={2} /><p className="mt-1 text-ui font-bold">{made ? 'Demo person. Not a real account.' : `@${p.username}`}</p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2 relative">{self ? <Button size="md" variant="outline" onClick={() => setSheet({ type: 'editprofile' })}>Edit profile</Button> : !off && <><FriendBtn p={p} />{friend && !made && flags.chat && <Button size="md" className="ml-2" icon={<Icon.Chat size={18} />} onClick={() => openChat(app, p)}>Write</Button>}</>}{made && <DemoTag onClick={() => setSheet({ type: 'demo' })} />}</div>
        </header>
        <div>
          {off ? <p className="px-5 mt-8 human text-say2">You blocked {p.name}. You do not see each other here.</p> : <>
            {four.length > 0 && <Plates className="pp-four px-5 -mt-11 relative z-10" list={four} covers={covAll} onOpen={(x, el) => openPlace(x, covAll[x.id] ? el : null)} />}
            <div style={wear('orange')}>
            {both.length > 0 && <p className="px-5 mt-7 human text-say2">You were both at {names(both.map(x => x.name))}.</p>}
            {been.length > 0 && <section className="mt-8"><H2>Been to</H2><ul className="mt-2">{been.map(c => { const x = byDbId(c.place_id); return x && <li key={c.place_id} className="flex items-center gap-1 pr-5"><button type="button" onClick={() => openPlace(x)} className="row-press flex-1 min-w-0 min-h-20 pl-5 py-2 flex items-center gap-4 text-left"><FoodTile place={x} cover={covAll[x.id]} size={64} /><span className="min-w-0"><span className="block text-t4 font-bold line-clamp-2 [overflow-wrap:anywhere]">{x.name}</span>{!made && <span className="block mt-0.5 text-cap font-semibold text-muted">{dayOf(c)}</span>}</span></button><GoPill place={x} /></li> })}</ul></section>}
            <section className="mt-9">{st === 'error' ? <Failed text="Clips could not load." onRetry={get} /> : !clips ? <div className="px-5"><Bone className="h-40 w-full" /></div> : clips.length ? <><H2>Clips</H2><div className="mt-4"><ClipGrid clips={clips} /></div></> : <p className="px-5 human text-say2 text-soft">{friend || self || made ? 'Nothing filmed yet.' : `Friends see where ${first(p.name)} eats.`}</p>}</section>
            {friend && !self && <div className="px-5 mt-10"><Button variant="text" onClick={() => setSheet({ type: 'sure', title: 'Not friends any more?', text: `${p.name} will not see where you went, and you cannot send each other places. They are not told.`, yes: 'Remove friend', no: 'Keep', danger: true, onYes: () => toggleFollow(p) })}>Remove friend</Button></div>}</div></>}</div>
      </>}
    </div>)
}
/** Somebody's personal link, opened without an account. Only the username is in the link, so that is all we say. */
function Invited({ username, need, back }) {
  useBar('#FF8A73'); const { nav } = useApp(), go = () => need(`be friends with @${username}`, 'nav', `/u/${username}`)
  return (
    <div className="on-food min-h-full flex flex-col overflow-x-clip" style={wear('salmon')} data-testid="invited"><div className="px-4 pt-[env(safe-area-inset-top)] h-14 flex items-center"><IconButton label="Back" onClick={back} data-fx="back"><Icon.Back size={24} /></IconButton></div>
      <div className="px-5 pt-2 w-full max-w-[480px] mx-auto"><p className="human text-say [overflow-wrap:anywhere]">@{username} wants to</p><BigName name="Eat with you" max={96} lines={2} /><p className="mt-3 text-body font-semibold max-w-[300px]">See where they really ate, and pick a place together tonight.</p></div>
      <div aria-hidden className="flex-1 min-h-[250px] relative"><Food id="dumplings" px={280} eager shadow className="absolute -right-[56px] bottom-2" /></div>
      <div className="px-5 pb-[max(14px,env(safe-area-inset-bottom))] w-full max-w-[480px] mx-auto"><Bite sub={savedInvite() ? 'Free, about a minute' : undefined} aria-label="Join" onClick={go}>Join</Bite><div className="flex justify-between"><Button variant="text" onClick={() => nav('/signin')}>I have an account</Button><Button variant="text" onClick={() => nav('/')}>Look around</Button></div></div></div>)
}
