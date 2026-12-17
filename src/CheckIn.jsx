// CheckIn.jsx — /checkin (Scanner) and /checkin/done/:placeId (CheckedIn). Owner: check-in builder.
// STUB: no camera yet. The builder adds the camera (getUserMedia + jsqr, installed) and the location check.
// Flow: read code -> api.placeByQr(code) -> store.checkIn(placeId) -> nav(`/checkin/done/${id}`, { replace: true }).
import { useState } from 'react'
import { useApp } from './store'
import { RESTAURANTS, placeByQr } from './api'
import { Icon, Button, ShopFront, DealTicket, Signoff, PlaceName, StatusTag, stamp, possessive } from './ui'

export function Scanner() {
  const { back, checkIn, nav, say, visited } = useApp()
  const [code, setCode] = useState('')
  const go = async id => {
    const res = await checkIn(id)
    if (!res.ok && res.reason !== 'today') { say(res.message); return }
    if (!res.ok) say(res.message)
    nav(`/checkin/done/${id}`, { replace: true })
  }
  const submit = () => { const p = placeByQr(code); if (!p) { say('That code is not a ScrollBite place'); return } go(p.id) }
  return (
    <div className="min-h-full flex flex-col px-5 pb-8" data-testid="scanner">
      <div className="h-[60px] flex items-center -ml-3"><button onClick={back} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={22} /></button></div>
      <h1 className="display text-t2">Check in</h1>
      <p className="text-ui text-soft mt-1">Scan the QR code on the counter card.</p>
      <div className="mt-5 aspect-square max-h-[300px] w-full rounded-lg bg-surface grid place-items-center text-center px-8 text-cap text-muted">Camera scanner comes here</div>
      <form className="mt-4 flex gap-2" onSubmit={e => { e.preventDefault(); submit() }}>
        <input value={code} onChange={e => setCode(e.target.value)} placeholder="Or type the code, e.g. SB-SLICE-7F3K" aria-label="Counter code" autoCapitalize="characters" className="field flex-1 min-w-0 h-11 rounded-md px-3.5 text-ui outline-none" />
        <Button size="md" type="submit">Check in</Button>
      </form>
      <div className="mt-6 eyebrow">Prototype: pick a place</div>
      <p className="text-cap text-muted mt-1">No shop has a real code yet, so you can check in here to test.</p>
      <ul className="mt-2 divide-y divide-hair">{RESTAURANTS.map(p => (
        <li key={p.id}><button onClick={() => go(p.id)} className="w-full min-h-[52px] flex items-center justify-between gap-3 text-left">
          <span className="text-ui font-semibold">{p.name}</span><StatusTag visited={visited(p.id)} size="sm" />
        </button></li>))}</ul>
    </div>)
}

export function CheckedIn({ place: p }) {
  const { go, nav, lastVisit, activeDeal } = useApp()
  const at = lastVisit(p.id), deal = activeDeal(p.id)
  if (!at) return (
    <div className="min-h-full grid place-items-center text-center px-8"><div>
      <h1 className="display text-t3">Not checked in yet</h1><p className="text-ui text-soft mt-2">Scan the code at {possessive(p.name)} counter to check in.</p>
      <Button className="mt-5" icon={<Icon.Scan size={20} />} onClick={() => nav('/checkin', { replace: true })}>Check in</Button></div></div>)
  return (
    <div className="min-h-full flex flex-col items-center px-5 pb-[max(30px,env(safe-area-inset-bottom))]" data-testid="checked-in">
      <div className="self-start h-[60px] flex items-center -ml-3"><button onClick={() => go('watch')} aria-label="Close" className="w-11 h-11 grid place-items-center"><Icon.Close size={22} /></button></div>
      <ShopFront place={p} lit animate width={255} />
      <div className="mt-5 flex items-center gap-2 text-[14px] font-semibold text-soft fade-up"><span className="w-[18px] h-[18px] rounded-full bg-gold grid place-items-center text-on-gold"><Icon.Check size={12} /></span>You're checked in</div>
      <PlaceName place={p} size="md" className="mt-2.5 text-center !text-[30px]" />
      <div className="mt-1.5 text-[14px] text-muted">{stamp(at)} · {p.street}</div>
      <Signoff place={p} text={p.welcome} size={24} className="mt-2 text-center" />
      {deal && <DealTicket place={p} variant="live" endsAt={deal.endsAt} className="mt-6 w-full" />}
      <div className="mt-auto pt-6 w-full">
        <div className="text-center text-cap text-muted">Your clip shows up on {possessive(p.name)} page</div>
        <div className="mt-3.5 flex gap-2.5">
          <Button className="flex-1" icon={<Icon.Video size={22} />} onClick={() => nav(`/create/${p.id}`)}>Post a clip</Button>
          <Button variant="outline" className="w-28" onClick={() => go('watch')}>Done</Button>
        </div>
      </div>
    </div>)
}
