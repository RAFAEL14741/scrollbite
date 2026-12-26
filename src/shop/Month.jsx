// Month.jsx — /shop/:key/month, for owners. One page a careful owner believes and shows to a brother: how many came, how many for the first time, how we
// know, what brought them, week by week, and where they stand on the free ten. No comparison we made up, no money we guessed.
import { useState } from 'react'
import { useApp } from '../store'
import { fileUrl } from '../db'
import { isPractice } from '../demo'
import { useEvery } from '../db/ask'
import { addMonth, monthName, people, shopMonth, span, standing } from '../db/month'
import { cardPage, checkCard, costs, shopBilling, startCard, stopPaying, TERMS } from '../db/billing'
import { cutOf } from '../cuts'
import { Bite, Bone, Button, Failed, Food, FoodTile, Icon, IconButton } from '../ui'
import Paper from './Paper'
import Pop from './Pop'
import { drawMonth, printPicture, savePicture } from './print'
import { Plate } from './icons'
import '../month.css'

const DAY = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], kept = new Map(), nowMonth = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }).slice(0, 8) + '01'
export const HOW = 'We count a person when their phone says it is within 330 feet of your door, once a day. Your own team is not counted. Some people forget to check in, so this is the least we can say.'
/** The one busy evening worth a sentence, only from 10 people up (the server sends nothing before). */
const busiest = days => { if (!days?.length) return ''; const s = [...days].sort((a, b) => b.n - a.n); return s[0].n >= 3 && s[0].n > (s[1]?.n || 0) ? `${DAY[s[0].d]} ${s[0].dinner ? 'evenings' : 'during the day'} brought the most: ${s[0].n}.` : '' }

function Weeks({ m }) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), when = w => span(w.from, w.to > today ? today : w.to), max = Math.max(1, ...m.weeks.map(w => w.came)), twice = m.weeks.reduce((n, w) => n + w.came, 0) > m.guests
  return <><ul className="mo-weeks">{m.weeks.map(w => <li key={w.from} aria-label={`${when(w)}: ${people(w.came)}, ${w.new} new`}><span className="mo-when">{when(w)}</span><span className="mo-bar" aria-hidden><i style={{ width: `${w.came / max * 100}%` }}><b style={{ width: `${w.came ? w.new / w.came * 100 : 0}%` }} /></i></span><span className="mo-num"><b className="display">{w.came}</b>{w.new > 0 && <small>{w.new} new</small>}</span></li>)}</ul>
    <p className="mt-2 text-cap font-medium text-soft"><i className="mo-key" aria-hidden /> For the first time.{twice ? ' Somebody who came in two weeks is in both.' : ''}</p></>
}
/** What they spend is the owner's number. It stays on this phone. */
function Ticket({ m, id }) {
  const K = 'sb-ticket-' + id, [v, setV] = useState(() => { try { return localStorage.getItem(K) || '' } catch { return '' } }), n = parseFloat(v), ok = Number.isFinite(n) && n > 0 && n < 1000
  return <div className="mo-ticket"><label className="flex items-center gap-3"><span className="flex-1 text-ui font-bold">What does one person spend at your place?</span><span className="field flex items-center w-[104px] px-4"><span className="font-bold mr-1">$</span><input inputMode="decimal" maxLength={6} value={v} aria-label="Dollars per person" onChange={e => { const x = e.target.value.replace(/[^\d.]/g, ''); setV(x); try { localStorage.setItem(K, x) } catch { /* only for now */ } }} className="w-full min-w-0 h-12 bg-transparent outline-none" /></span></label>{ok && m.guests > 0 && <p className="mt-2 text-body" role="status">{people(m.guests)} at ${v} is <b>${Math.round(n * m.guests).toLocaleString('en-US')}</b>. Your number, our count. It stays on this phone.</p>}</div>
}

/** What it costs. With the switch "pay" on, a shop that Rafael asked can say yes and save a card here, and stop here. */
function Money({ m, place }) {
  const { say, setSheet } = useApp(), [b, set] = useState(null), [busy, setBusy] = useState(''), key = place.key || (place.osm_id ? place.osm_id.replace('/', '-') : place.id)
  const load = async () => { let x = await shopBilling(place); if (x?.pending && (await checkCard(place)).saved) x = await shopBilling(place); if (x !== undefined) set(x) }
  useEvery(load, 60000, place.id)
  const leave = async (k, f) => { setBusy(k); const r = await f(place, key); if (r.ok && r.url) location.assign(r.url); else if (r.ok) await load(); else say(r.say); setBusy('') }
  const c = costs(b), [head, words] = c ? [c.head, c.words] : standing(b ? { ...m, state: b.state } : m)
  const yes = () => setSheet({ type: 'sure', title: 'Pay $49 a month?', text: `${TERMS} Next you save a card on Stripe\u2019s page. That costs nothing today.`, yes: 'Yes, add a card', no: 'Not now', onYes: () => leave('yes', startCard) })
  const stop = () => setSheet({ type: 'sure', title: 'Stop paying?', text: 'From now on no new bill is made. A bill you already got stays. Your page, your clips and your place in the lists stay the same.', yes: 'Stop paying', no: 'Go on', onYes: async () => { const r = await stopPaying(place); if (r.ok) await load(); say(r.ok ? 'You stopped' : r.say) } })
  return <section data-testid="standing"><h2 className="display text-t3">What it costs</h2><p className="mt-2 text-body font-bold">{head}</p><p className="mt-1 text-body">{words}</p>
    {c?.bad && <p className="mt-3 text-body font-bold text-danger" role="status">{c.bad}</p>}{c?.card && <p className="mt-3 text-body font-semibold">{c.card}</p>}{c?.no && <p className="mt-2 text-body">{c.no}</p>}
    <p className="mt-2 text-ui text-soft">Paying never moves you up. Nobody can pay for that.</p>
    {c && <div className="mo-pay">{c.yes && <Button variant="outline" busy={busy === 'yes'} onClick={yes}>{c.yes}</Button>}{c.open && <Button variant="outline" busy={busy === 'open'} onClick={() => leave('open', cardPage)}>Card and bills</Button>}{c.stop && <Button variant="text" onClick={stop}>Stop paying</Button>}</div>}</section>
}

export default function Month({ place, page, owner }) {
  const { say } = useApp(), play = isPractice(place), first = nowMonth(), [at, setAt] = useState(first), key = place.id + at, [m, set] = useState(kept.get(key)), [bad, setBad] = useState(false), [paper, setPaper] = useState(false), [busy, setBusy] = useState('')
  useEvery(async () => { if (!owner) return; const k = kept.get(key); set(k); try { const x = await shopMonth(place, at); kept.set(key, x); set(x); setBad(false) } catch { if (!k) setBad(true) } }, 60000, key)
  if (!owner) return <p className="px-5 py-10 human text-say2">The month is for the owner.</p>
  const name = monthName(at), year = at.slice(0, 4), move = n => { const x = addMonth(at, n); set(kept.get(place.id + x)); setAt(x) }, floor = m?.first_month || at, n = m?.guests
  const picture = async how => { setBusy(how); try { const c = document.createElement('canvas'); await drawMonth(c, { place, page, m: { month: name, year, guests: n, new: m.new, how: play ? 'Practice, with sample numbers. This shop is made up and nobody really came.' : HOW } }); if (how === 'print') await printPicture(c, [148, 185]); else if (await savePicture(c, `${name.toLowerCase()}-${year}.png`) === 'saved') say('It is in your downloads') } catch { say('The picture could not be made. Try again.') } finally { setBusy('') } }
  return (
    <div className="mo" data-testid="month">
      <section className="on-food mo-top">
        <div className="mo-nav"><IconButton label="The month before" disabled={!m || at <= floor} onClick={() => move(-1)}><Icon.Back size={22} /></IconButton><h1 className="human text-say">{name}{year !== first.slice(0, 4) ? ` ${year}` : ''}</h1><IconButton label="The month after" disabled={at >= first} onClick={() => move(1)}><Icon.ChevronRight size={22} /></IconButton></div>
        {bad ? <Failed text="The month could not load." onRetry={() => { setBad(false); setAt(at) }} /> : !m ? <Bone className="h-44 mx-5" /> : <div className="relative px-5"><Food id={cutOf(place).id} px={210} eager shadow rotate={10} className="mo-food" />
          {n ? <div key={at} className="relative word-in"><p className="mo-n display">{n}</p><p className="mo-w display">{n === 1 ? 'person came' : 'people came'}</p><p className="mo-new display">{m.new} for the first time</p>{play && <p className="mt-3 text-ui font-bold" data-testid="sample">Sample numbers. Nobody really came.</p>}</div>
            : <div key={at} className="relative word-in pr-24"><p className="display text-[44px] leading-[1.06] mt-3">Nobody<br />checked in{at === first ? ' yet' : ''}</p><p className="mt-3 text-body font-semibold">A clip of one dish helps most.</p></div>}</div>}
      </section>
      {m && !bad && <div className="mo-body">
        <section><h2 className="display text-t3">How we know</h2><ul className="mo-how"><li>Their phone said it was at your door: within 330 feet, and sure of it.</li><li>One person counts once a day, and is new only once, ever.</li><li>Your own team is never counted.</li><li>{m.first_said > 0 ? `We ask \u201cFirst time here?\u201d ${m.first_yes} of the ${m.first_said} who answered said yes.` : 'We ask \u201cFirst time here?\u201d and believe a no.'}</li>
          {(m.unsure > 0 || m.said > 0) && <li>Left out: {[m.unsure > 0 && `${people(m.unsure)} whose phone was not sure enough`, m.said > 0 && `${m.said} who told us they came, without the phone to show it`].filter(Boolean).join(', and ')}.</li>}<li>A skilled person can fool a phone. We say &#8220;checked by location&#8221;, not &#8220;proof&#8221;.</li></ul></section>
        {n > 0 && <section><h2 className="display text-t3">Week by week</h2><Weeks m={m} />{m.back > 0 && <p className="mt-3 text-body font-semibold">{m.back} of the {n} had been here before with us and came back.</p>}{busiest(m.days) && <p className="mt-1 text-body font-semibold">{busiest(m.days)}</p>}</section>}
        {m.clips.length > 0 && <section><h2 className="display text-t3">What brought them</h2><p className="mt-1 text-ui text-soft">{m.via ? `${m.via} of the ${n} watched a clip from here in the week before they came.` : 'Clips they watched in the week before they came.'}</p>
          <ul className="mo-clips">{m.clips.map(c => <li key={c.clip_id}><FoodTile place={place} cover={fileUrl('clips', c.poster_path || (c.kind === 'image' ? c.media_path : null))} big className="!rounded-md w-full aspect-[3/4]" /><p className="mt-2">{c.n && <b className="display text-t3">{c.n}</b>}<span>{c.dish || (c.as_shop ? 'Your clip' : 'A guest\u2019s clip')}</span></p></li>)}</ul>
          {m.clips.some(c => !c.n) && <p className="mt-2 text-cap font-medium text-soft">A clip shows its number from three people up, so nobody can be picked out.</p>}</section>}
        <Money m={m} place={place} />
        {n > 0 && <section><Ticket m={m} id={place.id} /></section>}
        <section className="grid gap-3">{n > 0 && <><Bite busy={busy === 'save'} icon={<Icon.Share />} onClick={() => picture('save')}>Share this month</Bite><Button full variant="outline" busy={busy === 'print'} onClick={() => picture('print')}>Print it for the wall</Button></>}
          <button type="button" className="tn-slab !shadow-none !min-h-[76px]" onClick={() => setPaper(true)}><span className="tn-ic" aria-hidden><Plate size={26} /></span><span className="flex-1"><span className="tn-word !text-[22px]">A card for your tables</span><span className="tn-sub">People see your dishes and check in more</span></span><Icon.ChevronRight size={20} /></button></section>
      </div>}
      {paper && <Pop onClose={() => setPaper(false)}>{close => <Paper place={place} page={page} onClose={close} />}</Pop>}
    </div>)
}
