// Sell.jsx: /sell, the way in for people who sell food without a restaurant. See PLAN.md.
import { useCallback, useEffect, useState } from 'react'
import { useApp } from '../store'
import { mySeller, PAPERS } from '../db/sellers.js'
import { flags as askFlags } from '../db/flags'
import { noNet } from '../db'
import { account } from '../quiet/state'
import { Bite, Button, Bone, Icon, BackBtn, Failed } from '../ui'
import { Quiet, Card } from '../quiet/parts'
import Form from './Form'
import Spot from './Spot'
import './sell.css'

export const CITY = 'https://www.phila.gov/services/permits-violations-licenses/get-a-license/business-licenses/food-businesses/'
const NEED = { license: 'The one for your truck, stand or business.', inspection: 'The report from the last visit.', insurance: 'The page with the end date on it.', kitchen: 'Only if you rent a kitchen: they write that you cook there.' }

const Wait = ({ back }) => <div className="pt-[env(safe-area-inset-top)]" aria-busy="true" data-testid="sell-wait"><div className="h-14 px-1.5 flex items-center"><BackBtn onClick={back} /></div><div className="px-5"><Bone className="h-24 w-3/4" /><Bone className="h-52 w-full mt-6" /></div></div>
/** One short answer and one way on. */
const State = ({ id, title, human, food, tone, lines, note, children }) => (
  <Quiet testid={'sell-' + id} title={title} human={human} food={food} tone={tone} max={84}>
    {note && <div className="sell-note !mx-0"><p className="text-cap font-bold">We wrote</p><p className="mt-0.5 text-t4 font-bold [overflow-wrap:anywhere]">{note}</p></div>}
    <div className="mt-7 space-y-3">{lines.map(l => <p key={l} className="text-body font-semibold">{l}</p>)}</div>
    <div className="mt-7">{children}</div>
  </Quiet>)

function Start({ onStart }) {
  return (
    <Quiet testid="sell-start" title={'Sell your\nfood'} human="Cooks, this way" tone="orange" food="burger_2" max={84}>
      <p className="mt-6 text-body font-semibold">Food trucks and carts, pop-ups and market stands, caterers, and cooks who rent a licensed kitchen.</p>
      <Card title="Have these at hand"><ul className="sell-need">{PAPERS.map(p => <li key={p.id}><span aria-hidden className="sell-dot" /><span className="min-w-0"><span className="block text-t4 font-bold">{p.label}</span><span className="block text-cap font-medium text-soft">{NEED[p.id]}</span></span></li>)}</ul></Card>
      <Card title="How it goes"><ol className="sell-need">{['You add your papers, a few short steps.', 'We check each one by hand.', 'You get your page, and say where you are when you are out.'].map((t, n) => <li key={t}><span aria-hidden className="sell-num display">{n + 1}</span><span className="min-w-0 text-body font-semibold">{t}</span></li>)}</ol></Card>
      <section className="sell-note !mx-0 !mt-7" data-testid="no-license"><h2 className="text-t4 font-bold">No license yet?</h2>
        <p className="mt-1 text-ui font-medium">Philadelphia does not allow selling food from a home kitchen. You need a licensed kitchen.</p>
        <a className="btn-text mt-1" href={CITY} target="_blank" rel="noreferrer">The city&#8217;s page for food businesses <Icon.External size={14} /></a></section>
      <div className="q-foot"><Bite icon={<Icon.Arrow />} onClick={onStart}>Start</Bite></div>
    </Quiet>)
}

export default function Sell() {
  const { auth, uid, me, tester, load, refresh, nav, back, need, setSheet } = useApp()
  const a = account.use(uid), [open, setOpen] = useState(undefined), [got, setGot] = useState({ state: 'busy' }), [started, setStarted] = useState(false)
  useEffect(() => { let on = true; askFlags().then(f => on && setOpen(!!f.sellers)); return () => { on = false } }, [uid])
  const get = useCallback(async quiet => {
    if (!quiet) setGot({ state: 'busy' })
    try { const s = await mySeller(); setGot({ state: 'ok', uid, seller: s }) } catch (e) { if (quiet) return; setGot(e.code === 'off' ? { state: 'ok', uid, seller: null, off: true } : { state: 'error', net: noNet(e) }) }
  }, [uid])
  useEffect(() => { setStarted(false); if (uid) get() }, [uid, get])
  // Sent and waiting: an answer may have come while the phone was away.
  useEffect(() => { if (!uid) return undefined; const f = () => document.hidden || get(true); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [uid, get])
  const reload = useCallback(() => get(true), [get])
  const home = (label = 'Back') => <Bite icon={<Icon.Arrow />} onClick={back}>{label}</Bite>

  if (auth === 'loading') return <Wait back={back} />
  if (!uid) return (
    <State id="guest" title={'Sell your\nfood'} human="Cooks, this way" tone="orange" food="burger_2" lines={['For food trucks, pop-ups, caterers and rented kitchens.', 'You send your license and papers. We check them by hand.', 'Then you get your own page, and show on the map when you are out.']}>
      <Bite onClick={() => need('sell your food', 'nav', '/sell')}>Join</Bite><Button variant="text" className="mt-2" onClick={() => nav('/signin')}>I have an account</Button>
    </State>)
  if (tester) return <State id="no" title={'Not on a\ntest one'} tone="butter" food="icetea" lines={['This is a test account, and sellers need a real one.']}><Bite onClick={() => nav('/try')}>Make a real account</Bite></State>
  if (a === undefined) return <Wait back={back} />
  if (a?.birthday && a.adult === false) return <State id="no" title={'18 and\nup'} tone="butter" food="icetea" lines={['Sellers have to be 18 or older.', 'Everything else on ScrollBite is still yours. Come back when you are 18, we would love to have you.']}>{home()}</State>
  if (got.state === 'error' || (!me && load.state === 'error')) return <div className="pt-[env(safe-area-inset-top)]" data-testid="sell-error"><div className="h-14 px-1.5 flex items-center"><BackBtn onClick={back} /></div><Failed text={got.net || !me ? 'No connection. This did not load.' : 'This did not load.'} onRetry={() => { if (!me) refresh(); get() }} /></div>
  if (got.state === 'busy' || got.uid !== uid || open === undefined || !me) return <Wait back={back} />
  const s = got.seller, admin = !!me.is_admin
  if (got.off || (!open && !admin && !s)) return <State id="closed" title={'Not open\nyet'} tone="butter" food="icetea" lines={['Selling on ScrollBite is not open yet.', 'Look again in a while.']}>{home()}</State>
  if (!s && !started) return <Start onStart={() => (a?.birthday === false ? setSheet({ type: 'born' }) : setStarted(true))} />
  if (!s || s.state === 'draft' || s.state === 'fix') return <Form key={s?.state === 'fix' ? 'fix' : 'new'} seller={s} reload={() => get()} onSent={reload} onLeave={s ? back : () => setStarted(false)} />
  if (s.state === 'sent') return <State id="sent" title={'We are\nchecking'} human={s.name} tone="orange" food="pancakes" lines={['We look at your papers by hand.', 'The answer shows up right here.']}>{home('Back to ScrollBite')}</State>
  const talk = <Button variant="text" className="mt-2" onClick={() => setSheet({ type: 'feedback', screen: 'sell' })}>Write to us</Button>
  if (s.state === 'refused') return <State id="refused" title={'Not this\ntime'} human={s.name} tone="butter" food="icetea" note={s.note} lines={['We could not open a page for you.']}>{home()}{talk}</State>
  if (s.state === 'paused') return <State id="paused" title="Paused" human={s.name} tone="butter" food="icetea" note={s.note} lines={['You are off the map for now.']}>{home()}{talk}</State>
  return <Spot seller={s} reload={reload} admin={admin} />
}
