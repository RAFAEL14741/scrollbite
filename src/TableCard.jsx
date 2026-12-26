// TableCard.jsx — /at#code: the small card on the table. "Not sure what to get?" The dishes come first and need no account. Then the visit is kept:
// members check in with one tap (or by themselves), somebody without an account can join right there and the check-in follows.
import { useEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { hashKey } from './router'
import { put } from './places'
import { isDemo } from './demo'
import { cardOpen } from './db/visits'
import { cutOf } from './cuts'
import { useDishes, useDishesReady } from './dishes'
import { useFrame } from './fit'
import { tick } from './fx'
import { useCheck, CheckNote } from './CheckIn'
import { isApp, isIOS } from './Install'
import { Icon, Bite, BigName, Bone, Food, TopBar, toneOfFood, useBar } from './ui'
import './going.css'

let kept = null // { code, p } of the card you opened: a way back inside the app does not count it twice
export default function TableCard() {
  const { go, openKey, setP } = useApp(), code = useRef(hashKey()), [st, setSt] = useState(() => (kept && (!code.current || kept.code === code.current) ? { state: 'ok', p: kept.p } : { state: 'busy' }))
  const open = async () => {
    setSt({ state: 'busy' }); if (!code.current) { setSt({ state: 'gone' }); return }
    const r = await cardOpen(code.current); if (!r.ok) { setSt({ state: r.reason }); return }
    const p = await openKey(r.osm_id ? r.osm_id.replace('/', '-') : r.place_id).catch(() => null) || put({ id: r.place_id, osm_id: r.osm_id, name: r.name }); kept = { code: code.current, p }; if (!isDemo(p)) setP('table', { key: p.key, id: p.id, at: Date.now() }); setSt({ state: 'ok', p })
  }
  useEffect(() => { if (st.state === 'busy') open() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = () => { const k = hashKey(); if (k && k !== code.current) { code.current = k; open() } }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, []) // eslint-disable-line react-hooks/exhaustive-deps -- another card, same tab
  if (st.state === 'ok') return <Table key={st.p.key} p={st.p} />
  return (
    <div className="on-food min-h-full flex flex-col" style={toneOfFood('toast')} data-testid="table-card" data-state={st.state}><TopBar light onClose={() => go('watch')} />
      <div className="relative z-10 px-5 pt-1 flex-1">{st.state === 'busy' ? <div role="status" aria-label="Opening the card"><Bone className="h-8 w-40 !bg-white/40" /><Bone className="h-16 w-4/5 mt-3 !bg-white/40" /></div>
        : <><BigName name={st.state === 'network' ? 'No connection' : 'This card is off'} max={76} lines={2} /><p className="mt-3 text-body font-semibold max-w-[300px]">{st.state === 'network' ? 'The dishes come as soon as your phone has signal.' : 'Ask at the counter what is good. Or look around on ScrollBite.'}</p></>}</div>
      <div aria-hidden className="relative h-[240px] overflow-x-clip"><Food id="toast" px={290} eager shadow className="absolute -right-12 bottom-0" /></div>
      {st.state !== 'busy' && <div className="px-5 pb-[max(18px,env(safe-area-inset-bottom))]">{st.state === 'network' ? <Bite onClick={open}>Try again</Bite> : <Bite onClick={() => go('watch')}>Look around</Bite>}</div>}
    </div>)
}
function Table({ p }) {
  const { uid, guest: out, need, doCheckIn, go, nav, lastVisit, stay, setStay, phone, feed, load } = useApp(), guest = out && !isDemo(p), list = useDishes(p), ready = useDishesReady(p), c = cutOf(p), f = useFrame(), { busy, say, stop } = useCheck(p), at = lastVisit(p), today = !!at && new Date(at).toDateString() === new Date().toDateString(), got = stay[p.key]?.dish || ''
  useBar(c.tone[0])
  // "Check me in when I open the app there": the card is the clearest sign there is. The server still looks at the position.
  const auto = useRef(false); useEffect(() => { if (uid && phone.autoHere && phone.loc && !today && !auto.current) { auto.current = true; doCheckIn(p, { open: false }) } }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="min-h-full flex flex-col bg-white overflow-x-clip" style={toneOfFood(c.id)} data-testid="table-card" data-state="ok">
      <header className="on-food relative shrink-0 pb-7"><TopBar light onClose={() => go('watch')} /><div className="relative wide:max-w-[640px] wide:mx-auto">
        <div className="relative z-10 px-5"><p className="human text-say2">{list.length ? 'Not sure what to get at' : 'You are at'}</p><BigName name={p.name + (list.length ? '?' : '')} max={64} lines={3} width={Math.min(f, 480) - 150} className="mt-0.5" /></div>
        <Food id={c.id} px={f < 360 ? 140 : 168} eager shadow rotate={7} className="absolute -right-7 wide:right-2 bottom-[-50px] z-10" /></div></header>
      <div className="flex-1 px-5 pt-8 pb-4 w-full max-w-[640px] mx-auto">
        {list.length ? <><p className="text-ui font-semibold text-soft">{list.every(d => d.films) ? 'Filmed by people who ate here.' : list.some(d => d.films) ? 'From the menu, and from people who ate here.' : 'From their menu.'} Tap the one you are getting.</p>
          <ul className="table-grid" data-n={Math.min(3, list.length)}>{list.map(d => { const on = got === d.name; return <li key={d.name}><button type="button" aria-pressed={on} aria-label={`${d.name}${on ? ', you are getting this' : ''}`} onClick={() => { tick(); setStay(p, { dish: on ? '' : d.name }) }} className="eat"><span className="eat-pic">{d.photo ? <img src={d.photo} alt="" decoding="async" /> : <span className="absolute inset-0 grid place-items-center bg-gold"><Food id={c.id} px={120} /></span>}</span>{on && <span aria-hidden className="eat-ok"><Icon.Check size={18} /></span>}<span className="eat-name display !text-[20px] !leading-[23px] !font-normal">{d.name}</span></button></li> })}</ul></>
          : !ready || (!isDemo(p) && !feed && load.state !== 'error') ? <div role="status" aria-label="Getting the dishes"><Bone className="h-8 w-3/5" /><Bone className="h-32 w-full mt-4" /></div>
          : <>{(feed || isDemo(p)) && <p className="human text-say max-w-[320px]">Nobody has filmed a dish here yet.</p>}<p className="mt-3 text-body max-w-[320px]">Yours could be what the next table looks at.</p></>}
        <p className="mt-7 text-cap font-medium text-soft">Nobody pays to be on this list.</p>
      </div>
      <div className="here-foot w-full max-w-[640px] mx-auto">
        <CheckNote check={stop} onSignIn={() => nav('/signin')} className="mb-3" />
        {guest ? <><Bite icon={<Icon.Here />} sub={got ? `Keep the ${got} in your list` : 'Keep it in your list'} onClick={() => need('keep this meal', 'doCheckIn', p)}>I&#8217;m here</Bite>{isIOS && !isApp() && <p className="mt-2 text-cap font-medium text-soft">ScrollBite on your Home Screen? Open it there. It knows you are here.</p>}</>
          : today ? <Bite icon={<Icon.Camera />} sub={got ? `${got}, before the first bite` : 'Before the first bite'} onClick={() => nav(`/create/${p.key}`)}>Film it when it lands</Bite>
          : <Bite icon={<Icon.Here />} busy={busy} sub={say || undefined} onClick={() => doCheckIn(p)}>I&#8217;m here</Bite>}
      </div>
    </div>)
}
