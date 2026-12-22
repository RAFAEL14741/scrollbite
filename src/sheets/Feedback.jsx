import { useState } from 'react'
import { useApp } from '../store'
import * as db from '../db'
import { impact, success } from '../fx'
import { Sheet, Bite, Icon } from '../ui'
import { area } from './parts'

function FeedbackSheet({ sheet, onClose }) {
  const { uid, me, route, oops } = useApp(), [t, setT] = useState(sheet.start || ''), [busy, setBusy] = useState(false), [miss, setMiss] = useState(false), [done, setDone] = useState(false)
  const send = async () => { if (busy) return; if (t.trim().length < 3) { setMiss(true); impact(); return } setBusy(true); try { await db.feedback(uid, t.trim(), sheet.screen || route.path); success(); setDone(true) } catch (e) { oops(e, 'Your message did not go through.'); setBusy(false) } }
  if (done) return <Sheet title="Got it" cut="donuts" onClose={onClose}><p className="text-body">Thank you{me ? `, ${me.name.split(' ')[0]}` : ''}. Rafael reads all of it himself.</p><Bite className="mt-6" icon={<Icon.Check />} onClick={onClose}>Done</Bite></Sheet>
  return <Sheet title="Tell Rafael" onClose={onClose}><p className="human text-say3 text-soft">He reads all of it.</p><textarea value={t} onChange={e => { setT(e.target.value); setMiss(false) }} rows={5} maxLength={1000} aria-label="Your feedback" placeholder="What broke, what felt slow, what you wish it did" aria-invalid={miss || undefined} className={`${area} mt-4`} />{miss && <p role="alert" className="mt-2 text-ui font-semibold text-danger">Write a few words first.</p>}<Bite className="mt-4" busy={busy} onClick={send}>Send</Bite></Sheet>
}
export default FeedbackSheet
