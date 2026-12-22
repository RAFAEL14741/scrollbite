import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { impact, success, tick } from '../fx'
import { Sheet, Bite, Icon } from '../ui'
import { useHide } from '../quiet/state'

// The worst first. A tap only picks; nothing is sent before the button.
const REASONS = ['Someone could be in danger', 'Sexual or violent', 'Rude or hateful', 'Shows someone who did not agree', 'Not from this place', 'Spam'], PERSON = REASONS.filter(r => r !== 'Not from this place' && r !== 'Shows someone who did not agree')
function ReportSheet({ sheet, onClose }) {
  const { uid, oops } = useApp(), hide = useHide(), [r, setR] = useState(''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false), [done, setDone] = useState(''), clip = !!sheet.target.clip_id
  const send = async () => {
    if (busy) return; if (!r) { setMiss(true); impact(); return } setBusy(true)
    try { await db.report({ user_id: uid, reason: r, ...sheet.target }); success(); setDone('new') } catch (e) { if (e.code === '23505') setDone('old'); else { oops(e, 'Your report did not go through.'); setBusy(false); return } }
    if (clip) hide(sheet.target.clip_id)
  }
  if (done) return (
    <Sheet title={done === 'new' ? 'Thank you' : 'You told us already'} onClose={onClose}>
      <p className="text-body" role="status">{clip ? 'You will not see this clip again. ' : ''}Rafael looks at every report himself.{r === REASONS[0] ? ' If someone is in danger right now, call 911.' : ''}</p>
      <Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>Done</Bite>
    </Sheet>)
  return (
    <Sheet title={`Report this ${sheet.what}`} onClose={onClose}>
      <p className="human text-say3 text-soft">They will not know it was you.</p>
      <div className="mt-3 -mx-[18px]" role="radiogroup" aria-label="What is wrong?">{(sheet.what === 'person' ? PERSON : REASONS).map(x => <button key={x} type="button" role="radio" aria-checked={r === x} onClick={() => { tick(); setR(x); setMiss(false) }} className="q-row !min-h-[56px]"><span className="q-dot" aria-hidden /><span className="flex-1 text-t4 font-semibold">{x}</span></button>)}</div>
      {miss && <p role="alert" className="mt-2 text-ui font-semibold text-danger">Pick what is wrong first.</p>}
      <Bite className="mt-4" busy={busy} onClick={send}>Send report</Bite>
    </Sheet>)
}
export default ReportSheet
