// Spot.jsx — approved: "Where are you today?" With the phone's location on it is two taps: the location, then "I'm open here".
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../store'
import { setSpot, endSpot } from '../db/sellers.js'
import { myShops } from '../db/shops'
import { PlaceMap } from '../Map'
import { areaSpot, outOfTown } from '../places'
import { tick, success } from '../fx'
import { Bite, Button, Field, Icon, Segmented } from '../ui'
import { Quiet, Card, Row, Note } from '../quiet/parts'
import Renew from './Renew'
import { when, say } from './words'

const pad = n => String(n).padStart(2, '0'), hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`, local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hm(d)}`
const inHours = h => { const d = new Date(Date.now() + h * 36e5); d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0); return d }
/** The first time after `from` that reads hh:mm. */
const after = (from, t) => { const [h, m] = t.split(':').map(Number), d = new Date(from); d.setHours(h, m, 0, 0); if (d <= from) d.setDate(d.getDate() + 1); return d }
const WHY = { place: 'That spot did not work. It has to be in Philadelphia, with no phone number or web address in the street.', time: 'Check the times. A spot lasts 14 hours at most and starts within two weeks.', expired: 'One of your papers has run out. Send us the new one first.', state: 'Your page is not open for spots right now.' }

export default function Spot({ seller, reload, admin }) {
  const { uid, phone, gps, findMe, nav, say: toast, gpsState } = useApp()
  const spot = seller.spot && Date.parse(seller.spot.until) > Date.now() ? seller.spot : null, later = spot && Date.parse(spot.from) > Date.now() + 6e4
  const [change, setChange] = useState(false), [pos, setPos] = useState(null), [mapAt, setMapAt] = useState(null), [fit, setFit] = useState(0), [street, setStreet] = useState(seller.spot?.street || '')
  const [start, setStart] = useState('now'), [from, setFrom] = useState(() => local(inHours(1))), [until, setUntil] = useState(() => hm(inHours(4))), [busy, setBusy] = useState(false), [finding, setFinding] = useState(false), [err, setErr] = useState('')
  const here = useRef(true), [, tock] = useState(0), touched = useRef(false)
  useEffect(() => { here.current = true; const t = setInterval(() => tock(n => n + 1), 30000); if (uid) myShops(uid, true); return () => { here.current = false; clearInterval(t) } }, [uid])
  const forming = !spot || change
  const put = g => { setPos({ lat: g.lat, lng: g.lng }); setMapAt({ lat: g.lat, lng: g.lng }); setFit(n => n + 1) }
  // Location already on: the spot is there before they ask.
  useEffect(() => { if (!forming || !phone.loc || touched.current) return; findMe({ quiet: true, fresh: true }).then(g => { if (g && here.current && !touched.current) put(g) }, () => {}) }, [forming]) // eslint-disable-line react-hooks/exhaustive-deps
  const locate = async () => {
    touched.current = true; setErr(''); setFinding(true)
    try { const g = await findMe({ fresh: true }); if (here.current) put(g) } catch (e) { if (here.current) setErr(e.code === 'denied' ? 'Location is off for ScrollBite. Put a pin on the map instead.' : 'Your phone could not find you. Put a pin on the map instead.') } finally { if (here.current) setFinding(false) }
  }
  const pin = () => { touched.current = true; tick(); setErr(''); const a = pos || gps || areaSpot(phone.area); setMapAt({ lat: a.lat, lng: a.lng }) }
  const open = async () => {
    if (busy) return
    if (outOfTown(pos)) { setErr(WHY.place); return }
    const a = start === 'now' ? new Date() : new Date(from)
    if (Number.isNaN(+a) || (start === 'later' && a < new Date(Date.now() - 6e4))) { setErr('Pick a start time that is still ahead.'); return }
    if (!until) { setErr('Say until when you are there.'); return }
    const b = after(a, until)
    setBusy(true); setErr('')
    const r = await setSpot({ lat: pos.lat, lng: pos.lng, street: street.trim(), from: a.toISOString(), until: b.toISOString() })
    if (!here.current) return
    if (!r.ok) { setBusy(false); setErr(r.reason === 'network' ? 'No connection. You are not on the map yet. Try again.' : WHY[r.reason] || say(r)); return }
    await reload(); if (!here.current) return; setBusy(false); setChange(false); success()
  }
  const close = async () => {
    if (busy) return; setBusy(true); setErr('')
    const r = await endSpot()
    if (!here.current) return
    if (!r.ok) { setBusy(false); setErr(r.reason === 'network' ? 'No connection. You are still showing. Try again.' : say(r)); return }
    touched.current = false; setPos(null); setMapAt(null); await reload(); if (!here.current) return; setBusy(false); toast(later ? 'Cancelled' : 'You are closed')
  }
  return (
    <Quiet testid="sell-spot" tone="orange" human={seller.name} title={spot && !change ? (later ? 'You are\nset' : 'You are\nopen') : 'Where are\nyou today?'} max={64}>
      <Renew seller={seller} uid={uid} reload={reload} />
      {!forming ? <>
        <section className="sell-live" data-testid="live">
          <p className="flex items-center gap-2 text-ui font-bold">{!later && <span aria-hidden className="w-2.5 h-2.5 rounded-full bg-neon" />}{later ? 'On the map from ' + when(spot.from) : 'On the map now'}</p>
          <p className="display text-t1 mt-2 [overflow-wrap:anywhere]">{spot.street || 'Your pin on the map'}</p>
          <p className="mt-1 text-t4 font-bold">Until {when(spot.until)}</p>
          {err && <p role="alert" className="mt-3 text-ui font-semibold text-danger">{err}</p>}
          <Bite className="mt-5" busy={busy} icon={<Icon.Close />} onClick={close}>{later ? 'Cancel this' : 'Close now'}</Bite>
          <Button variant="text" className="mt-1" onClick={() => { setChange(true); touched.current = true; put(spot); setStreet(spot.street || ''); setUntil(hm(new Date(spot.until))) }}>Move or change the time</Button>
        </section>
      </> : <form className="mt-4" noValidate onSubmit={e => { e.preventDefault(); if (pos) open() }}>
        {mapAt ? <div className="sell-map">
          <PlaceMap className="h-full" user={{ lat: mapAt.lat, lng: mapAt.lng }} pins={[]} fitKey={fit} onMoved={p => { touched.current = true; setPos({ lat: p.lat, lng: p.lng }); setErr('') }} />
          <span className="sell-pin" aria-hidden data-on={pos ? '' : undefined}><Icon.Pin size={44} /></span>
        </div> : null}
        {mapAt && <p className="mt-2 text-cap font-semibold text-soft" role="status">{pos ? 'Move the map if the pin is off.' : 'Drag the map until the pin is on your spot.'}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {mapAt && pos && <Button size="md" variant="outline" busy={finding} icon={<Icon.Locate size={18} />} onClick={locate}>Use my location</Button>}
          {!mapAt && <Button size="md" variant="outline" icon={<Icon.Pin size={18} />} onClick={pin}>Put a pin on the map</Button>}
        </div>
        <Field className="mt-5" label="Street or corner" value={street} onChange={e => setStreet(e.target.value)} maxLength={80} autoCapitalize="words" enterKeyHint="done" placeholder="Cottman Ave at Frankford" hint="People read this. The pin is what puts you on the map." />
        <p className="eyebrow mt-5 mb-1.5">From</p>
        <Segmented label="From" value={start} onChange={v => { tick(); setStart(v); setErr('') }} options={[['now', 'Now'], ['later', 'Later']]} />
        {start === 'later' && <Field className="mt-3" label="Start" type="datetime-local" value={from} onChange={e => { setFrom(e.target.value); setErr('') }} />}
        <Field className="mt-4" label="Until" type="time" value={until} onChange={e => { setUntil(e.target.value); setErr('') }} />
        <div className="q-foot">
          {err && <p role="alert" className="mb-2 text-ui font-semibold text-danger">{err}</p>}
          {pos ? <Bite busy={busy} icon={<Icon.Here />} onClick={open}>I&#8217;m open here</Bite> : <Bite busy={finding || gpsState === 'busy'} icon={<Icon.Locate />} onClick={locate}>Use my location</Bite>}
          {change && <Button variant="text" className="mt-1" onClick={() => { setChange(false); setErr('') }}>Keep it as it was</Button>}
        </div>
      </form>}
      {seller.place_id && <Card><Row food={{ name: 'pancake' }} title="Your shop desk" sub="Menu, hours, photo" onClick={() => nav(`/shop/${seller.place_id}`)} /><Row food={{ name: 'taco' }} title="Your page" sub="What hungry people see" onClick={() => nav(`/place/${seller.place_id}`)} /></Card>}
      <Note>You show on the map only between those two times.{admin ? '' : ' Close early any time.'}</Note>
    </Quiet>)
}
