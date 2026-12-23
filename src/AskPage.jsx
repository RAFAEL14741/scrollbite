// AskPage.jsx — /ask/:id: your question on its way, like a car you ordered: sent, seen, answered. We only say what happened. Nobody answers for five
// minutes: Call is the big button. After two hours it is over by itself.
import { useEffect, useState } from 'react'
import { useApp } from './store'
import { put, legOf } from './places'
import { askBlock, askEnd, askReport, askSay, myAsk, useEvery } from './db/ask'
import { clockAt } from './hours'
import { cutOf, TONES } from './cuts'
import { success } from './fx'
import { useOnChange } from './motion'
import { wear } from './quiet/state'
import { Bite, Bone, Button, Failed, Food, Icon, Sheet, TopBar, useBar, BigName } from './ui'
import { SignFirst } from './quiet/parts'
import { shopTone } from './shop/tone'
import Pop from './shop/Pop'
import { speedSay } from './sheets/Ask'
import './ask.css'

const MIN = 60000, LATE = 5 * MIN
const NO = /^(t_full|d_out|o_no)$/, tel = p => (p?.phone ? `tel:${p.phone.split(/[;,]/)[0].replace(/[^+\d]/g, '')}` : null)
const ago = ms => { const m = Math.floor(ms / MIN); return m < 1 ? 'Asked just now' : m === 1 ? 'Asked a minute ago' : m < 60 ? `Asked ${m} minutes ago` : `Asked at ${clockAt(Date.now() - ms)}` }
/** The answer as a headline: what they said, short enough to be huge. */
const SHORT = { t_yes: 'Yes, come in', t_full: 'Full tonight', w_no: 'No wait', d_yes: 'Yes, it is on', d_out: 'Sold out', d_fast: 'Going fast', o_no: 'Closed today', call: 'Please call us' }

function Track({ at, food }) {
  return (
    <div className="at" data-at={at} role="img" aria-label={['Sent', 'Seen by the shop', 'Answered'][at]}>
      <div className="at-line" aria-hidden><i /></div><span className="at-food" aria-hidden><Food id={food} px={84} eager shadow /></span>
      <ol aria-hidden>{['Sent', 'Seen', 'Answered'].map((w, i) => <li key={w} data-on={i <= at || undefined}>{w}</li>)}</ol>
    </div>)
}
function Rude({ a, onClose, onGone }) {
  const { say } = useApp(), go = async (f, w) => { const r = await f(); if (r.ok) { say(w); onClose(); onGone() } else say(askSay(r)) }
  return <Sheet title="This answer" onClose={onClose}><Button full variant="outline" onClick={() => go(() => askReport(a.id, 'Rude or unsafe'), 'Rafael looks at it')}>It is rude or unsafe</Button><Button full variant="outline" className="mt-3" onClick={() => go(() => askReport(a.id, 'Asked for my contact'), 'Rafael looks at it')}>They asked for my contact</Button><Button full variant="outline" className="mt-3" onClick={() => go(() => askBlock(a.id), 'They cannot write to you again')}>Never ask this shop again</Button></Sheet>
}
export default function AskPage({ id }) {
  const { guest, back, nav, spot, now, say, setSheet } = useApp(), [a, setA] = useState(undefined), [lost, setLost] = useState(false), [, tock] = useState(0), [busy, setBusy] = useState(''), [rude, setRude] = useState(false)
  const open = a?.state === 'open', live = open || a?.state === 'answered', load = async () => { const x = await myAsk(id); if (x === undefined) { setLost(true); return } setLost(false); if (x?.place) put(x.place); setA(x) }
  useEvery(load, guest ? 0 : open || a === undefined ? 4000 : live ? 15000 : 0, id); useEffect(() => { const t = setInterval(() => tock(n => n + 1), 10000); return () => clearInterval(t) }, [])
  useOnChange(a?.state, (was, is) => { if (was === 'open' && is === 'answered') success() })
  const tone = a?.place ? (TONES[a.tone] ? a.tone : shopTone(a.place)) : 'orange'; useBar(TONES[tone][0])
  // On this page nobody is asked by itself: there is only a small button, for who wants a buzz.
  const [buzz, setBuzz] = useState(false); useEffect(() => { if (open) import('./push').then(async m => setBuzz(await m.pushReady() && /^(ask|install)$/.test(m.phoneState()))) }, [open])
  if (guest) return <SignFirst back={back} text="Only the person who asked can read the answer." />
  if (a === undefined) return <div className="min-h-full bg-bg"><TopBar onBack={back} /><div className="px-5">{lost ? <Failed className="!px-0" text="Your question could not load." onRetry={load} /> : <><Bone className="h-52 w-full" /><Bone className="h-10 w-2/3 mt-6" /></>}</div></div>
  if (!a) return <div className="min-h-full bg-bg"><TopBar onBack={back} /><div className="px-5 pt-6"><p className="human text-say2">This question is gone.</p><p className="mt-2 text-body">We keep them for 30 days. Only the person who asked can open it.</p><Bite className="mt-7" onClick={() => nav('/discover')}>Find a place</Bite></div></div>
  const p = { ...put(a.place), ...(a.place.phone && { phone: a.place.phone }) }, asked = a.lines.filter(l => !l.shop).at(-1), said = a.lines.filter(l => l.shop), last = said.at(-1), wait = Date.now() - Date.parse(asked?.at || a.at), late = open && wait > LATE, leg = legOf(p, spot, now), mins = leg.real ? leg.mins : undefined, call = tel(p), word = last && (SHORT[last.ready] || last.body), bad = last && NO.test(last.ready), over = !live, held = last?.ready === 't_hold' && a.state === 'answered'
  const end = async () => { setBusy('end'); const r = await askEnd(a.id); setBusy(''); if (!r.ok) { say(askSay(r)); return } if (open) { say('Taken back'); back() } else { say('We told them'); load() } }
  const again = () => setSheet({ type: 'ask', place: p }), go = () => nav(`/go/${p.key}`), [what, name] = (() => { const m = /^(.*), name (.+)$/.exec(asked?.body || ''); return m ? [m[1], m[2]] : [asked?.body || '', ''] })()
  const just = <Button full variant="outline" onClick={go}>{mins ? `Just go, ${mins} min` : 'Just go'}</Button>
  return (
    <div className="ap" style={wear(tone)} data-testid="ask-page" data-state={a.state}>
      <header className="on-food ap-top">
        <TopBar light onBack={back} right={last && live ? <button type="button" className="icon-btn" aria-label="Something wrong with this answer" onClick={() => setRude(true)}><Icon.More size={22} /></button> : null} />
        <div className="px-5 relative" aria-live="polite">
          {last ? <div key="a" className="word-in"><p className="human text-say">{p.name} says</p><BigName name={word} max={92} lines={3} className="mt-1" /><p className="mt-3 text-body font-bold">You asked: {what}{name && `, ${name}`}</p></div>
            : a.state === 'open' ? <><p className="human text-say">{p.name}</p><BigName name={what} max={64} lines={3} className="mt-1" />{name && <p className="mt-2 text-body font-bold">For {name}</p>}</>
            : <><p className="human text-say">Sorry.</p><BigName name={a.state === 'ended' && Date.parse(a.ends_at) > Date.now() ? 'You took it back' : 'They did not get to it'} max={64} lines={3} className="mt-1" /><p className="mt-3 text-body font-bold">You asked: {what}</p></>}
          {live && <Track at={last && !open ? 2 : a.seen ? 1 : 0} food={cutOf(p).id} />}
        </div>
      </header>
      <div className="ap-body">
        {lost && <p role="status" className="mb-4 text-ui font-bold">No connection. We look again when it is back.</p>}
        {open && <><p className="human text-say">{late ? 'No answer yet.' : a.seen ? 'They have it in front of them.' : speedSay({ mins: a.mins }) || 'It is on their screen soon.'}</p><p className="mt-1 text-ui font-semibold text-soft">{ago(wait)}{a.seen && a.mins && !late ? `. ${speedSay({ mins: a.mins })}` : '.'}</p>
          {late ? <div className="grid gap-3 mt-6">{call ? <><Bite href={call} icon={<Icon.Chat />} sub={p.phone.split(/[;,]/)[0]}>Call them</Bite>{just}</> : <Bite mins={mins} onClick={go}>Just go</Bite>}</div> : <div className="grid gap-3 mt-6">{call && <Button full variant="outline" href={call}>Call instead</Button>}{just}</div>}
          <div className="mt-3 flex flex-wrap justify-center gap-x-7"><Button variant="text" busy={busy === 'end'} onClick={end}>Take it back</Button>{buzz && <Button variant="text" onClick={() => setSheet({ type: 'notify', why: 'ask', onDone: () => setBuzz(false) })}>Buzz me when they answer</Button>}</div></>}
        {a.state === 'answered' && <>
          <p className="human text-say">{held ? 'Your table waits for you.' : bad ? 'Good to know before you walk.' : last.ready === 'call' ? 'They want to talk to you.' : 'Go eat.'}</p>{(held || (a.kind === 'table' && !bad)) && <p className="mt-1 text-ui font-semibold text-soft">{held ? 'If you are later than that, they give it away.' : 'This is not a booking.'}</p>}
          <div className="grid gap-3 mt-6">{last.ready === 'call' && call ? <><Bite href={call} icon={<Icon.Chat />} sub={p.phone.split(/[;,]/)[0]}>Call them</Bite>{just}</> : bad ? <><Bite onClick={() => nav('/pick')}>Find something else</Bite>{just}</> : <Bite mins={mins} onClick={go}>Go there</Bite>}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-x-7">{a.kind === 'table' && !bad ? <Button variant="text" busy={busy === 'end'} onClick={end}>Can&#8217;t make it</Button> : !bad && <Button variant="text" onClick={again}>Ask something else</Button>}</div></>}
        {over && <>
          <p className="text-body font-semibold">{a.state === 'noshow' ? 'They know you are not coming.' : last ? 'This one is over.' : Date.parse(a.ends_at) > Date.now() ? 'Nothing else happens.' : 'Kitchens get loud. It says nothing about the food.'}</p>
          <div className="grid gap-3 mt-6">{!last && call ? <><Bite href={call} icon={<Icon.Chat />} sub={p.phone.split(/[;,]/)[0]}>Call them</Bite>{just}</> : <Bite mins={mins} onClick={go}>Go there</Bite>}</div><div className="mt-3 flex justify-center"><Button variant="text" onClick={again}>Ask again</Button></div></>}
        <p className="mt-8 text-cap font-medium text-soft">The shop&#8217;s team sees the question, never who you are. Gone after 30 days.</p>
      </div>
      {rude && <Pop onClose={() => setRude(false)}>{close => <Rude a={a} onClose={close} onGone={load} />}</Pop>}
    </div>)
}
