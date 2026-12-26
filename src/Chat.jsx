// Chat.jsx — one thread (/chat/:id): with a friend, or with the people of a plan. Asked again every 4 s while you look at it.
// There is no "seen at" and no online dot, on purpose: nobody has to explain why they did not answer.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useApp } from './store'
import { byDbId } from './places'
import { buzz, impact, reduced, tick } from './fx'
import { run, EASE } from './motion'
import { first as firstName } from './plan/words'
import { chatMark, chatRead, chatTakeBack, getMessages, PAGE } from './db/chat'
import { getTone } from './db/quiet'
import { openPlan } from './db/plans'
import { askInbox, readChat, useInbox } from './inbox'
import * as out from './chat/out'
import { answerOf, LINES, readyFor } from './chat/lines'
import { MARKS, Mark, PlaceCard, stampOf, useHold, Words, Faces } from './chat/parts'
import { usePlans, planTitle } from './chat/plans'
import { useAgain } from './plan/parts'
import { list as names } from './plan/words'
import { wear } from './quiet/state'
import { BackBtn, Bite, Bone, Button, Empty, Failed, Food, Icon, IconButton, useBar } from './ui'
import { SignFirst } from './quiet/parts'
import { TONES } from './cuts'
import { isDemo } from './demo'
import { isPractice, onPractice, usePractice } from './practice/door'
import { Bar } from './practice/Bar'
import './chat.css'

const BAD = { contact: 'No links or phone numbers in here. It keeps everybody safe.', slow: 'That was a lot at once. Wait a minute, then try again.', ready_only: 'Quick lines and places only in this chat.', friends: 'You are not friends any more, so this was not sent.', closed: 'This plan is done, so this was not sent.', birthday: 'Add your birthday to write your own words.', off: 'Own words are switched off right now.', signin: 'You are signed out. Sign in and try again.', empty: 'This one did not go through.' }
const tones = new Map()
// Which line of yours answered which place: { card id: line id }.
const LK = 'sb-answers-v1', linksNow = () => { try { return JSON.parse(localStorage.getItem(LK)) || {} } catch { return {} } }
/** The colour somebody chose for themselves. Friends only; a plan wears butter. */
function useTheirTone(id) { const [t, set] = useState(() => tones.get(id)); useEffect(() => { if (!id || isDemo(id) || tones.has(id)) { set(tones.get(id)); return } getTone(id).then(x => { tones.set(id, x); set(x) }, () => {}) }, [id]); return TONES[t] ? t : id ? 'salmon' : 'butter' }

export default function Chat({ id }) {
  const app = useApp(), { uid, flags, nav, back, setSheet, sends, answer, learnPlace, say, now, people, learnPeople, refresh, isFriend } = app, made = isPractice(id), pr = usePractice(made), box = useInbox(uid, flags.chat && !made), c = made ? pr.thread : box.list?.find(x => x.id === id)
  const [L, setL] = useState(null), [bad, setBad] = useState(false), [more, setMore] = useState(null), [txt, setTxt] = useState(''), [held, setHeld] = useState(null), mine = useSyncExternalStore(out.subscribe, out.snapshot).filter(m => m.chat === id), scroll = useRef(null), pinned = useRef(true), field = useRef(null), plans = usePlans(c?.kind === 'plan'), plan = plans?.find(p => p.chat === id), [links, setLinks] = useState(linksNow), [asked, setAsked] = useState('')
  const top = app.route.path === `/chat/${id}`, onTop = useRef(top); onTop.current = top // false = another page lies over this one
  const known = c?.people || [], friend = c?.kind === 'friend' ? known[0] : null, tone = useTheirTone(friend?.id), W = wear(tone); useBar(TONES[tone][0])
  // ---- reading
  const get = async () => {
    if (!flags.chat && !made) return; const from = Date.now()
    try {
      const l = await getMessages(id); setBad(false); setL(o => { const old = (o || []).filter(m => l.length === PAGE && m.at < l[l.length - 1].at); return [...l, ...old] }); setMore(m => (m === null ? l.length === PAGE : m)); out.settle(id, new Set(l.map(m => m.id)), from)
      l.forEach(m => m.place_id && !byDbId(m.place_id) && learnPlace(m.place_id).catch(() => {})); if (!made) learnPeople(l.map(m => m.from_id)).catch(() => {})
      if (l[0] && l[0].from_id !== uid && !document.hidden && onTop.current) seen(l[0].at)
    } catch { setBad(true) }
  }
  const read = useRef(0), seen = at => { if (at <= read.current) return; read.current = at; if (!made) readChat(id, at); chatRead(id) }
  const ask = () => { setAsked(a => (a === 'bad' ? '' : a)); askInbox(true).then(l => setAsked(l ? 'ok' : 'bad')) } // a thread made a second ago is not in an older list
  useEffect(() => { if (!top) return; get(); if (!made) ask() }, [id, flags.chat, made && uid, top]) // eslint-disable-line react-hooks/exhaustive-deps
  useAgain(() => { out.flush(); return get() }, flags.chat && !made && !held && top ? 4000 : 0)
  useEffect(() => (made ? onPractice(() => get()) : undefined), [made, uid]) // eslint-disable-line react-hooks/exhaustive-deps -- practice says when something is new, nobody has to ask
  useEffect(() => out.onSent(m => m.chat === id && get()), [id]) // eslint-disable-line react-hooks/exhaustive-deps
  const older = async () => { setMore('busy'); try { const l = await getMessages(id, L[L.length - 1].created_at), s = scroll.current, h = s.scrollHeight - s.scrollTop; pinned.current = false; setL(o => [...o, ...l]); setMore(l.length === PAGE); requestAnimationFrame(() => { s.scrollTop = s.scrollHeight - h }) } catch { setMore(true); say('No connection. Try again.') } }
  // ---- everything in one line: the server's messages, then the ones still on their way
  const all = useMemo(() => { const have = new Set((L || []).map(m => m.id)); return [...[...(L || [])].reverse(), ...mine.filter(m => !have.has(m.id)).map(m => ({ ...m, from_id: uid, kind: m.place ? 'place' : m.ready ? 'ready' : 'text', place_id: m.place, clip_id: m.clip, marks: [] }))] }, [L, mine, uid])
  useLayoutEffect(() => { const s = scroll.current; if (!s || !all.length) return; const l = all[all.length - 1]; if (pinned.current || l.from_id === uid) s.scrollTop = s.scrollHeight }, [all.length, !!L]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const s = scroll.current; if (!s) return undefined; const o = new ResizeObserver(() => { if (pinned.current) s.scrollTop = s.scrollHeight }); o.observe(s); if (s.firstElementChild) o.observe(s.firstElementChild); return () => o.disconnect() }, [!!L, !!c])
  // ---- writing
  const send = m => { pinned.current = true; buzz(6); const x = out.push({ chat: id, ...m }); if (!c) askInbox(); return x }
  const write = () => { const v = txt.replace(/\s+/g, ' ').trim(); if (!v) { impact(); field.current?.focus(); return } setTxt(''); send({ body: v }); field.current?.focus() }
  const sendRow = m => m.send_id && sends.find(s => s.id === m.send_id)
  const reply = (m, k) => { const s = sendRow(m); pinned.current = true; if (s) answer(s, { in: "I'm in", another: 'Another night', been: 'Been there' }[k]).then(get); else { const l = Object.fromEntries([...Object.entries(linksNow()).slice(-200), [m.id, send({ ready: k, body: LINES[k] }).id]]); setLinks(l); try { localStorage.setItem(LK, JSON.stringify(l)) } catch { /* it lives as long as the page */ } } }
  const answeredTo = (m, i) => { const s = sendRow(m); return s?.answer || answerOf(all, i, uid, links) }
  const mark = async (m, k) => { setHeld(null); const had = m.marks.find(x => x.user_id === uid)?.mark, v = had === k ? null : k, put = l => setL(o => o?.map(x => (x.id === m.id ? { ...x, marks: l } : x))); tick(); put([...m.marks.filter(x => x.user_id !== uid), ...(v ? [{ user_id: uid, mark: v }] : [])]); const r = await chatMark(m.id, v); if (!r.ok && r.reason) { put(m.marks); say('That did not go through.') } }
  const takeBack = async m => { setHeld(null); const old = L; setL(o => o?.filter(x => x.id !== m.id)); out.drop(m.id); const r = await chatTakeBack(m.id); if (r.ok === false) { setL(old); say('It is still there. Try again.') } else if (m.send_id) refresh(true) }
  if (!flags.chat && !made) return <Off back={back} nav={nav} />
  if (app.guest && !made) return <SignFirst back={back} text="This chat is between friends." />
  const who = x => people[x] || known.find(p => p.id === x), title = c ? (c.kind === 'plan' ? planTitle(plan, known) : friend?.name || 'Chat') : '', ended = c && (c.ended || (c.kind === 'friend' && c.can === false)), gone = made ? !app.demo.on : asked === 'ok' && box.state === 'ok' && !c && L !== null && !L.length
  const last = all[all.length - 1], eat = plan && plan.state !== 'off' ? (plan.eat - Date.now()) / 6e4 : pr.plan?.name ? (pr.plan.eat - Date.now()) / 6e4 : null, quick = readyFor({ mins: now.mins, weekday: now.day, eat, last: last && { mine: last.from_id === uid, kind: last.kind, body: last.body, ago: (Date.now() - last.at) / 6e4 } })
  const lead = [...all].reverse().find(m => m.place_id)?.id, own = c && c.text === null, none = L && !all.length
  return (
    <div className="ch-page" data-testid="chat" style={W}>
      <header className="ch-top on-food"><BackBtn light onClick={back} />
        <button type="button" className="ch-who" disabled={!c} onClick={() => (plan ? openPlan(plan.token, nav) : friend?.username ? nav(`/u/${friend.username}`) : null)}>{c ? <><Faces people={known} size={44} /><span className="min-w-0"><span className="display name block text-t3 truncate !mt-0">{title}</span>{c.kind === 'plan' && <span className="block text-mini font-bold truncate">{known.length ? names(known.map(p => firstName(p.name))) : 'Nobody else yet'}</span>}{made && <span className="block text-mini font-bold">Demo friend. Only on this phone.</span>}</span></> : gone ? null : <Bone className="h-6 w-32" />}</button>
        {c && !made && <IconButton label="More about this chat" onClick={() => setSheet({ type: 'share', what: 'thread', chat: c, plan, onGone: back })}><Icon.More size={22} /></IconButton>}</header>
      {made && !gone && <Bar plan={pr.plan} all={all} onAgain={() => { mine.forEach(m => out.drop(m.id)); read.current = 0; pinned.current = true; setHeld(null); setTxt('') }} />}
      <div ref={scroll} className="ch-list" onScroll={e => { const s = e.currentTarget; pinned.current = s.scrollHeight - s.scrollTop - s.clientHeight < 80 }} inert={held ? true : undefined}><div className="ch-in" role="log" aria-label={`Messages with ${title}`}>
        {gone ? <Empty cut="pretzel" title="No chat here" text="It ended, or the link is wrong." action={<Bite onClick={back}>Go back</Bite>} />
          : L === null ? (bad ? <Failed text="The messages could not load." onRetry={get} /> : <Waiting />)
          : none && !c && !made ? (asked === 'bad' ? <Failed text="This chat could not load." onRetry={ask} /> : <Waiting />) : <>
            {more && <div className="grid place-items-center pb-3"><Button variant="text" busy={more === 'busy'} onClick={older}>Earlier</Button></div>}
            {plan && <PlanNote plan={plan} nav={nav} />}
            {none && <div className="ch-none"><Food id={c?.kind === 'plan' ? 'pizza_whole' : 'dumplings'} px={170} shadow rotate={-8} eager /><p className="human text-say text-balance">{c?.kind === 'plan' ? 'Everybody who voted with an account can write here.' : `What are you and ${firstName(friend?.name)} eating?`}</p></div>}
            {all.map((m, i) => { const p = all[i - 1], n = all[i + 1], me = m.from_id === uid, gap = !p || m.at - p.at > 36e5, end = !n || n.from_id !== m.from_id || n.at - m.at > 36e5 || n.kind === 'place'; return (
              <Msg key={m.id} m={m} me={me} gap={gap} end={end} start={gap || p.from_id !== m.from_id} who={c?.kind === 'plan' ? who(m.from_id) : null} fresh={i === all.length - 1} onHold={(el, h) => { if (m.st === 'wait') return; buzz(8); document.activeElement?.blur(); setHeld({ m, me, rect: el.getBoundingClientRect(), html: h }) }}
                again={() => out.again(m.id)} drop={() => out.drop(m.id)}>
                {m.kind === 'place' ? <PlaceCard m={m} lead={m.id === lead} state={me ? 'go' : 'ask'} answered={me ? null : answeredTo(m, i)} onAnswer={k => reply(m, k)} /> : <Words m={m} mine={me} last={end} />}</Msg>) })}</>}
      </div></div>
      {!gone && c && <footer className="ch-foot" inert={held ? true : undefined}>
        {ended ? <div className="px-5 pt-1"><p className="text-ui font-semibold">{c.kind === 'plan' ? 'This plan is done.' : `You and ${firstName(friend?.name)} are not friends any more.`}</p>{c.kind === 'plan' ? <Bite className="mt-2.5" onClick={() => setSheet({ type: 'share', what: 'ask', places: [] })}>Plan the next one</Bite> : friend && !isFriend(friend.id) && friend.username && <Button variant="outline" full className="mt-2.5" onClick={() => nav(`/u/${friend.username}`)}>Open their page</Button>}</div> : <>
          {!txt && <div className="ch-quick" data-wrap={own ? undefined : ''} role="group" aria-label="Quick lines">{quick.map(k => <button key={k} type="button" className="ch-chip" onClick={() => send({ ready: k, body: LINES[k] })}>{LINES[k]}</button>)}</div>}
          <div className="ch-write"><IconButton label="Send a place" className="ch-plus" onClick={() => setSheet({ type: 'share', what: 'into', chat: c, onPick: (p, clip) => send({ place: p.id, ...(clip && { clip }) }) })}><Icon.Plus size={24} /></IconButton>
            {own ? <form className="ch-field" onSubmit={e => { e.preventDefault(); write() }}><textarea ref={field} rows={1} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); write() } }} maxLength={200} aria-label="Your message" placeholder="Say something" autoCapitalize="sentences" enterKeyHint="send" /><button type="submit" aria-label="Send" aria-disabled={!txt.trim()} data-on={txt.trim() ? '' : undefined} className="q-send"><Icon.Arrow size={20} className="-rotate-90" /></button></form>
              : <Why text={c.text} setSheet={setSheet} />}</div></>}</footer>}
      {held && <Held h={held} close={() => setHeld(null)} mark={mark} my={held.m.marks.find(x => x.user_id === uid)?.mark} back={() => takeBack(held.m)} report={made ? null : () => { setHeld(null); setSheet({ type: 'share', what: 'message', message: held.m, person: who(held.m.from_id), done: () => { setL(o => o?.filter(x => x.id !== held.m.id)); askInbox() } }) }} />}
    </div>)
}
/** Kindly why there is no box to type in. */
function Why({ text, setSheet }) {
  const [open, setOpen] = useState(false)
  if (text === 'birthday') return <button type="button" className="ch-why" onClick={() => setSheet({ type: 'born' })}><span className="flex-1">Add your birthday to write your own words</span><Icon.ChevronRight size={18} /></button>
  return <button type="button" className="ch-why" aria-expanded={open} onClick={() => setOpen(v => !v)}><span className="flex-1">{open ? 'Own words open when everybody in a chat has added a birthday and is about the same age. Quick lines and places always work.' : 'Quick lines and places in this chat'}</span>{!open && <span className="underline underline-offset-4 decoration-2">Why?</span>}</button>
}
export const Off = ({ back, nav, children }) => <div className="min-h-full pt-[env(safe-area-inset-top)]" data-testid="chat-off"><div className="h-14 px-2.5 flex items-center"><BackBtn onClick={back} /></div><Empty cut="shake" title="Chats open soon" text="Until then: send a place, ask your friends, and their answers show up under Friends." action={<Bite onClick={() => nav('/friends')}>Back to Friends</Bite>} />{children}</div>
const Waiting = () => <div className="space-y-3 pt-6" aria-hidden>{[['60%'], ['44%', 1], ['70%'], ['36%', 1]].map(([w, r], i) => <span key={i} className={`sk block h-11 !rounded-[22px] ${r ? 'ml-auto' : ''}`} style={{ width: w }} />)}</div>
function PlanNote({ plan, nav }) {
  const w = plan.options.find(o => o.place_id === plan.winner), open = plan.state === 'open'
  return <button type="button" className="ch-plan on-food" style={wear(open ? 'orange' : 'red')} onClick={() => openPlan(plan.token, nav)}><span className="flex-1 min-w-0"><span className="human text-say3 block">{w ? 'It\u2019s settled' : open ? 'Still voting' : plan.state === 'off' ? 'Called off' : 'No place yet'}</span><span className="display name block text-t2">{w ? w.place.name : 'Where are we eating?'}</span></span><Icon.ChevronRight size={22} /></button>
}

function Msg({ m, me, gap, end, start, who, fresh, onHold, again, drop, children }) {
  const el = useRef(null), b = useRef(null), hold = useHold(() => onHold(b.current))
  // It comes from where it was made: yours out of the box below, theirs from the side they are on. Once.
  useLayoutEffect(() => { if (!fresh || reduced() || Date.now() - m.at > 9000) return; run(b.current, me ? [{ transform: 'translateY(46px) scale(.82)', opacity: 0.3 }, { transform: 'none', opacity: 1 }] : [{ transform: 'translateX(-14px) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: me ? 260 : 340, easing: me ? EASE.out : EASE.pop(), id: 'msg' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const marks = [...new Map(m.marks.map(x => [x.mark, x])).values()]
  return <>
    {gap && <p className="ch-stamp">{stampOf(m.at)}</p>}
    <div ref={el} className="ch-row" data-mine={me || undefined} data-start={start || undefined} data-end={end || undefined} data-testid="msg">
      {who && start && !me && <p className="ch-name">{firstName(who.name)}</p>}
      <div ref={b} className="ch-hold" tabIndex={0} role="group" aria-label={`${me ? 'You' : firstName(who?.name) || 'They'}: ${m.body || 'a place'}${marks.length ? `, ${marks.map(x => MARKS.find(k => k[0] === x.mark)[1]).join(', ')}` : ''}. Press Enter to react.`} onKeyDown={e => { if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); onHold(b.current) } }} {...hold}>{children}
        {marks.length > 0 && <span className="ch-marks">{marks.map(x => <Mark key={x.mark} m={x.mark} size={28} />)}</span>}</div>
      {m.st === 'bad' ? <p className="ch-fail" role="alert"><span>{BAD[m.why] || BAD.empty}</span>{!['contact', 'friends', 'closed', 'empty'].includes(m.why) && <Button variant="text" onClick={again}>Try again</Button>}<Button variant="text" onClick={drop}>Remove</Button></p>
        : m.st === 'wait' && m.tries > 0 ? <p className="ch-fail" role="status">Goes out when you have signal</p> : null}
    </div></>
}
/** The message you hold, lifted out of the page: reactions over it, what you can do under it. */
function Held({ h, close, mark, my, back, report }) {
  const page = useRef(null), [at, setAt] = useState(null), clone = useRef(null), { m, me } = h
  useLayoutEffect(() => { const r = page.current.getBoundingClientRect(), H = r.height, menu = 64, hgt = Math.min(h.rect.height, H - 260), top = Math.max(84, Math.min(h.rect.top - r.top, H - hgt - menu - 34)); setAt({ top, from: h.rect.top - r.top - top, h: hgt }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { if (!at) return; run(clone.current, [{ transform: `translateY(${at.from}px)` }, { transform: 'scale(1.03)' }, { transform: 'none' }], { duration: 300, easing: EASE.out }); page.current.querySelectorAll('.ch-bar .ch-mark').forEach((e, i) => run(e, [{ scale: '0' }, { scale: '1' }], { duration: 320, delay: 40 + i * 34, easing: EASE.pop(), fill: 'backwards' })); page.current.querySelector('.ch-bar button')?.focus({ preventScroll: true }) }, [!!at])
  useEffect(() => { const k = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() } }; addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={page} className="ch-held" role="dialog" aria-label="React to this message"><button type="button" className="absolute inset-0 !scale-100" aria-label="Close" onClick={close} />
      {at && <div className="ch-lift" data-mine={me || undefined} style={{ top: at.top }}>
        <div className="ch-bar" role="group" aria-label="Reactions">{MARKS.map(([k, label]) => <button key={k} type="button" aria-label={label} aria-pressed={my === k} onClick={() => mark(m, k)}><Mark m={k} size={42} /></button>)}</div>
        <div ref={clone} className="ch-row !m-0" data-mine={me || undefined} style={{ maxHeight: at.h, overflow: 'hidden' }} aria-hidden inert>{m.kind === 'place' ? <PlaceCard m={m} still /> : <Words m={m} mine={me} />}</div>
        <div className="ch-do">{me ? <button type="button" onClick={back}>Take it back</button> : report && <button type="button" className="text-danger" onClick={report}>Report</button>}</div></div>}
    </div>)
}
