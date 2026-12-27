// Renew.jsx: a license or insurance that ends within 30 days, or already did. The new paper, its new date, send. The owner says yes on the desk;
// until then the old date counts.
import { useState } from 'react'
import { renewSeller, PAPERS } from '../db/sellers.js'
import { Bite, Button, Field } from '../ui'
import Paper from './Paper'
import { day, nice, say } from './words'

const WHAT = { license: 'license_until', insurance: 'insured_until' }
/** The papers that end within 30 days, or have ended: [{ id, until, over }]. */
export const ending = s => Object.entries(WHAT).map(([id, k]) => ({ id, until: s[k], over: s[k] < day() })).filter(x => x.until && x.until <= day(30))

export default function Renew({ seller, uid, reload }) {
  const list = ending(seller), [open, setOpen] = useState(null), [paper, setPaper] = useState({}), [date, setDate] = useState({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [up, setUp] = useState(false)
  if (!list.length) return null
  const x = list.find(l => l.id === open), wait = id => seller.renew?.[WHAT[id]]
  const send = async () => {
    if (busy || up) return
    if (!paper[x.id]) { setErr('Add the new paper first.'); return }
    if (!date[x.id] || date[x.id] <= x.until || date[x.id] < day()) { setErr('Pick the new end date. It has to be later than the old one.'); return }
    setBusy(true); setErr('')
    // What already waits goes along, or sending the second paper would take the first one back.
    const all = { license: wait('license') || null, insured: wait('insurance') || null, [x.id === 'license' ? 'license' : 'insured']: date[x.id] }
    const r = await renewSeller(all); setBusy(false)
    if (!r.ok) { setErr(r.reason === 'network' ? 'No connection. Not sent yet. Try again.' : r.reason === 'date' ? 'That date does not work. Check it on the paper.' : r.reason === 'missing' ? 'Add the new paper first.' : say(r)); return }
    setOpen(null); reload()
  }
  return (
    <div className="sell-note !mx-0" data-testid="ending">
      {seller.note && <p className="mb-2 text-ui font-bold [overflow-wrap:anywhere]">{seller.note}</p>}
      {list.map(l => <div key={l.id} className="py-1"><p className="text-ui font-bold">{l.over ? `Your ${l.id} ran out on ${nice(l.until)}. You are off the map until we have the new one.` : `Your ${l.id} ends on ${nice(l.until)}.`}</p>
        {wait(l.id) ? <p className="mt-0.5 text-cap font-semibold text-soft" data-testid="renew-waits">We have the new one, good until {nice(wait(l.id))}. We are checking it.</p> : open !== l.id && <Button variant="text" onClick={() => { setOpen(l.id); setErr('') }}>Send the new one</Button>}</div>)}
      {x && <div className="mt-2 fade-up" data-testid="renew">
        <Paper key={x.id} uid={uid} kind={x.id} label={'your new ' + PAPERS.find(p => p.id === x.id).label.toLowerCase()} had={paper[x.id]} onDone={p => { setPaper(o => ({ ...o, [x.id]: p })); setErr('') }} onBusy={setUp} />
        <Field className="mt-4" label="Good until" type="date" min={day()} value={date[x.id] || ''} onChange={e => { setDate(o => ({ ...o, [x.id]: e.target.value })); setErr('') }} />
        {err && <p role="alert" className="mt-2 text-ui font-semibold text-danger">{err}</p>}
        <Bite className="mt-4" busy={busy || up} onClick={send}>Send it</Bite>
        <Button variant="text" className="mt-1" onClick={() => setOpen(null)}>Not now</Button></div>}
    </div>)
}
