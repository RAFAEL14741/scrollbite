// Ask.jsx — a guest asks a shop one of three things: a table, how long the wait is, is this dish on. No free text: a question with a shape gets an
// answer with one tap, and there is nothing to be rude with. Allergies never go this way (Allergy.jsx). The answer is waited for on /ask/:id.
//   import { AskButton } from './sheets/Ask'      <AskButton place={p} page={page} />      draws nothing unless the server says somebody there hears it
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { put } from '../places'
import { askNew, askSay, askState, useEvery, useMyAsk } from '../db/ask'
import { flagsNow } from '../db/flags'
import { getPage, small } from '../db/shops'
import { clockAt } from '../hours'
import { success, tick } from '../fx'
import { Bite, Chip, Dots, FoodTile, Icon, Sheet } from '../ui'
import Allergy from './Allergy'
import '../ask.css'

const HALF = 30 * 60000
/** What we know about how fast they are, and only that. Under five answers we know nothing. */
export const speedSay = s => (s?.mins ? `They usually answer in ${s.mins === 1 ? 'a minute' : `${s.mins} minutes`}.` : s?.speed === 'slow' ? 'They are often slow to answer. Calling is faster.' : s?.speed === 'new' ? 'They are new here. If it is urgent, call.' : s?.speed ? `They usually answer in about ${s.speed} minutes.` : '')
const slots = () => { const out = [], first = Math.ceil((Date.now() + 40 * 60000) / HALF) * HALF; for (let i = 0; i < 8; i++) out.push(first + i * HALF); return out }

/** Three questions, drawn like the slabs of a till. */
const Ask1 = ({ icon: Ic, title, sub, busy, ...p }) => <button type="button" className="aq" {...p}><span className="aq-ic" aria-hidden><Ic size={26} /></span><span className="flex-1 min-w-0"><span className="block display text-t3">{title}</span><span className="block mt-0.5 text-cap font-semibold text-soft">{sub}</span></span>{busy ? <Dots /> : <Icon.ChevronRight size={20} className="shrink-0 text-muted" />}</button>
const G = f => p => <svg aria-hidden="true" width={p.size} height={p.size} viewBox="0 0 24 24" fill="currentColor">{f}</svg>
const Table = G(<path d="M3 6.200h18a1.300 1.300 0 0 1 0 2.600h-2l1.300 9.800a1.300 1.300 0 0 1-2.600.4L16.300 8.800H7.700L6.300 19a1.300 1.300 0 0 1-2.600-.4L5 8.800H3a1.300 1.300 0 0 1 0-2.600z" />)
const Watch = G(<path fillRule="evenodd" d="M12 2.200a9.800 9.800 0 1 1 0 19.600 9.800 9.800 0 0 1 0-19.600zm0 4a1.300 1.300 0 0 0-1.300 1.300V12c0 .3.1.700.4.900l3 3a1.300 1.300 0 0 0 1.800-1.800l-2.600-2.600v-4A1.300 1.300 0 0 0 12 6.200z" />)
const Dish = G(<path d="M3 15.500a9 9 0 0 1 18 0zM10.600 5.300a1.400 1.400 0 1 1 2.800 0v1h-2.800zM2.500 17.200h19a1.300 1.300 0 0 1 0 2.600h-19a1.300 1.300 0 0 1 0-2.600z" />)

export default function AskSheet({ sheet, onClose }) {
  const { nav, say, phone, setP } = useApp(), { place } = sheet, [s, setS] = useState(sheet.state || null), [page, setPage] = useState(sheet.page), [step, setStep] = useState(''), [busy, setBusy] = useState(''), [bad, setBad] = useState('')
  const [n, setN] = useState(2), [when, setWhen] = useState(0), [name, setName] = useState(phone.tableName || ''), [times] = useState(slots), [danger, setDanger] = useState(false)
  useEffect(() => { if (!s) askState(place).then(setS); if (page === undefined) getPage(place.id).then(setPage) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const dishes = (page?.dishes || []).filter(d => !d.off), send = async (key, q) => {
    if (busy) return; setBusy(key); setBad(''); const r = await askNew(place, q)
    if (!r.ok) { setBusy(''); const x = askSay(r); if (step) setBad(x); else say(x); return }
    if (q.kind === 'table') setP('tableName', name.trim().slice(0, 20)); success(); nav(`/ask/${r.ask}`)
  }
  if (danger) return <Allergy key="a" sheet={{ place, phone: page?.phone }} onClose={onClose} />
  if (step === 'table') return (
    <Sheet key="t" title="A table" onClose={onClose}>
      <div className="aq-people"><button type="button" className="aq-step" aria-label="One less" disabled={n <= 1} onClick={() => { tick(); setN(n - 1) }}><i aria-hidden /></button><p aria-live="polite"><b className="display">{n}</b><span>{n === 1 ? 'person' : 'people'}</span></p><button type="button" className="aq-step" aria-label="One more" disabled={n >= 12} onClick={() => { tick(); setN(n + 1) }}><Icon.Plus size={28} /></button></div>
      <p className="eyebrow mt-5">When</p>
      <div className="aq-chips"><Chip on={!when} onClick={() => setWhen(0)}>Now</Chip>{times.map(t => <Chip key={t} on={when === t} onClick={() => setWhen(t)}>{clockAt(t)}</Chip>)}</div>
      <label className="block mt-5"><span className="eyebrow">Name for the table</span><input className="field w-full px-4 mt-1.5 outline-none" value={name} maxLength={20} autoComplete="given-name" onChange={e => { setName(e.target.value); setBad('') }} placeholder="First name" /></label>
      {bad && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{bad}</p>}
      <Bite className="mt-5" busy={busy === 'table'} onClick={() => (name.trim() ? send('table', { kind: 'table', people: n, name, time: when ? new Date(when).toISOString() : new Date().toISOString() }) : setBad('They need a name to call.'))}>Ask for a table</Bite>
      <p className="mt-3 text-cap font-medium text-soft">They see the number, the time and this name. Nothing else about you.</p>
    </Sheet>)
  if (step === 'dish') return (
    <Sheet key="d" title="Is it on today?" onClose={onClose}>
      <ul className="-mx-5">{dishes.map(d => <li key={d.id}><button type="button" onClick={() => send(d.id, { kind: 'dish', dish: d.id })} className="row-press w-full min-h-[76px] px-5 py-2 flex items-center gap-4 text-left"><FoodTile place={place} cover={small(d.photo_path)} size={56} /><span className="flex-1 min-w-0 text-t4 font-bold [overflow-wrap:anywhere]">{d.name}</span>{busy === d.id ? <Dots /> : <span className="aq-ask">Ask</span>}</button></li>)}</ul>
      {bad && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{bad}</p>}
    </Sheet>)
  return (
    <Sheet key="l" title={`Ask ${place.name}`} onClose={onClose}>
      <p className="human text-say3 min-h-6">{speedSay(s)}</p>
      <div className="grid gap-2.5 mt-4">
        {s?.tables !== false && <Ask1 icon={Table} title="A table" sub="For how many, and when" onClick={() => setStep('table')} />}
        {s?.tables !== false && <Ask1 icon={Watch} title="The wait" sub="How long it takes right now" busy={busy === 'wait'} onClick={() => send('wait', { kind: 'wait' })} />}
        {dishes.length > 0 && <Ask1 icon={Dish} title="Is a dish on today?" sub={dishes.slice(0, 2).map(d => d.name).join(', ') + (dishes.length > 2 ? ' and more' : '')} onClick={() => setStep('dish')} />}
      </div>
      <p className="mt-5 text-ui font-semibold">Allergy? Ask a person, not an app. <button type="button" className="q-inline" onClick={() => setDanger(true)}>What to say</button></p>
      <p className="mt-1.5 text-cap font-medium text-soft">The shop&#8217;s team sees your question, never who you are. Gone after 30 days.</p>
    </Sheet>)
}

/** On a place page. Your question while it is open, else the way to ask one, else nothing at all. */
export function AskButton({ place, page, className = '' }) {
  const { need, setSheet, nav, uid } = useApp(), [s, setS] = useState(null), mine = useMyAsk(uid ? place : null)
  useEvery(async () => setS(await askState(place)), 60000, place.id)
  if (!flagsNow().ask) return null
  if (mine && mine.place.id === place.id) { put(mine.place); const wait = mine.state === 'open'; return <button type="button" data-testid="ask-open" className={`aq aq-mine ${className}`} onClick={() => nav(`/ask/${mine.id}`)}><span className="aq-ic" aria-hidden>{wait ? <Dots /> : <Icon.Check size={24} />}</span><span className="flex-1 min-w-0"><span className="block display text-t3">{wait ? 'Waiting for them' : 'They answered'}</span><span className="block mt-0.5 text-cap font-semibold">{mine.lines.at(-1)?.body}</span></span><Icon.ChevronRight size={20} className="shrink-0" /></button> }
  if (!s?.on) return null
  return <button type="button" data-testid="ask" className={`aq ${className}`} onClick={() => { const x = { type: 'ask', place, page, state: s }; if (!need(`ask ${place.name}`, 'setSheet', x)) setSheet(x) }}><span className="aq-ic" aria-hidden><Icon.Chat size={24} /></span><span className="flex-1 min-w-0"><span className="block display text-t3">Ask them</span><span className="block mt-0.5 text-cap font-semibold text-soft">{s.tables === false ? 'Is a dish on today?' : 'A table, the wait, a dish'}{s.mins ? `. ${speedSay(s).replace('They usually answer in', 'Usually')}` : ''}</span></span><Icon.ChevronRight size={20} className="shrink-0 text-muted" /></button>
}
/** For the bar over the tabs (Dock.jsx): what you wait for anywhere, or null. { id, place, waiting, text } */
/** Tells the shell about an open question, so it can hold a bar for it. Draws nothing. */
export function AskWatch({ onAsk }) { const a = useAskBar(), k = a ? a.id + a.text : ''; useEffect(() => { onAsk(a) }, [k]); return null } // eslint-disable-line react-hooks/exhaustive-deps
export function useAskBar() { const { uid } = useApp(), a = useMyAsk(null); return uid && a ? { id: a.id, place: put(a.place), waiting: a.state === 'open', text: a.state === 'open' ? 'Waiting for an answer' : a.lines.at(-1)?.body } : null }
