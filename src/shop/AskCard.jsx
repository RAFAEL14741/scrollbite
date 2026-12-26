// AskCard.jsx — one question from a guest and its answers. One tap answers; the tap can be put right once. We never show who asked.
import { useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { askAnswer, askBlock, askReport, askSay } from '../db/ask'
import { buzz } from '../fx'
import { Button, Dots, Icon, Sheet } from '../ui'
import Pop from './Pop'
import { agoWords, at, MIN } from './parts'

const quarter = t => Math.ceil(t / (15 * MIN)) * 15 * MIN, plain = t => at(t).replace(/^midnight$/, '12:00am')
/** The answers that fit a question: [key, words, n, look]. look: 'yes' = the loud one, 'round' = a disc with a number in it. */
function answers(a, closes) {
  if (a.kind === 'table') {
    const when = Date.parse(a.at_time || a.at), later = when - Date.now() > 10 * MIN, hold = quarter(Math.max(when, Date.now()) + 10 * MIN)
    return [['t_yes', 'Yes, come in', null, 'yes'], ...(later ? [['t_hold', `Hold it until ${plain(hold)}`, plain(hold), 'yes2']] : [10, 20, 30, 45].map(n => ['t_wait', n, n, 'round'])), ['t_full', 'Full tonight'], ['call', 'Please call us']]
  }
  if (a.kind === 'wait') return [['w_no', 'No wait', null, 'yes'], ['w_15', '15 min'], ['w_30', '30 min'], ['w_60', 'An hour or more'], ['call', 'Please call us']]
  if (a.kind === 'dish') return [['d_yes', 'Yes', null, 'yes'], ['d_fast', 'Going fast'], ['d_out', 'Sold out'], ['call', 'Please call us']]
  if (a.kind === 'open') return [...(closes ? [['o_yes', `Yes, until ${plain(Date.parse(closes))}`, plain(Date.parse(closes)), 'yes']] : []), ['o_no', 'Closed today'], ['call', 'Please call us']]
  return [['call', 'Please call us', null, 'yes']]
}
/** "Table for 5 at 7:30pm, name Kayla" -> the loud part and the name */
export const split = body => { const m = /^(.*), name (.+)$/.exec(body || ''); return m ? [m[1], m[2]] : [body || '', ''] }

function More({ a, onClose, onGone }) {
  const { say } = useApp(), [busy, setBusy] = useState(''), go = async (k, f, done) => { setBusy(k); const r = await f(); setBusy(''); if (r.ok) { say(done); onGone(); onClose() } else say(askSay(r)) }
  return (
    <Sheet title="This guest" onClose={onClose}>
      <p className="text-body">You never see who they are, and they do not find out what you press here.</p>
      <Button full variant="outline" className="mt-5" busy={busy === 'b'} onClick={() => go('b', () => askBlock(a.id), 'They cannot ask you again')}>Stop questions from this guest</Button>
      <Button full variant="outline" className="mt-3" busy={busy === 'r'} onClick={() => go('r', () => askReport(a.id, 'Rude or unsafe'), isPractice(a) ? 'In a real shop Rafael looks at it now' : 'Rafael looks at it')}>This is rude or unsafe</Button>
    </Sheet>)
}

export default function AskCard({ a, closes, onDone, now, compact }) {
  const { say } = useApp(), [busy, setBusy] = useState(''), [sent, setSent] = useState(null), [more, setMore] = useState(false), [again, setAgain] = useState(false)
  const guest = [...a.lines].reverse().find(l => !l.shop), mine = a.lines.filter(l => l.shop), last = sent || mine.at(-1)?.body, [what, name] = split(guest?.body), open = (a.state === 'open' && !sent) || again
  const list = answers(a, closes), round = list.filter(x => x[3] === 'round'), can = a.state === 'answered' && mine.length === 1 && Date.parse(a.ends_at) > now
  const go = async ([key, , n]) => {
    if (busy) return; buzz(8); setBusy(key + (n ?? '')); const r = await askAnswer(a.id, key, n); setBusy('')
    if (!r.ok) { say(r.reason === 'closed' ? 'That question is over.' : askSay(r)); if (r.reason === 'closed') onDone?.(); return }
    setAgain(false); setSent(r.body); if (key === 'd_out') say('Off the menu until tomorrow'); setTimeout(() => onDone?.(), 1700) // the answer stays on the card until the list has it
  }
  const btn = x => <button key={x[0] + x[2]} type="button" className="ak-b" data-look={x[3]} disabled={!!busy} onClick={() => go(x)} aria-label={x[3] === 'round' ? `Yes, about ${x[1]} minutes wait` : undefined}>{busy === x[0] + (x[2] ?? '') ? <Dots /> : x[3] === 'round' ? <><b>{x[1]}</b><small>min</small></> : x[1]}</button>
  return (
    <article className="ak" data-state={sent ? 'sent' : a.state} data-testid="ask-card" aria-label={guest?.body}>
      <header className="flex items-start gap-3"><div className="flex-1 min-w-0"><h2 className="ak-q" data-long={what.length > 26 || undefined}>{what}</h2><p className="ak-by">{name && <span className="human">{name}, </span>}{agoWords(now - Date.parse(guest?.at || a.at))}</p></div>
        {!compact && <button type="button" aria-label="About this guest" onClick={() => setMore(true)} className="icon-btn" data-plain><Icon.More size={22} /></button>}</header>
      {open ? <div className="ak-a">
        {list.filter(x => /^yes/.test(x[3] || '')).map(btn)}
        {round.length > 0 && <div className="ak-round" role="group" aria-label="Yes, but they wait"><span>Yes,<br />wait</span>{round.map(btn)}</div>}
        <div className="ak-two">{list.filter(x => !x[3]).map(btn)}</div>
        {again && <Button variant="text" onClick={() => setAgain(false)}>Leave it as it is</Button>}
      </div> : <div className="ak-said" role="status"><Icon.Check size={22} className={sent ? 'check-pop' : ''} /><span className="flex-1 min-w-0">{a.back ? 'They took it back' : last || (a.state === 'noshow' ? 'They cannot make it' : 'Nobody answered')}{!sent && a.state === 'noshow' && last && <small>They cannot make it</small>}</span>{!sent && can && <Button variant="text" onClick={() => setAgain(true)}>Change</Button>}</div>}
      {more && <Pop onClose={() => setMore(false)}>{close => <More a={a} onClose={close} onGone={() => onDone?.()} />}</Pop>}
    </article>)
}
