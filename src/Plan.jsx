// Plan.jsx — "Where are we eating?" (/t#secret). The page a link in a group chat opens: no account, no tab bar, one thing to do.
//   ask       one place: I'm in, or I can't. More places: tap every one you would eat at, send it, then your first name.
//   waiting   who would go where, live (asked again every 4 s while you look), and when we know.
//   settled   the moment: the winner takes the whole screen. Then: go there.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useApp } from './store'
import { hashKey } from './router'
import { legOf } from './places'
import { saveInvite } from './invite'
import { countIt } from './db/truth'
import { ems, useFrame } from './fit'
import { buzz, impact, reduced, success, tick } from './fx'
import { run, shake, EASE } from './motion'
import { rise } from './Burger'
import * as db from './db/plans'
import { Band, Giant, Letters, openThen, paint, tonesFor, useAgain, useFlip } from './plan/parts'
import { DemoTag } from './ui'
import { isPractice, onPractice } from './practice/door'
import { byVotes, calendar, friendText, list, timeOf, whenIn, whenLine, whoIn } from './plan/words'
import { Bite, Bone, Button, Failed, Food, Icon, IconButton, Logo, useBar } from './ui'
import './quiet.css'
import './pick.css'
import './plan.css' // this page loads alone (App.jsx): every style file it borrows from is named here

const NO = { name: 'Letters only, like a first name.', slow: 'That was a lot of changes. Wait a minute and try again.', full: 'Twelve people voted already, that is the most. Tell them in your chat.', server: 'That did not go through. Try again.', off: 'Plans are not working right now. Try again later.' }
const first = n => String(n || '').trim().split(/\s+/)[0].replace(/[^\p{L}' \u2019-]/gu, '').slice(0, 20).replace(/^./u, c => c.toUpperCase())

/** The top row: back when you came from the app, our name when the link is the first thing you ever saw of us. */
function Top({ p, menu, light, made = isPractice(p?.id) }) {
  const { back, guest, nav, flags, setSheet } = useApp()
  return (
    <div className="pl-top">{guest && !made ? <button type="button" className="pl-mark" onClick={() => nav('/')} aria-label="ScrollBite, see food near you"><Logo size={30} className="text-current" /><span className="display">ScrollBite</span></button> : <IconButton label="Back" onClick={back} variant={light ? 'light' : 'plain'} data-fx="back" className={light ? '' : '-ml-2.5'}><Icon.Back size={24} /></IconButton>}
      {made && <DemoTag onClick={() => setSheet({ type: 'demo' })} />}
      <span className="flex gap-2">{p?.chat && (flags.chat || made) && <IconButton label="Talk about it" variant={light ? 'light' : 'plain'} onClick={() => nav(`/chat/${p.chat}`)}><Icon.Chat size={23} /></IconButton>}{menu && <IconButton label="More about this plan" variant={light ? 'light' : 'plain'} onClick={menu}><Icon.More size={22} /></IconButton>}</span></div>)
}
/** One spoken line, one giant word, and food: for a link that has nothing (left) to ask. */
function Shut({ human, word, text, food = 'pretzel', act, children }) {
  const { nav, guest } = useApp(), f = Math.min(useFrame(), 480), lines = word.split('\n'); useBar('#FFB81C')
  return (
    <div className="pl-page on-food" data-testid="plan-shut"><Top light /><div className="pl-col flex-1 flex flex-col"><p className="human text-say">{human}</p><h1 tabIndex={-1} className="display whitespace-pre" style={{ fontSize: Math.floor(Math.min(92, (f - 40) / Math.max(...lines.map(ems)))), lineHeight: 1.02 }}>{word}</h1>{text && <p className="mt-3 text-body font-semibold max-w-[300px]">{text}</p>}
      <div aria-hidden className="flex-1 min-h-[200px] grid place-items-center justify-end -mr-14"><Food id={food} px={300} shadow eager rotate={8} /></div>
      <div className="pb-2">{act || <Bite onClick={() => nav('/pick')} icon={<Icon.Arrow />}>See what&#8217;s open</Bite>}{children}{guest && !act && <Button variant="text" className="mt-1" onClick={() => nav('/')}>Look around first</Button>}</div></div></div>)
}

/** Names with you as "You", first. */
const named = (p, votes) => { const m = p.mine; let me = false; const l = votes.map(v => (!me && m && v.name === m.name && v.answer === m.answer && v.picks.length === m.picks.length ? ((me = true), 'You') : v.name)); return me ? ['You', ...l.filter(n => n !== 'You')] : l }

/** Your name, once. It is the last thing we ask, and only when this phone does not know it. */
function NameIt({ onDone, busy, err, label = 'Send my vote' }) {
  const [n, setN] = useState(db.myName), [bad, setBad] = useState(''), el = useRef(null), box = useRef(null), say = bad || err
  useLayoutEffect(() => { rise(box.current, { y: 26, ms: 260 }) }, [])
  useEffect(() => { el.current?.focus({ preventScroll: true }) }, [])
  const go = () => { const v = first(n) || ''; if (!v) { setBad('Your first name, so they know who said it.'); shake(el.current); impact(); el.current?.focus(); return } onDone(v) }
  return (
    <form ref={box} noValidate onSubmit={e => { e.preventDefault(); go() }}>
      <label className="block"><span className="human text-say2 block mb-2">What do they call you?</span><input ref={el} id="pl-name" value={n} onChange={e => { setN(e.target.value); setBad('') }} maxLength={20} placeholder="First name" autoComplete="given-name" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="send" aria-invalid={!!say || undefined} className="field w-full px-4 outline-none" /></label>
      {say && <p role="alert" className="mt-2 text-ui font-semibold">{say}</p>}
      <Bite type="submit" className="mt-3" busy={busy} icon={<Icon.Check />}>{label}</Bite>
    </form>)
}

export default function Plan() {
  const app = useApp(), { uid, me, say, setSheet, touch } = app, W = Math.min(useFrame(), 480)
  const [token] = useState(() => db.planToken(hashKey())), made = isPractice(token), [p, setP] = useState(null), [bad, setBad] = useState(''), [picks, setPicks] = useState([]), [edit, setEdit] = useState(false), [step, setStep] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [ghost, setGhost] = useState(null), [late, setLate] = useState(() => !!db.waitingVote(token))
  const box = useRef(null), root = useRef(null), cur = useRef(null), from = useRef(null), run_ = useRef(0), top = app.route.path === '/t'; cur.current = p
  useEffect(() => { if (!made) countIt('plan_open'); document.title = 'Where are we eating?'; return () => db.closePlan(token) }, [token])
  useEffect(() => { if (app.route.path !== '/t') db.closePlan(token) }, [app.route.path]) // eslint-disable-line react-hooks/exhaustive-deps -- another page over this one: the secret is not in its address
  // Everything the server says comes in here. When it settles while you look, we keep the old page for half a second and grow the winner out of it.
  const take = r => {
    if (!r?.options) { if (r?.reason === 'gone' || r?.reason === 'signin') setBad('gone'); else if (!cur.current) setBad(r?.reason || 'server'); return r }
    setBad(''); const was = cur.current
    if (was && was.state === 'open' && r.state === 'settled') {
      const b = root.current?.querySelector(`[data-k="${r.winner}"]`), d = b?.querySelector('.pl-dish')?.getBoundingClientRect(), h = root.current?.getBoundingClientRect(), q = b?.getBoundingClientRect()
      from.current = q && h ? { dish: d, top: q.top - h.top, bottom: h.bottom - q.bottom, k: r.winner } : null; success(); if (from.current && !reduced()) { setGhost(was); setTimeout(() => setGhost(null), 620) }
    }
    touch(); setP(r); return r
  }
  const get = async () => {
    if (!token) return; const n = ++run_.current, held = db.waitingVote(token); let r = held ? await db.planVote(token, held, true) : await db.planSee(token); const waits = !!db.waitingVote(token); setLate(waits)
    if (held && r.ok === false && r.reason !== 'gone') {
      if (!waits) say(r.reason === 'closed' ? 'The vote had just closed.' : NO[r.reason] || NO.server) // it did not count: say so, and show the plan without it
      if (!r.options && r.reason !== 'network' && (!waits || !cur.current)) r = await db.planSee(token)
    }
    if (n === run_.current) take(r)
  }
  useEffect(() => { if (!token) setBad('gone'); else if (top) get() }, [token, uid, top]) // eslint-disable-line react-hooks/exhaustive-deps
  // The link opens a file of its own first (public/t/index.html) that already shows the question: it goes when we have something to show.
  useEffect(() => { if (p || bad) requestAnimationFrame(() => document.getElementById('t-first')?.remove()) }, [!p, bad])
  const live = p && !['off', 'over'].includes(p.state)
  useAgain(get, !token || (!top && !late) || made || bad === 'gone' ? 0 : !p ? 4000 : live ? (p.state === 'settled' ? 15000 : 4000) : 0)
  useEffect(() => (made ? onPractice(() => get()) : undefined), [token]) // eslint-disable-line react-hooks/exhaustive-deps -- practice: the phone says when a vote came in
  // The minute it closes everybody sees it, not four seconds later.
  useEffect(() => { if (p?.state !== 'open') return undefined; const ms = p.closes - Date.now() - p.skew + 250; if (ms > 9e5 || ms < 0) return undefined; const t = setTimeout(get, ms); return () => clearTimeout(t) }, [p?.state, p?.closes]) // eslint-disable-line react-hooks/exhaustive-deps
  // Joined after voting: the vote moves to the account, so the plan is under Friends and in its chat.
  const moved = useRef(false)
  useEffect(() => { if (!uid || !p?.mine || moved.current || p.state !== 'open') return; moved.current = true; if (!p.chat && !p.yours) db.planVote(token, p.mine).then(take) }, [uid, !!p?.mine]) // eslint-disable-line react-hooks/exhaustive-deps

  const tones = useMemo(() => (p ? tonesFor(p.options) : []), [p?.options.map(o => o.place_id).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (p) setPicks(l => (l.every(x => p.options.some(o => o.place_id === x)) ? l : l.filter(x => p.options.some(o => o.place_id === x)))) }, [tones]) // eslint-disable-line react-hooks/exhaustive-deps -- other places under the same link: what you tapped before is gone, the server would refuse it
  useEffect(() => { if (p && !p.mine) setEdit(false) }, [!p, !p?.mine]) // eslint-disable-line react-hooks/exhaustive-deps -- the votes started over while you were changing yours
  const vote = async (answer, ids, name) => {
    const n = first(name || p.mine?.name || (me && me.name) || db.myName() || (made ? 'You' : '')); if (!n) { flushSync(() => { setErr(''); setStep({ answer, ids }) }); document.getElementById('pl-name')?.focus({ preventScroll: true }); return }
    if (busy) return; buzz(8); setBusy(true); setErr(''); const before = p, mine = { name: n, picks: ids, answer }, v = n; run_.current++
    // It shows at once. The server has the last word.
    if (name || p.mine || me) setP({ ...p, mine, votes: [...p.votes.filter(x => !(p.mine && x.name === p.mine.name && x.answer === p.mine.answer)), mine] })
    setStep(null); setEdit(false); if (!made) db.setMyName(v)
    const r = await db.planVote(token, mine); setBusy(false); setLate(!!db.waitingVote(token))
    if (r.reason === 'network') return
    if (r.ok === false) { if (r.reason === 'closed' && r.options) { take(r); if (answer !== 'out') say('The vote had just closed.') } else { setP(before); if (r.reason === 'name') { setErr(NO.name); setStep({ answer, ids }) } else if (r.reason === 'gone') setBad('gone'); else say(NO[r.reason] || NO.server) } return }
    take(r)
  }
  if (bad === 'gone') return <Shut human="Hm, nothing here." word={'This plan\nis gone'} text="The link is old or a piece of it got lost. Ask for a new one, or find your own place." />
  if (!p) return bad ? <div className="pl-page pt-24"><Top /><Failed text={bad === 'network' ? 'No signal. We keep trying.' : 'This plan could not load.'} onRetry={get} /></div> : <Bones />
  const one = p.options.length === 1, host = p.host, who = p.yours ? 'You' : host
  if (p.state === 'off') return <Shut human={p.yours ? 'You called it off.' : `${host} called it off.`} word={'Not this\ntime'} food="donuts" />
  if (p.state === 'over') { const w = p.options.find(o => o.place_id === p.winner); return <Shut human={w ? `It was ${w.place.name}.` : 'It is over.'} word={'Until\nnext time'} food="pizza_whole" /> }

  const askNow = async () => { if (made) { say('Practice. Your demo friends have it already.'); return } const url = db.planUrl(token), text = friendText({ names: p.options.map(o => o.place.name), at: p.eat }); try { if (navigator.share) await navigator.share({ text: `${text} ${url}` }); else { await navigator.clipboard.writeText(`${text} ${url}`); say('Copied. Paste it in your group chat.') } } catch { /* closed */ } }
  const pick = async id => { const r = await db.planPick(token, p.id, id); if (r.ok === false) say('That did not go through. Try again.'); else take(r) }
  const did = async r => { if (r.ok === false) say('That did not go through. Try again.'); else await get() }
  const menu = p.yours ? () => setSheet({ type: 'share', what: 'plan', plan: p, take, askNow, pick, off: async () => did(await db.planOff(p.id)), drop: async n => did(await db.planDrop(p.id, n)) }) : null
  const said = p.votes.filter(v => v.answer === 'vote'), out = p.votes.filter(v => v.answer === 'out'), none = p.votes.filter(v => v.answer === 'none')
  const settled = p.state === 'settled', win = settled && p.options.find(o => o.place_id === p.winner)
  // Who eats: everybody who said yes, and whoever asked, unless they cannot come themselves. You first.
  const going = (() => { const l = named(p, said), rest = l.filter(n => n !== 'You' && n !== host), you = l[0] === 'You' || (p.yours && p.mine?.answer !== 'out'), asker = !p.yours && p.mine?.name !== host && !out.some(v => v.name === host); return [...(you ? ['You'] : []), ...(asker ? [host] : []), ...rest] })()
  const props = { p, tones, W, box, picks, setPicks, edit, setEdit, step, setStep, vote, busy, err, late, menu, who, said, out, none, askNow, pick, host, anew: () => setSheet({ type: 'share', what: 'ask', again: p, take, places: [] }) }
  if (settled && win) return <div ref={root} className="pl-stage">{ghost && <div className="pl-page" inert aria-hidden><Vote {...props} p={ghost} frozen={p.winner} /></div>}<Big key="big" {...props} o={win} tone={tones[p.options.indexOf(win)]} going={going} from={from.current} settled /></div>
  if (one && p.state === 'open') return <div ref={root} className="pl-stage"><Big key="big" {...props} o={p.options[0]} tone={tones[0]} going={going} /></div>
  return <div ref={root} className="pl-page" data-testid="plan"><Vote {...props} /></div>

}
const Bones = () => <div className="pl-page" data-testid="plan-bones"><div className="pl-top"><span className="pl-mark"><Logo size={30} className="text-current" /><span className="display">ScrollBite</span></span></div><div className="pl-col"><Bone className="h-7 w-40 mt-1" /><Bone className="h-[150px] w-[88%] mt-3" /></div><div className="mt-6 flex-1 grid gap-[3px]">{[0, 1, 2].map(i => <span key={i} className="sk block" />)}</div></div>

function Vote({ p, tones, W, box, picks, setPicks, edit, setEdit, step, vote, busy, err, late, menu, who, out, none, askNow, pick, frozen, setStep, anew }) {
  const { nav, guest } = useApp(), done = !!p.mine && !edit, small = typeof innerHeight === 'number' && innerHeight < 640, rows = done || frozen || p.state !== 'open' ? byVotes(p) : p.options.map((o, pos) => ({ o, pos, n: 0 })), over = p.state === 'none_worked' || p.state === 'no_votes', lead = rows[0]?.n > 0 ? rows[0].o.place.name : ''
  useBar('#FFFBF2'); useFlip(box, rows.map(r => r.o.place_id + r.n).join() + done)
  // What the room is worth: the bands share what the words and the button leave, and a place with more votes gets more of it.
  const H = typeof innerHeight === 'number' ? innerHeight : 844, tap = id => { tick(); setPicks(l => (l.includes(id) ? l.filter(x => x !== id) : [...l, id])) }, weight = r => (done ? 1 + r.n * 0.55 : 1), all = rows.reduce((n, r) => n + weight(r), 0)
  const others = p.votes.filter(v => !p.mine || v.name !== p.mine.name).map(v => v.name), size = w => Math.floor(Math.min(small ? 46 : H < 740 ? 58 : rows.length > 3 ? 66 : 82, (W - 40) / Math.max(...w.split('\n').map(ems))))
  const [human, word] = p.state === 'none_worked' ? [p.yours ? 'None of these worked.' : `None of these worked. ${p.host} is on it.`, 'Back to\nthe menu'] : p.state === 'no_votes' ? [p.yours ? 'Nobody voted.' : `Nobody voted. ${p.host} picks.`, p.yours ? 'So you\npick' : 'Hang on'] : done ? [p.mine.answer === 'out' ? 'Next time then. We know at' : `You\u2019re in${p.mine.name && p.mine.name !== 'You' ? `, ${p.mine.name}` : ''}. We know at`, timeOf(p.closes)] : [p.yours ? 'You asked' : `${who} is asking`, rows.length > 3 && H < 740 ? 'Where are we eating?' : 'Where are\nwe eating?']
  const open = p.state === 'open', words = word.split('\n').length * size(word), space = H - (small ? 50 : 56) - 32 - words - (small ? 24 : 34) - (!done && open && H >= 740 ? 18 : 0) - 14 - 128, high = r => Math.max(small ? 74 : 84, Math.round((space * weight(r)) / all))
  return <>
    <Top p={p} menu={menu} />
    <div className="pl-col"><p className="human text-say" key={human}>{human}</p><h1 tabIndex={-1} className="display whitespace-pre pl-word" style={{ fontSize: size(word), lineHeight: 1.0 }}>{word}</h1>
      <p className="pl-when">{done && !edit ? `Then we eat${/^Right/.test(whenLine(p.eat)) ? '.' : ` ${whenIn(p.eat)}.`}` : `${whenLine(p.eat)}.${open ? ` Vote by ${timeOf(p.closes)}.` : ''}`}</p>
      {!done && open && H >= 740 && <p className="pl-rule">Tap all you&#8217;d eat at. A tie goes to the closer one.</p>}</div>
    <div ref={box} className="pl-bands" style={{ background: tones[rows[0].pos][0] }}>{rows.map(r => { const { o, pos, n } = r, v = p.votes.filter(x => x.answer === 'vote' && x.picks.includes(o.place_id)), names = done || over || frozen ? named(p, v) : [], on = done ? p.mine.picks.includes(o.place_id) : picks.includes(o.place_id); return (
      <div key={o.place_id} data-k={o.place_id} className="pl-slot" data-lost={frozen && frozen !== o.place_id ? pos % 2 : undefined} style={{ flexGrow: weight(r), minHeight: high(r) }}>
        <Band o={o} tone={tones[pos]} me={W} h={high(r)} at={p.eat} on={on} n={done || over ? n : null} names={names} who={names.join(', ')} disabled={done && !over} onTap={() => (over ? p.yours && pick(o.place_id) : tap(o.place_id))} /></div>) })}</div>
    <div className="pl-foot">
      {late && <p role="status" className="mb-2 text-ui font-bold">No signal. Your vote goes out as soon as you&#8217;re back.</p>}
      {step ? <NameIt busy={busy} err={err} label={step.answer === 'out' ? 'I can\u2019t come' : undefined} onDone={n => vote(step.answer, step.ids, n)} />
        : over ? (p.yours ? <><Bite icon={<Icon.Arrow />} onClick={anew}>Try other places</Bite><p className="mt-2 text-ui font-semibold">Or tap one of these and it is settled.</p></> : <Button variant="outline" full onClick={() => nav('/pick')}>Look for a place yourself</Button>)
        : done ? <>
          {(out.length > 0 || none.length > 0) && <p className="mb-2.5 text-ui font-semibold text-soft">{[none.length && `${list(named(p, none))} would eat at none of these.`, out.length && `${list(named(p, out))} can\u2019t come.`].filter(Boolean).join(' ')}</p>}
          {p.yours ? (lead ? <Bite sub="Ends the vote now" aria-label={`Make it ${lead}`} onClick={() => pick(rows[0].o.place_id)} icon={<Icon.Check />}>{lead.length < 18 ? `It\u2019s ${lead}` : 'End the vote'}</Bite> : <Bite icon={<Icon.Share />} onClick={askNow}>{isPractice(p.id) ? 'Waiting for them' : 'Send the link'}</Bite>) : guest ? <Button variant="outline" full onClick={() => nav('/')}>See food near you meanwhile</Button> : null}
          <div className="pl-links"><Button variant="text" onClick={() => { setPicks(p.mine.picks); setEdit(true) }}>Change my vote</Button>{p.yours ? !isPractice(p.id) && <Button variant="text" onClick={askNow}>Send it again</Button> : p.mine.answer !== 'out' && <Button variant="text" onClick={() => vote('out', [])}>I can&#8217;t come</Button>}</div></>
        : <><Bite disabled={!picks.length} busy={busy} icon={<Icon.Arrow />} sub={picks.length ? others.length ? `${list(others, 3)} voted` : undefined : undefined} onClick={() => vote('vote', picks)}>{picks.length ? 'Send my vote' : 'Tap what you\u2019d eat'}</Bite>
          <div className="pl-links">{edit && p.mine?.answer === 'vote' ? <Button variant="text" onClick={() => setEdit(false)}>Leave it</Button> : <Button variant="text" onClick={() => vote('none', [])}>None of these</Button>}<Button variant="text" onClick={() => vote('out', [])}>I can&#8217;t come</Button></div></>}
      {step && <Button variant="text" className="mt-1" onClick={() => setStep(null)}>Back to the vote</Button>}
    </div></>
}

function Big({ p, o, tone, W, going, from, settled, step, setStep, vote, busy, err, late, menu, out, askNow, host, pick }) {
  const { nav, guest, spot, now, openPlace, need, say } = useApp(), root = useRef(null), st = openThen(o, p.eat), leg = legOf(o.place, spot, now), mine = p.mine, made = isPractice(p.id), yes = mine?.answer === 'vote' || (p.yours && settled), no = mine?.answer === 'out'; useBar(tone[0])
  // The band you were looking at opens to the whole screen; the words come up when the food has landed.
  useLayoutEffect(() => {
    if (reduced()) return; const e = root.current
    if (from) run(e, [{ clipPath: `inset(${Math.max(0, from.top)}px 0 ${Math.max(0, from.bottom)}px 0)` }, { clipPath: 'inset(0px 0 0px 0)' }], { duration: 440, easing: EASE.drawer, fill: 'backwards', id: 'flood' })
    e.querySelectorAll('[data-in]').forEach((q, i) => run(q, [{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: (from ? 220 : 40) + i * 45, easing: EASE.out, fill: 'backwards', id: 'in' }))
  }, [settled]) // eslint-disable-line react-hooks/exhaustive-deps
  const human = settled ? (going.length === 1 && going[0] === 'You' ? 'Just you so far' : p.changed ? (p.yours ? 'You changed it' : `${host} changed it`) : p.tie && p.options.length > 1 ? 'So close. It\u2019s settled' : 'It\u2019s settled') : p.yours ? 'You asked them to' : `${host} wants to go to`
  const minutes = leg.real ? leg.mins : undefined
  const join = () => { saveInvite(p.token || db.planToken('')); need('keep places like this', 'nav', '/t') }
  const keep = e => { // a Home Screen app on an iPhone cannot download, it can share
    if (!navigator.standalone) return; const h = e.currentTarget.href, file = new File([decodeURIComponent(h.slice(h.indexOf(',') + 1))], 'dinner.ics', { type: 'text/calendar' })
    if (navigator.canShare?.({ files: [file] })) { e.preventDefault(); navigator.share({ files: [file] }).catch(x => { if (x.name !== 'AbortError') say('That did not go through. Try again.') }) }
  }
  return (
    <div ref={root} className="pl-page pl-big on-food" style={paint(tone)} data-testid={settled ? 'plan-settled' : 'plan-one'} data-key={o.place.key}>
      <Top p={p} menu={menu} light />
      <div className="pl-col flex-1 flex flex-col">
        <Giant o={o} W={W} from={from?.dish} human={human} onOpen={() => openPlace(o.place)} />
        <div className="pl-low">
          <p data-in className="pl-at">{whenLine(p.eat)}</p>
          <p data-in className="text-ui font-semibold">{st.ok === false ? `${st.text}. Call first, or change the time.` : st.text}{o.street ? `, ${o.street}` : ''}</p>
          <div data-in className="mt-3 flex items-center gap-3 min-h-[36px]"><Letters names={going.map(n => (n === 'You' ? mine?.name || 'You' : n))} size={36} /><p className="text-ui font-bold min-w-0">{whoIn(going, p.yours)}</p></div>
          {out.length > 0 && <p data-in className="mt-1 text-cap font-semibold">{list(named(p, out))} can&#8217;t come.</p>}
          {late && <p role="status" className="mt-2 text-ui font-bold">No signal. Your answer goes out as soon as you&#8217;re back.</p>}
          <div data-in className="mt-4">
            {step ? <NameIt busy={busy} err={err} label={step.answer === 'out' ? 'I can\u2019t come' : 'I\u2019m in'} onDone={n => vote(step.answer, step.ids, n)} />
              : settled ? <Bite mins={minutes} icon={<Icon.Go />} sub={minutes ? leg.arrive || undefined : undefined} aria-label={`Go there: ${o.place.name}`} onClick={() => nav(`/go/${o.place.key}`)}>Go there</Bite>
              : p.yours ? (made && going.length > 1 ? <Bite icon={<Icon.Check />} sub="Ends the vote now" onClick={() => pick(o.place_id)}>Settle it</Bite> : <Bite icon={<Icon.Share />} onClick={askNow}>{made ? 'Waiting for them' : 'Send the link'}</Bite>)
              : yes ? <Bite done icon={<Icon.Check />} disabled className="pl-yes" sub={`We know at ${timeOf(p.closes)}`}>You&#8217;re in</Bite>
              : <Bite busy={busy} icon={<Icon.Check />} onClick={() => vote('vote', [o.place_id])}>I&#8217;m in</Bite>}
          </div>
          {step ? <div className="pl-links"><Button variant="text" onClick={() => setStep(null)}>Back</Button></div> : <div data-in className="pl-links">
            {settled && !made && <a className="btn-text" href={calendar({ name: o.place.name, street: o.place.street, at: p.eat, url: db.planUrl(db.planToken('')) })} download="dinner.ics" onClick={keep}>Add to calendar</a>}
            {settled && p.yours && p.options.length > 1 ? <Button variant="text" onClick={menu}>Change it</Button> : !p.yours && !no ? <Button variant="text" onClick={() => vote('out', [])}>I can&#8217;t come</Button> : no ? <Button variant="text" onClick={() => vote('vote', [o.place_id])}>I can come after all</Button> : settled ? null : <Button variant="text" onClick={() => vote('out', [])}>I can&#8217;t make it</Button>}</div>}
          {settled && guest && !made && <p data-in className="pl-join">Keep places like this. <button type="button" className="q-inline" onClick={join}>Join ScrollBite</button></p>}
        </div>
      </div>
    </div>)
}
