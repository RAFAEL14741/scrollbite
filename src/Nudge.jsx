// Nudge.jsx — the one card that may come up by itself, over the tabs, never over a page or a sheet. One at a time, each thing once:
//   1. you are at the place you were heading to (and did not ask to be checked in by itself): I'm here
//   2. a trip that should be over: "Did you make it?" once, the next time the app opens
//   3. you ate somewhere half an hour ago or more: the stars, once
//   4. no trip, but you surely stand in a known place: "See what to get", once a day
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useApp } from './store'
import { cut, cutOf, shape } from './cuts'
import { useFrame } from './fit'
import { reduced, tick, velocity } from './fx'
import { run, EASE } from './motion'
import { Bite, BigName, Button, Dots, Icon, toneOfFood } from './kit'
import './going.css'

const GONE = new Set() // put away in this visit
const day = () => new Date().toDateString()

export default function Nudge({ quiet }) {
  const app = useApp(), { trip, tripNear, sure, stay, rateDue, phone, check, load, guest, tab } = app
  const pick = (() => {
    if (load.state !== 'ok' && !guest) return null
    if (tripNear && stay[trip.place.key]?.no !== day() && !(!guest && phone.autoHere && tripNear === 'door')) return { kind: 'here', p: trip.place }
    if (trip?.phase === 'ask' && !tripNear) return { kind: 'made', p: trip.place }
    if (!trip && rateDue && !guest) return { kind: 'rate', p: rateDue }
    if (!trip && sure && phone.autoHere !== 'any' && stay[sure.key]?.saw !== day() && (tab === 'watch' || tab === 'discover')) return { kind: 'at', p: sure }
    return null
  })()
  const id = pick && `${pick.kind} ${pick.p.key} ${day()}`, [, again] = useState(0), [ready, setReady] = useState(false)
  useEffect(() => { const t = setTimeout(() => setReady(true), 1100); return () => clearTimeout(t) }, []) // the clip first
  // The answer to "How was it?" may still be on the card when its reason is gone (it was saved): hold it until it is put away.
  const held = useRef(null), was = held.current; if (was?.kind === 'made' && (trip?.place.key !== was.p.key || trip.phase !== 'ask')) held.current = null // that trip is over, or another one began
  if (pick && !GONE.has(id)) held.current = held.current?.keep ? held.current : { ...pick, id }; else if (!held.current?.keep) held.current = null
  const x = held.current; if (!x || quiet || !ready || (check.key && x.kind !== 'here')) return null
  return <Card key={x.id} x={x} onKeep={() => { x.keep = true }} onGone={() => { GONE.add(x.id); held.current = null; again(n => n + 1) }} />
}

function Card({ x, onGone, onKeep }) {
  const { kind, p } = x, app = useApp(), { nav, doCheckIn, closeTrip, setP, setStay, setSheet, phone, say, check, rate, trip, guest, log } = app, mine = trip?.place.key === p.key
  const box = useRef(null), food = useRef(null), g = useRef(null), c = cutOf(p), W = Math.min(useFrame(), 464) - 24, [w, h] = shape(c.id), k = 132 / Math.max(w, h), busy = check.key === p.key && ['working', 'slow', 'slower'].includes(check.state)
  useLayoutEffect(() => {
    run(box.current, [{ transform: 'translateY(calc(100% + 60px))' }, { transform: 'none' }], { duration: 460, easing: EASE.drawer, id: 'nudge-in' })
    run(food.current, [{ transform: 'translateY(26px) rotate(-14deg) scale(.7)', opacity: 0 }, { transform: 'translateY(-7px) rotate(3deg) scale(1.03)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 220, easing: EASE.out, fill: 'backwards', id: 'nudge-food' })
  }, [])
  // Shown = asked: the next time the app opens it does not come back.
  useEffect(() => { if (kind === 'made') setP('trip', o => (o?.place.key === p.key && !o.asked ? { ...o, asked: Date.now() } : o)); if (kind === 'rate') setStay(p, { asked: true }); if (kind === 'at') setStay(p, { saw: day() }); if (kind !== 'here') onKeep() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const away = then => { const a = reduced() ? null : box.current?.animate([{ transform: box.current.style.transform || 'none' }, { transform: 'translateY(calc(100% + 60px))' }], { duration: 230, easing: 'cubic-bezier(.3,0,.8,.15)', fill: 'forwards' }); const end = () => { onGone(); then?.() }; if (a) a.onfinish = end; else end() }
  const down = e => { if (e.target.closest('button,a,[role=radio]')) return; g.current = { y: e.clientY, s: [[performance.now(), e.clientY]] }; e.currentTarget.setPointerCapture?.(e.pointerId) }
  const move = e => { const s = g.current; if (!s) return; s.s.push([performance.now(), e.clientY]); const y = Math.max(0, e.clientY - s.y); box.current.style.transform = `translateY(${y}px)` }
  const up = e => { const s = g.current; g.current = null; if (!s) return; if (e.clientY - s.y > 60 || velocity(s.s) > 0.4) { no(); return } box.current.style.transform = '' }
  const no = () => away(kind === 'made' ? () => { if (mine) closeTrip(false) } : kind === 'here' ? () => setStay(p, { no: day() }) : undefined)
  // Not store.jsx imHere: that one only opens the list when the trip is older than 90 minutes. When it cannot, the route page says why.
  const here = async () => { if (busy) return; log('im_here', p); const r = await doCheckIn(p); if (!r.ok && !['guest', 'busy'].includes(r.state)) nav(`/go/${p.key}`) }
  const yes = () => away(() => { if (!mine) return; closeTrip(true); if (guest) return; if (phone.autoHere === null) setSheet({ type: 'autohere', place: p, after: true }); else say('Good. Open it there next time and it counts.') })
  const T = { here: 'You made it to', made: 'Did you make it to', rate: 'How was', at: 'Looks like you are at' }[kind]
  return (
    <section ref={box} className="nudge" data-float data-testid="nudge" data-kind={kind} aria-label={`${T} ${p.name}`} style={toneOfFood(c.id)} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <img ref={food} src={cut(c.id, 'm')} alt="" aria-hidden width={Math.round(w * k)} height={Math.round(h * k)} className="nudge-food food-shadow" style={{ width: Math.round(w * k), height: Math.round(h * k) }} draggable={false} />
      <div className="on-food" style={{ background: 'none' }}>
        <p className="human text-say2">{T}</p>
        <div className="mt-0.5 min-h-[44px] flex items-end"><BigName as="h2" name={p.name + (kind === 'made' || kind === 'rate' ? '?' : '')} max={42} lines={2} width={W - 32 - 104} /></div>
        {kind === 'rate' ? <Stars p={p} rate={rate} onDone={away} />
          : kind === 'made' ? <Bite className="mt-3.5" icon={<Icon.Check />} onClick={yes}>Yes, I went</Bite>
          : kind === 'here' ? <Bite className="mt-3.5" icon={<Icon.Here />} busy={busy} sub={busy ? check.text || undefined : 'See what to get'} aria-label={`I\u2019m here, check in at ${p.name}`} onClick={here}>I&#8217;m here</Bite>
          : <Bite className="mt-3.5" onClick={() => away(() => nav(`/checkin/done/${p.key}`))}>See what to get</Bite>}
        <div className="flex justify-center"><Button variant="text" onClick={no} className="px-4 !no-underline">{kind === 'made' ? 'Not this time' : 'Not now'}</Button></div>
      </div>
    </section>)
}

/** Five stars, one tap saves. Then one small question, and the card goes. */
function Stars({ p, rate, onDone }) {
  const [n, setN] = useState(0), [done, setDone] = useState(false), { setSheet } = useApp()
  const tap = async v => { tick(); setN(v); if (await rate(p, v)) { setDone(true); setTimeout(() => onDone(() => setSheet({ type: 'review', place: p, more: true })), 650) } else setN(0) }
  return (
    <div role="radiogroup" aria-label={`Your rating for ${p.name}`} className="nudge-stars flex justify-between max-w-[320px]" aria-busy={(!!n && !done) || undefined}>
      {[1, 2, 3, 4, 5].map(i => <button key={i} type="button" role="radio" aria-checked={n === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} disabled={!!n} onClick={() => tap(i)} className="w-14 h-14 grid place-items-center"><Icon.Star key={i <= n ? 'y' : 'n'} size={42} on={i <= n} className={i <= n ? 'pop' : ''} style={i <= n ? { animationDelay: `${i * 35}ms` } : undefined} /></button>)}
      {!!n && !done && <span className="sr-only"><Dots /></span>}
    </div>)
}
