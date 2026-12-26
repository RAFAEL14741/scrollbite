// Tonight.jsx — what a shop opens at 5pm. Read it from two metres: who is on the way, who came, and three switches for one wet thumb.
// Numbers, never names. On a tablet behind the counter it is two columns and the screen stays awake.
import { useEffect, useState } from 'react'
import { useApp } from '../store'
import { isPractice } from '../demo'
import { cutOf } from '../cuts'
import { shopAsk, useEvery } from '../db/ask'
import { shopTonight } from '../db/month'
import { getPage, shopFile } from '../db/shops'
import { useLayout } from '../layout'
import { buzz, tick } from '../fx'
import { Roll } from '../motion'
import { Bone, Failed, Food, FoodTile, Icon } from '../ui'
import Pop from './Pop'
import AskCard from './AskCard'
import { useAsks } from './Answers'
import Close from './Close'
import Special from './Special'
import Guests from './Guests'
import { Clock, Moon, Plate } from './icons'
import { at, Knob, MIN, Slab } from './parts'
import '../tonight.css'

const kept = new Map()
/** The screen of a tablet stays on while this is open. A phone in a pocket may sleep. */
function useAwake(on) { useEffect(() => { if (!on || !navigator.wakeLock) return undefined; let lock, gone = false; const get = () => { if (!document.hidden) navigator.wakeLock.request('screen').then(l => { if (gone) l.release(); else lock = l }, () => {}) }; get(); document.addEventListener('visibilitychange', get); return () => { gone = true; lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', get) } }, [on]) }

/** [[words, how many]]: who arrives when, soonest first. */
export function arrivals(way, now = Date.now()) {
  const m = new Map(); (way || []).forEach(t => { const d = t && Date.parse(t) - now, k = !t ? 'soon' : d < 3 * MIN ? 'now' : at(t); m.set(k, (m.get(k) || 0) + 1) }); return [...m]
}
function Way({ t, food }) {
  const n = t.way?.length || 0, l = arrivals(t.way), first = l.slice(0, 3), rest = l.slice(3).reduce((k, x) => k + x[1], 0), say = ([w, k]) => (w === 'soon' ? (n === k ? 'No times yet' : `${k} without a time`) : w === 'now' ? `${k > 1 ? `${k} ` : ''}any minute` : `${k > 1 ? `${k} at ` : ''}${w}`)
  return (
    <section className="on-food tn-way" aria-label={n ? `${n} on their way: ${l.map(say).join(', ')}` : 'Nobody on the way'} data-testid="way" data-none={!n || undefined}>
      <Food id={food} px={200} eager shadow rotate={10} className="tn-food" />
      {n ? <div className="relative" aria-hidden><p className="human tn-say">On their way</p><p className="tn-n display" data-two={n > 9 || undefined}><Roll v={n} /></p><p className="tn-times display">{first.map(x => <span key={x[0]}>{say(x)}</span>)}{rest > 0 && <span>{rest} later</span>}</p></div>
        : <div className="relative" aria-hidden><p className="human tn-say">Right now</p><p className="tn-nobody display">Nobody on<br />the way yet</p></div>}
    </section>)
}
const Came = ({ t, play }) => (
  <section className="tn-came" data-testid="came">
    <div className="tn-two"><p><b className="display"><Roll v={t.today} /></b><span>came today</span></p><p><b className="display"><Roll v={t.today_new || 0} /></b><span>for the first time</span></p></div>
    <p className="mt-1 text-cap font-medium text-soft">{play ? 'Sample numbers. In a real shop these are people who checked in at your door.' : 'These checked in with us. The month leaves out a phone that was not sure where it was.'}</p>
  </section>)

export default function Tonight({ shop, place, page, owner, go, reload }) {
  const { say, setSheet } = useApp(), wide = useLayout() === 'wide', [t, set] = useState(kept.get(place.id)), [lost, setLost] = useState(null), [pop, setPop] = useState(''), [busy, setBusy] = useState(false), food = cutOf(place).id
  const load = async () => { try { const x = await shopTonight(place); kept.set(place.id, { ...x, got: Date.now() }); set(kept.get(place.id)); setLost(null) } catch (e) { if (e.code === '42501') { kept.delete(place.id); set(undefined); setLost(null); reload(); return } /* taken off the team: nothing of the shop stays on the screen */ setLost(kept.get(place.id)?.got || 0) } }
  useEvery(load, 15000, place.id); useAwake(wide); const flag = !!t?.ask?.flag, [asks, again] = useAsks(place, flag ? 5000 : 0, flag), open = (flag && asks?.filter(a => a.state === 'open')) || []
  const changed = () => Promise.all([load(), getPage(place.id)])
  if (!t) return lost === 0 ? <Failed text="Tonight could not load." onRetry={load} /> : <div className="p-5"><Bone className="h-64 w-full" /><Bone className="h-24 w-full mt-5" /><Bone className="h-24 w-full mt-3" /></div>
  // ---- the hours in words
  const e = t.early, off = `${t.live ? 'Guests see it now. ' : ''}Tomorrow is a normal day.`, gone = e && Date.parse(e.at) <= Date.now(), hours = e?.why === 'kitchen' ? ['Kitchen closed', off, 'off'] : e?.why === 'sold' ? ['Sold out', off, 'off'] : e ? [gone ? 'Closed for today' : `Closing at ${at(e.at)}`, 'Only today. Tomorrow is a normal day.', 'off']
    : t.open === null ? ['Your hours', owner ? 'Not set yet. Closing early works anyway.' : 'The owner has not set them. Closing early works anyway.'] : t.open ? [t.closes ? `Open until ${at(t.closes)}` : 'Open now', 'Close early, kitchen closed, sold out'] : t.opens ? [`Opens at ${at(t.opens)}`, 'Not today? Say so here.'] : ['Closed today', 'Your normal hours']
  const s = t.special, k = t.ask, on = k.on && k.hears && !k.off_until && !k.silent
  const flip = async what => { setBusy(true); const r = await shopAsk(place, what); if (r.ok) { await load(); say({ on: 'Guests can ask you now', tonight: 'No questions until tomorrow' }[what]) } else say(r.reason === 'network' ? 'No connection. Nothing changed.' : 'That did not go through. Tap again.'); setBusy(false) }
  const questions = () => {
    if (busy) return; tick(); buzz(6)
    if (on) { flip('tonight'); return }
    if (!k.on && !owner) { say('Only the owner can turn questions on'); return }
    if (!k.hears) { setSheet({ type: 'notify', shop: { id: place.id, name: shop.name }, onDone: () => flip('on') }); return }
    flip('on')
  }
  const old = k.heard_at && Date.now() - Date.parse(k.heard_at) > 10 * 864e5
  return (
    <div className="tn" data-testid="tonight">
      <h1 className="sr-only">Tonight at {shop.name}</h1>
      <div className="tn-left">
        {lost !== null && <p role="status" className="tn-lost">No connection. These numbers are from {at(lost)}.</p>}
        <Way t={t} food={food} /><Came t={t} play={isPractice(place)} />
      </div>
      <div className="tn-right">
        {open.length > 0 && <section className="tn-asks" aria-label="Questions">
          <AskCard key={open[0].id} a={open[0]} closes={t.closes} now={Date.now()} onDone={() => { again(); load() }} compact />
          {open.length > 1 && <button type="button" className="tn-next" onClick={() => go('answers')}>{open.length - 1} more {open.length === 2 ? 'is' : 'are'} asking<Icon.Arrow size={22} /></button>}
        </section>}
        <section className="tn-slabs" aria-label="Switches for tonight">
          <Slab title={s ? s.title : 'Today\u2019s special'} sub={s ? `Special until ${at(s.ends_at)}` : 'One line or a photo. It ends by itself.'} mood={s ? 'on' : undefined} icon={Plate} art={s?.photo_path ? <FoodTile place={place} cover={shopFile(s.photo_path)} size={60} className="shrink-0" /> : null} onClick={() => setPop('special')} data-testid="special" />
          <Slab title={hours[0]} sub={hours[1]} mood={hours[2]} icon={hours[2] ? Moon : Clock} onClick={() => setPop('close')} data-testid="hours" />
          {k.flag && <Slab title={on ? 'Questions on' : 'Questions off'} sub={on ? 'Table, wait, or a dish' : k.silent ? 'We turned them off: most got no answer. Tap to try again.' : k.off_until ? 'Off for tonight. Tap to turn on.' : 'Guests ask, you answer with one tap'} mood={on ? 'on' : undefined} icon={Icon.Chat} end={<Knob on={on} />} role="switch" aria-checked={!!on} aria-busy={busy || undefined} onClick={questions} data-testid="questions" />}
        </section>
        {k.flag && on && old && <p className="tn-note">Does a phone here still buzz? <button type="button" className="q-inline" onClick={() => setSheet({ type: 'notify', shop: { id: place.id, name: shop.name }, again: true, onDone: load })}>Test it</button></p>}
        {!t.live && <p className="tn-note">{isPractice(place) ? 'Your page is half finished. A photo, a color, one more dish.' : 'Your page is not live yet, so guests do not see any of this.'} {owner && <button type="button" className="q-inline" onClick={() => go('page')}>Finish your page</button>}</p>}
        <Guests t={t} place={place} owner={owner} go={go} reload={load} />
      </div>
      {pop === 'special' && <Pop onClose={() => setPop('')}>{close => <Special t={t} place={place} page={page} onClose={close} onDone={changed} />}</Pop>}
      {pop === 'close' && <Pop onClose={() => setPop('')}>{close => <Close t={t} place={place} owner={owner} onClose={close} onDone={changed} go={go} />}</Pop>}
    </div>)
}
